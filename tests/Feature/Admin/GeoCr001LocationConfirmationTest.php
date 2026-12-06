<?php

use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\User;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Services\Halal\EffectiveHalalStatus;
use App\Services\Halal\IssuerRegistry;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Services\Places\PublicationReadiness;
use App\Services\Places\PublicRestaurantEligibility;
use App\Services\Places\RestaurantLifecycle;
use App\Support\PhilippineLocalityDirectory;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    Storage::fake('local');
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->admin->givePermissionTo(['places.confirm-location', 'halal-evidence.review', 'halal-issuers.manage-reference']);
    $this->place = Place::create(['name' => 'Fictional Location Kitchen', 'slug' => 'fictional-location-kitchen', 'city' => 'City of Iligan', 'address' => 'Synthetic test-only physical branch address', 'latitude' => 8.228, 'longitude' => 124.245]);
    $this->place->forceFill(['locality_code' => '1030900000'])->save();
});

function geoLogin(User $user): void
{
    app(EnableTwoFactorAuthentication::class)($user);
    $user->forceFill(['two_factor_confirmed_at' => now()])->save();
    test()->post('/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($user->fresh()->two_factor_secret);
    test()->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
}

function geoConfirmation(Place $place, array $changes = []): array
{
    $place->refresh();

    return [...['expected_revision' => $place->lifecycle_revision, 'expected_scope' => $place->trust_scope_fingerprint,
        'confirmation_method' => 'physical_visit', 'source_reference' => 'Synthetic physical visit reference for fictional test establishment only.',
        'location_confirmed' => true, 'reassess_by' => now('Asia/Manila')->addMonth()->toDateString()], ...$changes];
}

function geoEligible(Place $place): bool
{
    $query = Place::whereKey($place->id);
    app(PublicRestaurantEligibility::class)->applyGeography($query);

    return $query->exists();
}

function geoAcceptDocument(User $admin, Place $place): void
{
    $issuer = app(IssuerRegistry::class)->create($admin, ['name' => 'Fictional Location Document Reference', 'abbreviation' => 'FLDR']);
    $workflow = app(RestaurantEvidenceWorkflow::class);
    $evidence = $workflow->submit($admin, $place, [
        'kind' => 'certification', 'issuer_key' => $issuer->key, 'certificate_reference' => 'SYNTHETIC-GEO-DOC',
        'source' => 'Synthetic private document; isolated test only.', 'branch_scope' => 'Fictional restaurant at the exact saved branch.',
        'issued_on' => now('Asia/Manila')->subDay()->toDateString(), 'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_until' => now('Asia/Manila')->addMonth()->toDateString(), 'document' => UploadedFile::fake()->image('fictional.jpg'),
    ]);
    $workflow->decide($admin, $place, $evidence, [...array_fill_keys(RestaurantHalalDecision::DOCUMENT_CHECKS, true),
        'decision' => 'document_accepted', 'expected_decision_id' => null,
        'reason' => 'Synthetic document consistency review only; no independent certification claim.',
        'source_reference' => 'Synthetic document matching saved establishment and scope.',
    ]);
}

it('records accountable confirmation without changing the scope or accepted document and rejects replay', function () {
    geoAcceptDocument($this->admin, $this->place);
    $decisions = DB::table('restaurant_halal_decisions')->get();
    $fingerprint = $this->place->trust_scope_fingerprint;
    $data = geoConfirmation($this->place);
    geoLogin($this->admin);
    $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", $data)->assertRedirect(route('admin.restaurants.edit', $this->place))->assertSessionHasNoErrors();
    $proof = DB::table('place_geographic_verifications')->first();
    expect($proof->confirmed_by)->toBe($this->admin->id)->and($proof->source_key)->toBe('administrator-location')
        ->and($proof->source_version)->toBe('GEO-CR-001-v1')->and($proof->confirmation_method)->toBe('physical_visit')
        ->and($proof->confirmation_decision)->toBe('confirmed')->and((bool) $proof->is_synthetic)->toBeFalse()
        ->and(json_decode($proof->location_snapshot, true)['address'])->toBe($this->place->address)
        ->and($this->place->fresh()->trust_scope_fingerprint)->toBe($fingerprint)
        ->and(DB::table('restaurant_halal_decisions')->get())->toEqual($decisions)
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::CERTIFICATE_PROVIDED)
        ->and(geoEligible($this->place))->toBeTrue();
    $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", $data)->assertConflict();
    expect(DB::table('place_geographic_verifications')->count())->toBe(1);
    $this->get("/admin/restaurants/{$this->place->id}/edit")->assertInertia(fn (Assert $page) => $page->where('canConfirmLocation', true)->where('locationReadiness.state', 'administrator_confirmed')->has('locationHistory.data', 1));
});

it('requires the separate permission and real MFA and grants nobody by default', function () {
    $other = User::factory()->create();
    $other->assignRole('administrator');
    expect($other->can('places.confirm-location'))->toBeFalse()->and($other->can('halal-evidence.review'))->toBeFalse();
    $url = "/admin/restaurants/{$this->place->id}/location-confirmation";
    $this->post($url, geoConfirmation($this->place))->assertRedirect('/login');
    $this->actingAs($this->admin)->post($url, geoConfirmation($this->place))->assertForbidden();
    auth()->logout();
    geoLogin($this->admin);
    $this->withSession(['auth.mfa_verified_user_id' => null])->post($url, geoConfirmation($this->place))->assertForbidden();
    auth()->logout();
    geoLogin($other);
    $this->post($url, geoConfirmation($this->place))->assertForbidden();
    $this->get("/admin/restaurants/{$this->place->id}/edit")->assertInertia(fn (Assert $page) => $page->where('canConfirmLocation', false));
    $other->givePermissionTo('places.confirm-location');
    $other->forceFill(['account_status' => 'suspended'])->save();
    $this->post($url, geoConfirmation($this->place))->assertForbidden();
    // A caller's cached active identity cannot survive the fresh locked check.
    DB::table('users')->where('id', $this->admin->id)->update(['account_status' => 'suspended']);
    expect(fn () => app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place)))
        ->toThrow(AuthorizationException::class);
    expect(DB::table('place_geographic_verifications')->count())->toBe(0);
});

it('validates supporting information and explicit deadline without inventing one', function () {
    geoLogin($this->admin);
    foreach (['location_confirmed' => false, 'source_reference' => '   ', 'confirmation_method' => 'map_marker', 'reassess_by' => null] as $field => $bad) {
        $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", geoConfirmation($this->place, [$field => $bad]))->assertSessionHasErrors($field);
    }
    $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", geoConfirmation($this->place, ['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]))->assertSessionHasErrors('reassess_by');
    expect(DB::table('place_geographic_verifications')->count())->toBe(0);
});

it('rejects incomplete or malformed persisted locations and mismatched scope', function () {
    geoLogin($this->admin);
    foreach ([['address' => null], ['locality_code' => '0000000000'], ['latitude' => null, 'longitude' => null], ['country_code' => 'US']] as $invalid) {
        $original = $this->place->only(array_keys($invalid));
        $this->place->forceFill($invalid)->save();
        $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", geoConfirmation($this->place))->assertSessionHasErrors('location_confirmed');
        $this->place->forceFill($original)->save();
    }
    $this->patch("/admin/restaurants/{$this->place->id}", ['name' => $this->place->name, 'latitude' => 8, 'longitude' => 181])->assertSessionHasErrors('longitude');
    $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", geoConfirmation($this->place, ['expected_scope' => str_repeat('0', 64)]))->assertConflict();
    expect(DB::table('place_geographic_verifications')->count())->toBe(0);
});

it('supports official localities nationwide without boundary or city-coordinate hardcoding', function () {
    $directory = app(PhilippineLocalityDirectory::class);
    foreach (['Iligan', 'Cagayan de Oro', 'Manila', 'Cebu', 'Davao'] as $name) {
        $locality = collect($directory->search($name))->first();
        expect($locality)->not->toBeNull();
        $place = Place::create(['name' => 'Fictional '.$name.' fixture', 'slug' => 'fictional-'.str_replace(' ', '-', strtolower($name)), 'city' => $locality['name'], 'address' => 'Synthetic nationwide fixture address', 'latitude' => 10, 'longitude' => 123]);
        $place->forceFill(['locality_code' => $locality['code']])->save();
        app(VerifyRestaurantGeography::class)->confirm($this->admin, $place, geoConfirmation($place));
        expect(geoEligible($place))->toBeTrue();
    }
});

it('permanently invalidates confirmations on A to B to A edits and rejects the old open form', function () {
    geoAcceptDocument($this->admin, $this->place);
    $oldForm = geoConfirmation($this->place);
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, $oldForm);
    $proofId = DB::table('place_geographic_verifications')->value('id');
    geoLogin($this->admin);
    foreach ([8.23, 8.228] as $latitude) {
        $this->patch("/admin/restaurants/{$this->place->id}", ['name' => $this->place->name, 'latitude' => $latitude, 'longitude' => 124.245])->assertRedirect()->assertSessionHasNoErrors();
    }
    expect(geoEligible($this->place))->toBeFalse()
        ->and(DB::table('place_geographic_verifications')->where('id', $proofId)->value('invalidated_by'))->toBe($this->admin->id)
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
    $this->post("/admin/restaurants/{$this->place->id}/location-confirmation", $oldForm)->assertConflict();
    $this->get("/admin/restaurants/{$this->place->id}/edit")->assertInertia(fn (Assert $page) => $page->where('locationReadiness.state', 'changed'));
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place));
    expect(geoEligible($this->place))->toBeTrue()->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN)
        ->and(DB::table('place_geographic_verifications')->where('id', $proofId)->value('invalidated_at'))->not->toBeNull();
});

it('requires confirmation as well as halal documentation and uses the shared public predicate', function () {
    geoAcceptDocument($this->admin, $this->place);
    expect(app(PublicationReadiness::class)->errors($this->place))->toHaveKey('geography');
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place));
    expect(app(PublicationReadiness::class)->errors($this->place))->toBe([]);
    $this->place->refresh();
    app(RestaurantLifecycle::class)->transition($this->admin, $this->place, 'publish', $this->place->lifecycle_revision, 'Synthetic fictional restaurant publication only.');
    $path = 'restaurant-photos/'.$this->place->id.'/synthetic.jpg';
    Storage::disk('local')->put($path, UploadedFile::fake()->image('photo.jpg')->getContent());
    $photo = $this->place->photos()->create(['path' => $path, 'position' => 1, 'is_cover' => true]);
    $this->get('/restaurants/'.$this->place->slug)->assertOk();
    $this->get('/')->assertInertia(fn (Assert $page) => $page->has('places', 1));
    $this->get("/restaurants/{$this->place->id}/photos/{$photo->id}")->assertOk();
    $this->actingAs($this->admin)->post('/saved-places/'.$this->place->id)->assertRedirect();
    $this->get('/saved-places')->assertSuccessful();
    $this->get('/saved-places')->assertJsonCount(1, 'data');
    $this->get('/account/saved-places')->assertInertia(fn (Assert $page) => $page->has('savedPlaces', 1));
    $this->postJson("/restaurants/{$this->place->id}/directions", ['origin_query' => 'Synthetic start address'])->assertStatus(503);
    $this->travelTo(now('Asia/Manila')->addMonths(2));
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
    $this->get("/restaurants/{$this->place->id}/photos/{$photo->id}")->assertNotFound();
    $this->get('/')->assertInertia(fn (Assert $page) => $page->has('places', 0));
    $this->get('/saved-places')->assertJsonCount(0, 'data');
    $this->get('/account/saved-places')->assertInertia(fn (Assert $page) => $page->has('savedPlaces', 0));
    $this->postJson("/restaurants/{$this->place->id}/directions", ['origin_query' => 'Synthetic start address'])->assertNotFound();
    expect(Place::query()->publiclyEligible()->count())->toBe(0);
});

it('never lets location confirmation substitute for current halal documentation', function () {
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place));
    expect(app(PublicationReadiness::class)->errors($this->place))->toHaveKey('halal_evidence');
    geoLogin($this->admin);
    $this->patch("/admin/restaurants/{$this->place->id}/publication", ['action' => 'publish', 'expected_revision' => $this->place->fresh()->lifecycle_revision, 'reason' => 'Fictional publication without evidence must remain blocked.'])->assertSessionHasErrors('halal_evidence');
});

it('enforces expiry at the selected Manila end of day and does not revive disabled policies', function () {
    if (DB::getDriverName() === 'pgsql') {
        DB::statement("SET LOCAL TIME ZONE 'Asia/Manila'");
    }
    $deadline = now('Asia/Manila')->toDateString();
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place, ['reassess_by' => $deadline]));
    $recordedExpiry = DB::table('place_geographic_verifications')->value('expires_at');
    expect(CarbonImmutable::parse($recordedExpiry, 'UTC')->setTimezone('Asia/Manila')->format('Y-m-d H:i:s'))
        ->toBe(CarbonImmutable::parse($deadline, 'Asia/Manila')->addDay()->format('Y-m-d').' 00:00:00');
    $this->travelTo(CarbonImmutable::parse($deadline, 'Asia/Manila')->endOfDay()->subSecond());
    expect(geoEligible($this->place))->toBeTrue();
    $this->travelTo(CarbonImmutable::parse($deadline, 'Asia/Manila')->endOfDay());
    expect(geoEligible($this->place))->toBeTrue();
    config()->set('geography.administrator_policy_version', null);
    expect(geoEligible($this->place))->toBeFalse();
    config()->set('geography.administrator_policy_version', 'GEO-CR-001-v1');
    $this->travelTo(CarbonImmutable::parse($deadline, 'Asia/Manila')->addDay());
    expect(geoEligible($this->place))->toBeFalse();
});

it('does not treat old or incomplete provider rows as administrator confirmation', function () {
    EligibleRestaurant::prepare($this->place);
    expect(geoEligible($this->place))->toBeTrue();
    DB::table('place_geographic_verifications')->update(['source_key' => 'administrator-location', 'source_version' => 'GEO-CR-001-v1', 'is_synthetic' => false]);
    config()->set('geography.approved_sources', ['administrator-location']);
    expect(geoEligible($this->place))->toBeFalse();
});

it('preserves populated existing data on additive migration and refuses to erase confirmation history', function () {
    EligibleRestaurant::prepare($this->place);
    $migration = require database_path('migrations/2026_12_07_000001_add_administrator_location_confirmation.php');
    $migration->down();
    Artisan::call('restaurants:audit-public-eligibility');
    $audit = json_decode(Artisan::output(), true, flags: JSON_THROW_ON_ERROR);
    expect($audit['schema_ready'])->toBeFalse()->and($audit['eligibility_evaluated'])->toBeFalse();
    $tables = ['places', 'halal_issuers', 'restaurant_halal_evidence', 'restaurant_halal_decisions', 'place_geographic_verifications', 'users', 'model_has_permissions', 'model_has_roles'];
    $before = collect($tables)->mapWithKeys(fn ($table) => [$table => DB::table($table)->get()]);
    $migration->up();
    foreach ($before as $table => $rows) {
        $after = DB::table($table)->get()->map(fn ($row) => (object) collect((array) $row)->except(['confirmed_by', 'confirmation_method', 'confirmation_decision', 'location_snapshot'])->all());
        expect($after)->toEqual($rows);
    }
    expect(geoEligible($this->place))->toBeTrue();
    app(VerifyRestaurantGeography::class)->confirm($this->admin, $this->place, geoConfirmation($this->place));
    expect(fn () => $migration->down())->toThrow(RuntimeException::class)
        ->and(DB::table('place_geographic_verifications')->count())->toBe(2);
});

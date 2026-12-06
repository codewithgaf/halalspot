<?php

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\User;
use App\Services\Geography\GeographicVerification;
use App\Services\Geography\GeographicVerifier;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Services\Halal\EffectiveHalalStatus;
use App\Services\Halal\IssuerRegistry;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Services\Places\PublicRestaurantEligibility;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    Storage::fake('local');
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->admin->givePermissionTo(['certification-issuers.manage', 'certifications.verify']);
    $this->place = Place::create([
        'name' => 'Fictional Trust Kitchen', 'slug' => 'fictional-trust-kitchen',
        'city' => 'City of Iligan', 'address' => 'Synthetic Test Street',
        'latitude' => 8.228, 'longitude' => 124.245, 'country_code' => 'PH',
    ]);
    EligibleRestaurant::prepare($this->place);
    $this->issuer = HalalIssuer::where('key', 'fixture-issuer')->firstOrFail();
});

function trustAssessment(HalalIssuer $issuer, array $overrides = []): array
{
    return [
        'status' => 'active', 'expected_revision' => $issuer->revision,
        'reason' => 'Synthetic authorized accreditation reassessment for isolated regression only.',
        'accreditation_reference' => 'FIXTURE-ONLY',
        'accreditation_source' => 'https://ncmf.gov.ph/fixture-only',
        'verification_source' => 'Synthetic test source',
        'certification_scope' => 'Synthetic whole establishment scope',
        'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
        'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(),
        'scope_confirmed' => true,
        ...$overrides,
    ];
}

function trustGeographyEligible(Place $place): bool
{
    $query = Place::whereKey($place->id);
    app(PublicRestaurantEligibility::class)->applyGeography($query);

    return $query->exists();
}

function trustLogin(User $admin): void
{
    app(EnableTwoFactorAuthentication::class)($admin);
    $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    test()->post('/login', ['email' => $admin->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($admin->fresh()->two_factor_secret);
    test()->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
}

it('never revives superseded geographic proof after scope A changes to B and returns to A', function () {
    trustLogin($this->admin);
    expect(trustGeographyEligible($this->place))->toBeTrue();
    $proof = DB::table('place_geographic_verifications')->where('place_id', $this->place->id)->first();
    $this->patch("/admin/restaurants/{$this->place->id}", [
        'name' => $this->place->name, 'latitude' => 8.23, 'longitude' => 124.25,
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(trustGeographyEligible($this->place))->toBeFalse();
    $invalidated = DB::table('place_geographic_verifications')->where('id', $proof->id)->first();
    expect($invalidated->invalidated_at)->not->toBeNull()
        ->and($invalidated->invalidated_by)->toBe($this->admin->id);
    $this->patch("/admin/restaurants/{$this->place->id}", [
        'name' => $this->place->name, 'latitude' => 8.228, 'longitude' => 124.245,
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(trustGeographyEligible($this->place))->toBeFalse();
    expect(DB::table('place_geographic_verifications')->where('id', $proof->id)->value('expires_at'))->toBe($proof->expires_at);
    expect(app(VerifyRestaurantGeography::class)->verify($this->place))->toBeFalse();
    $this->mock(GeographicVerifier::class)->shouldReceive('verify')->once()->andReturn(new GeographicVerification(
        '1030900000', 'fixture-geography', 'fixture-v2', 'Fresh synthetic reassessment only.', now('UTC')->toImmutable()->addMonth(), true,
    ));
    expect(app(VerifyRestaurantGeography::class)->verify($this->place))->toBeTrue()
        ->and(trustGeographyEligible($this->place))->toBeTrue();
    expect(DB::table('place_geographic_verifications')->where('place_id', $this->place->id)->count())->toBe(2);
    expect(DB::table('place_geographic_verifications')->where('id', $proof->id)->value('invalidated_at'))->toBe($invalidated->invalidated_at);
});

it('does not revive prior certificate approvals after issuer suspension or deactivation', function (string $status) {
    $effective = app(EffectiveHalalStatus::class);
    expect($effective->forPlace($this->place))->toBe(EffectiveHalalStatus::VERIFIED);
    $registry = app(IssuerRegistry::class);
    $blocked = $registry->assess($this->admin, $this->issuer, [
        'status' => $status, 'expected_revision' => 0,
        'reason' => 'Synthetic source requires immediate authorized trust reassessment.',
    ]);
    expect($effective->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
    $registry->assess($this->admin, $blocked, trustAssessment($blocked));
    expect($effective->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
})->with(['suspended', 'inactive']);

it('does not revive approvals after material issuer scope changes even when scope text is restored', function () {
    $registry = app(IssuerRegistry::class);
    $changed = $registry->assess($this->admin, $this->issuer, trustAssessment($this->issuer, [
        'certification_scope' => 'Synthetic different establishment accreditation scope.',
    ]));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
    $registry->assess($this->admin, $changed, trustAssessment($changed));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
});

it('preserves valid certificate approvals through routine issuer renewal with unchanged scope', function () {
    app(IssuerRegistry::class)->assess($this->admin, $this->issuer, trustAssessment($this->issuer, [
        'accreditation_reference' => 'FIXTURE-ROUTINE-RENEWAL',
        'valid_until' => now('Asia/Manila')->addYears(2)->toDateString(),
    ]));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::VERIFIED);
});

function trustReassessEvidence(User $admin, Place $place, string $kind = 'certification'): void
{
    config()->set('halal.intake_policy_version', 'fixture-intake-v1');
    $workflow = app(RestaurantEvidenceWorkflow::class);
    $submission = $workflow->submit($admin, $place, [
        'kind' => $kind, 'source' => 'Synthetic establishment submission; isolated test only.',
        'branch_scope' => 'Synthetic complete establishment at the specified branch.',
        'issuer_key' => 'fixture-issuer', 'certificate_reference' => 'FIXTURE-REASSESSED',
        'issued_on' => now('Asia/Manila')->toDateString(),
        'declarant_name' => 'Synthetic owner', 'declarant_capacity' => 'Owner',
        'declared_on' => now('Asia/Manila')->toDateString(),
        'meat_ingredient_sources' => 'Synthetic documented ingredient sources.',
        'preparation_handling' => 'Synthetic documented preparation practices.',
        'pork_alcohol' => 'Synthetic documented pork and alcohol policy.',
        'cross_contamination' => 'Synthetic documented contamination prevention.',
        'supporting_information' => 'Synthetic supporting information; isolated tests only.',
        'accuracy_attested' => true, 'changes_agreed' => true,
        'valid_from' => now('Asia/Manila')->toDateString(),
        'valid_until' => now('Asia/Manila')->addMonth()->toDateString(),
        'document' => UploadedFile::fake()->image('synthetic-reassessment.jpg'),
    ]);
    $workflow->decide($admin, $place, $submission, [
        'decision' => 'approved', 'expected_decision_id' => null,
        'reason' => 'Synthetic authorized branch and provenance reassessment; isolated test only.',
        'source_reference' => 'Synthetic official registry reassessment; not real verification.',
        'scope_confirmed' => true, 'provenance_confirmed' => true, 'current_validity_confirmed' => true,
    ]);
}

it('requires fresh authorized certificate review and preserves old evidence and private files', function () {
    $this->place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    $this->admin->savedPlaces()->attach($this->place);
    $original = $this->place->halalEvidence()->firstOrFail();
    Storage::disk('local')->put($original->document_path, 'Synthetic preserved evidence');
    $registry = app(IssuerRegistry::class);
    $blocked = $registry->assess($this->admin, $this->issuer, trustAssessment($this->issuer, ['status' => 'suspended']));
    $active = $registry->assess($this->admin, $blocked, trustAssessment($blocked));
    expect(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeFalse();
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
    expect($original->fresh()->latestDecision->decision)->toBe('approved');
    trustReassessEvidence($this->admin, $this->place);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::VERIFIED)
        ->and(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeTrue()
        ->and($this->place->halalEvidence()->count())->toBe(2)
        ->and($this->admin->savedPlaces()->whereKey($this->place->id)->exists())->toBeTrue()
        ->and($this->place->halalEvidence()->latest('id')->first()->latestDecision->issuer_verification_epoch)->toBe($active->verification_epoch);
    Storage::disk('local')->assertExists($original->document_path);
    expect(DB::table('halal_issuer_audits')->where('issuer_id', $active->id)->count())->toBe(2);
});

it('allows only separately accepted and policy-enabled declarations to survive issuer invalidation', function () {
    config()->set('halal.declarations_enabled', true);
    trustReassessEvidence($this->admin, $this->place, 'declaration');
    app(IssuerRegistry::class)->assess($this->admin, $this->issuer, trustAssessment($this->issuer, ['status' => 'suspended']));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::SELF_DECLARED);
    config()->set('halal.declarations_enabled', false);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
});

it('records explicitly declared material accreditation changes even with unchanged scope wording', function () {
    $active = app(IssuerRegistry::class)->assess($this->admin, $this->issuer, trustAssessment($this->issuer, ['material_scope_change' => true]));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
    $audit = json_decode(DB::table('halal_issuer_audits')->where('issuer_id', $active->id)->value('assessment'), true);
    expect($audit['material_scope_change'])->toBeTrue()
        ->and($audit['previous_verification_epoch'])->toBe(0)
        ->and($audit['verification_epoch'])->toBe($active->verification_epoch);
});

it('blocks overdue issuers immediately while permitting routine unchanged-scope reassessment', function () {
    DB::table('halal_issuers')->where('id', $this->issuer->id)->update([
        'verified_on' => now('Asia/Manila')->subDay()->toDateString(),
        'reassess_by' => now('Asia/Manila')->subDay()->toDateString(),
    ]);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::UNKNOWN);
    app(IssuerRegistry::class)->assess($this->admin, $this->issuer, trustAssessment($this->issuer));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::VERIFIED);
});

it('preserves geographic proof for cosmetic edits and rolls back invalidation with a failed draft edit', function () {
    trustLogin($this->admin);
    $this->patch("/admin/restaurants/{$this->place->id}", [
        'name' => $this->place->name, 'description' => 'Cosmetic description update.',
    ])->assertRedirect()->assertSessionHasNoErrors();
    expect(trustGeographyEligible($this->place))->toBeTrue();
    $this->partialMock(RestaurantEvidenceWorkflow::class)->shouldReceive('invalidateChangedScope')
        ->once()->andThrow(new RuntimeException('Synthetic failure after geographic invalidation.'));
    $this->withoutExceptionHandling();
    expect(fn () => $this->patch("/admin/restaurants/{$this->place->id}", [
        'name' => $this->place->name, 'latitude' => 8.23, 'longitude' => 124.25,
    ]))->toThrow(RuntimeException::class, 'Synthetic failure after geographic invalidation.');
    expect(trustGeographyEligible($this->place))->toBeTrue()
        ->and($this->place->fresh()->latitude)->toBe('8.2280000')
        ->and(DB::table('place_geographic_verifications')->whereNotNull('invalidated_at')->count())->toBe(0);
});

it('verifies a freshly locked restaurant instead of trusting the callers stale scope', function () {
    $stale = $this->place->fresh();
    $this->place->name = 'Changed synthetic identity';
    $this->place->save();
    $this->mock(GeographicVerifier::class)->shouldReceive('verify')->once()
        ->withArgs(fn (Place $current) => $current->name === 'Changed synthetic identity')
        ->andReturn(new GeographicVerification('1030900000', 'fixture-geography', 'fixture-v2', 'Synthetic current scope check.', now('UTC')->toImmutable()->addMonth(), true));
    expect(app(VerifyRestaurantGeography::class)->verify($stale))->toBeTrue();
    expect(DB::table('place_geographic_verifications')->orderByDesc('id')->value('scope_fingerprint'))
        ->toBe($this->place->fresh()->trust_scope_fingerprint);
});

it('preserves populated baseline rows on additive upgrade and refuses rollback after invalidation', function () {
    $migration = require database_path('migrations/2026_12_05_000004_add_verification_invalidation_metadata.php');
    $migration->down();
    Artisan::call('restaurants:audit-public-eligibility');
    $audit = json_decode(Artisan::output(), true, flags: JSON_THROW_ON_ERROR);
    expect($audit['schema_ready'])->toBeFalse()
        ->and($audit['eligibility_evaluated'])->toBeFalse()
        ->and($audit['missing_schema'])->toContain('halal_issuers.verification_epoch', 'place_geographic_verifications.invalidated_at');
    $tables = ['places', 'halal_issuers', 'restaurant_halal_evidence', 'restaurant_halal_decisions', 'place_geographic_verifications'];
    $before = collect($tables)->mapWithKeys(fn ($table) => [$table => DB::table($table)->orderBy('id')->get()->map(fn ($row) => (array) $row)->all()]);
    $migration->up();
    foreach ($before as $table => $rows) {
        $after = DB::table($table)->orderBy('id')->get()->map(fn ($row) => collect((array) $row)->except(['invalidated_at', 'invalidated_by', 'verification_epoch', 'issuer_verification_epoch'])->all())->all();
        expect($after)->toBe($rows);
    }
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe(EffectiveHalalStatus::VERIFIED);
    app(IssuerRegistry::class)->assess($this->admin, $this->issuer, trustAssessment($this->issuer, ['status' => 'suspended']));
    expect(fn () => $migration->down())->toThrow(RuntimeException::class)
        ->and($this->place->halalEvidence()->count())->toBe(1);
});

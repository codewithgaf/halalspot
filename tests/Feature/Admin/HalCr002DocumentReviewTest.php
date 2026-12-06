<?php

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\User;
use App\Services\Halal\EffectiveHalalStatus;
use App\Services\Halal\EvidenceScope;
use App\Services\Halal\IssuerRegistry;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Services\Places\PublicationReadiness;
use App\Services\Places\PublishPlace;
use Carbon\CarbonImmutable;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    Storage::fake('local');
    $this->reviewer = User::factory()->create();
    $this->reviewer->assignRole('administrator');
    $this->reviewer->givePermissionTo(['halal-evidence.review', 'halal-issuers.manage-reference']);
    $this->issuer = app(IssuerRegistry::class)->create($this->reviewer, ['name' => 'Fictional document-review organization', 'abbreviation' => 'DOCFIX']);
    $this->place = Place::create([
        'name' => 'Fictional Documentation Kitchen', 'slug' => 'fictional-documentation-kitchen',
        'city' => 'City of Iligan', 'address' => 'Synthetic document-review branch address',
        'latitude' => 8.228, 'longitude' => 124.245,
    ]);
    $this->place->forceFill(['locality_code' => '1030900000'])->save();
    $this->workflow = app(RestaurantEvidenceWorkflow::class);
});

function documentSubmission(array $changes = []): array
{
    return [...[
        'kind' => 'certification', 'issuer_key' => 'docfix', 'certificate_reference' => 'SYNTHETIC-PRIVATE-REF-001',
        'source' => 'Private synthetic provenance; document completeness test only.',
        'branch_scope' => 'Fictional complete restaurant at the synthetic branch address.',
        'issued_on' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_until' => now('Asia/Manila')->addMonth()->toDateString(),
        'document' => UploadedFile::fake()->image('private-certificate-document.jpg'),
    ], ...$changes];
}

function documentAcceptance(array $changes = []): array
{
    return [...array_fill_keys(RestaurantHalalDecision::DOCUMENT_CHECKS, true), ...[
        'decision' => 'document_accepted', 'expected_decision_id' => null,
        'reason' => 'Synthetic document is complete and consistent; no independent authenticity or accreditation claim.',
        'source_reference' => 'Private synthetic document and submission consistency review.',
    ], ...$changes];
}

function loginDocumentReviewer(User $user): void
{
    app(EnableTwoFactorAuthentication::class)($user);
    $user->forceFill(['two_factor_confirmed_at' => now()])->save();
    test()->post('/login', ['email' => $user->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($user->fresh()->two_factor_secret);
    test()->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
}

function documentGeography(Place $place): void
{
    expect(app()->environment('testing'))->toBeTrue();
    config()->set('geography.allow_synthetic_fixtures', true);
    DB::table('place_geographic_verifications')->insert([
        'place_id' => $place->id, 'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($place),
        'locality_code' => $place->locality_code, 'source_key' => 'fixture-geography', 'source_version' => 'fixture-v1',
        'source_reference' => 'Synthetic isolated geographic proof; never real containment.',
        'is_synthetic' => true, 'verified_at' => now('UTC'), 'expires_at' => now('UTC')->addMonth(),
    ]);
}

it('registers references without accreditation and preserves all existing issuer fields across repeated candidate installation', function () {
    expect($this->issuer->status)->toBe('pending')->and($this->issuer->accreditation_reference)->toBeNull()
        ->and($this->issuer->fresh()->verification_epoch)->toBe(0)->and($this->issuer->isCurrentlyEligible())->toBeFalse();
    $alias = app(IssuerRegistry::class)->create($this->reviewer, ['key' => 'fiqhi', 'name' => 'Fiqhi and Halal Council of the Philippines, Inc.', 'abbreviation' => 'FIQHI']);
    $alias->forceFill(['status' => 'suspended', 'verification_epoch' => 4, 'revision' => 3])->save();
    $before = DB::table('halal_issuers')->where('id', $alias->id)->first();
    Artisan::call('halal:install-issuer-candidates');
    Artisan::call('halal:install-issuer-candidates');
    expect(HalalIssuer::count())->toBe(16)->and(HalalIssuer::where('key', 'fhcp')->exists())->toBeFalse()
        ->and(DB::table('halal_issuers')->where('id', $alias->id)->first())->toEqual($before)
        ->and(HalalIssuer::whereIn('key', ['buscfi', 'maslaha', 'philcosed', 'bpcc', 'ahip', 'uczp'])->count())->toBe(6);
    expect(fn () => app(IssuerRegistry::class)->create($this->reviewer, ['name' => 'FIQHI', 'abbreviation' => 'FHCP']))->toThrow(ValidationException::class);
});

it('allows reference correction without changing status epochs accreditation or existing evidence relationships', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->issuer->forceFill(['status' => 'suspended', 'verification_epoch' => 3])->save();
    $updated = app(IssuerRegistry::class)->updateReference($this->reviewer, $this->issuer, [
        'name' => 'Fictional document-review organization, Inc.', 'abbreviation' => 'DOCFIX', 'expected_revision' => 0,
        'reason' => 'Correct the organization reference spelling only.', 'status' => 'active', 'verification_epoch' => 0,
    ]);
    expect($updated->status)->toBe('suspended')->and($updated->verification_epoch)->toBe(3)
        ->and($updated->accreditation_reference)->toBeNull()->and($evidence->fresh()->issuer_key)->toBe('docfix');
    expect(fn () => app(IssuerRegistry::class)->assess($this->reviewer, $updated, []))->toThrow(AuthorizationException::class);
    expect(fn () => app(IssuerRegistry::class)->updateReference($this->reviewer, $updated, [
        'name' => $updated->name, 'expected_revision' => 0, 'reason' => 'Stale reference update must be rejected.',
    ]))->toThrow(HttpException::class);
});

it('keeps uploads private and unknown until a separate authorized administrative decision', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
    $this->get(route('admin.restaurants.evidence.document', [$this->place, $evidence]))->assertRedirect(route('login'));
    $record = $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    expect($record->decision)->toBe('document_accepted')->and($record->review_checks)->toEqual(array_fill_keys(RestaurantHalalDecision::DOCUMENT_CHECKS, true))
        ->and($record->reviewed_document_sha256)->toBe($evidence->document_sha256)
        ->and($record->reviewed_by)->toBe($this->reviewer->id)->and($record->issuer_verification_epoch)->toBe(0)
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('certificate_provided')
        ->and($this->issuer->fresh()->status)->toBe('pending');
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance()))->toThrow(HttpException::class);
    expect(fn () => $record->forceFill(['decision' => 'approved'])->save())->toThrow(LogicException::class);
});

it('requires every administrative checklist confirmation', function (string $field) {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance([$field => false])))
        ->toThrow(ValidationException::class);
    expect($evidence->decisions()->count())->toBe(0);
})->with(RestaurantHalalDecision::DOCUMENT_CHECKS);

it('separates administrative authority from qualified verification and retains MFA HTTP enforcement', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $url = route('admin.restaurants.evidence.decide', [$this->place, $evidence]);
    $this->post($url, documentAcceptance())->assertRedirect(route('login'));
    $this->actingAs($this->reviewer)->post($url, documentAcceptance())->assertForbidden();
    auth()->logout();
    loginDocumentReviewer($this->reviewer);
    $this->post($url, documentAcceptance(['decision' => 'approved']))->assertForbidden();
    $this->post($url, documentAcceptance())->assertRedirect()->assertSessionHasNoErrors();
    $this->reviewer->revokePermissionTo('halal-evidence.review');
    $another = $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['certificate_reference' => 'SYNTHETIC-OTHER']));
    $this->post(route('admin.restaurants.evidence.decide', [$this->place, $another]), documentAcceptance())->assertForbidden();
});

it('denies document decisions for ordinary inactive or qualified-only actors', function (string $case) {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $actor = User::factory()->create();
    $actor->assignRole($case === 'ordinary' ? 'user' : 'administrator');
    $actor->givePermissionTo($case === 'qualified-only' ? 'certifications.verify' : 'halal-evidence.review');
    if ($case === 'inactive') {
        $actor->forceFill(['account_status' => 'suspended'])->save();
    }
    expect(fn () => $this->workflow->decide($actor, $this->place, $evidence, documentAcceptance()))->toThrow(AuthorizationException::class);
})->with(['ordinary', 'inactive', 'qualified-only']);

it('returns actual issuer options and authorized registration links without granting assessment authority', function () {
    loginDocumentReviewer($this->reviewer);
    $this->get(route('admin.restaurants.evidence.index', $this->place))->assertInertia(fn (Assert $page) => $page
        ->where('issuers.0.key', 'docfix')->where('issuers.0.name', $this->issuer->name)
        ->where('canReviewDocuments', true)->where('canReview', false)->where('canRegisterIssuer', true));
    $accepted = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $accepted, documentAcceptance());
    $this->get(route('admin.restaurants.index'))->assertInertia(fn (Assert $page) => $page->where('restaurants.data.0.effective_halal_status', 'certificate_provided'));
    $this->get(route('admin.halal-issuers.index'))->assertInertia(fn (Assert $page) => $page->where('canAssess', false));
    $this->patch(route('admin.halal-issuers.update', $this->issuer), [])->assertForbidden();
    $this->post(route('admin.halal-issuers.store'), ['name' => 'Fictional additional reference', 'abbreviation' => 'ADDREF'])->assertRedirect()->assertSessionHasNoErrors();
    expect(HalalIssuer::where('key', 'addref')->first()->status)->toBe('pending');
});

it('requires a directory record at submission and never accepts explicitly restricted issuers', function (string $status) {
    if ($status === 'missing') {
        expect(fn () => $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['issuer_key' => 'missing-fixture'])))
            ->toThrow(ValidationException::class);

        return;
    }
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->issuer->forceFill(['status' => $status])->save();
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance()))->toThrow(ValidationException::class);
})->with(['missing', 'suspended', 'inactive']);

it('cannot bypass known certificate restrictions with another upload or an already accepted duplicate', function (string $restriction) {
    $first = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $second = $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['certificate_reference' => ' synthetic-private-ref-001 ']));
    $decision = $this->workflow->decide($this->reviewer, $this->place, $first, documentAcceptance());
    $this->workflow->decide($this->reviewer, $this->place, $second, documentAcceptance());
    $this->workflow->decide($this->reviewer, $this->place, $first, [
        'decision' => $restriction, 'expected_decision_id' => $decision->id,
        'reason' => 'Synthetic known revocation or fraud finding; do not accept this certificate.',
    ]);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    $third = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $third, documentAcceptance()))->toThrow(ValidationException::class);
    $separate = $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['certificate_reference' => 'SYNTHETIC-DIFFERENT-DOCUMENT']));
    $this->workflow->decide($this->reviewer, $this->place, $separate, documentAcceptance());
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('certificate_provided');
})->with(['suspended', 'revoked']);

it('keeps rejected withdrawn invalidated and correction-requested documentation ineligible', function (string $decision) {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $evidence, [
        'decision' => $decision, 'expected_decision_id' => null, 'reason' => 'Synthetic insufficient or superseded documentation; isolated test.',
    ]);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance(['expected_decision_id' => $evidence->latestDecision->id])))
        ->toThrow(HttpException::class);
})->with(['rejected', 'withdrawn', 'invalidated', 'correction_requested']);

it('uses inclusive Manila dates and stops at expiry and reassessment deadlines', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-06 23:59:00', 'Asia/Manila'));
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['valid_until' => '2026-12-06']));
    $decision = $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    expect($decision->reassess_by)->toBe('2026-12-06')->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('certificate_provided');
    $this->travel(2)->minutes();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place,
        $this->workflow->submit($this->reviewer, $this->place, documentSubmission(['valid_until' => '2026-12-06'])), documentAcceptance()))->toThrow(ValidationException::class);
});

it('permanently invalidates document acceptance and geography across an identity round trip', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    documentGeography($this->place);
    loginDocumentReviewer($this->reviewer);
    foreach (['Changed fictional identity', 'Fictional Documentation Kitchen'] as $name) {
        $this->patch(route('admin.restaurants.update', $this->place), ['name' => $name])->assertRedirect()->assertSessionHasNoErrors();
    }
    expect($evidence->fresh()->latestDecision->decision)->toBe('invalidated')
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown')
        ->and(DB::table('place_geographic_verifications')->whereNotNull('invalidated_at')->count())->toBe(1);
    Storage::disk('local')->assertExists($evidence->document_path);
});

it('never revives administrative decisions after issuer epoch changes', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    // Emulate an authoritative assessment generation change; original registry tests cover its locked writes.
    $this->issuer->forceFill(['status' => 'suspended', 'verification_epoch' => 1])->save();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    $this->issuer->forceFill(['status' => 'pending', 'verification_epoch' => 2])->save();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
});

it('requires geography then publishes document-provided listings consistently without exposing private evidence', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    expect(fn () => app(PublishPlace::class)->publish($this->reviewer, $this->place))->toThrow(ValidationException::class);
    expect(app(PublicationReadiness::class)->errors($this->place))->toHaveKey('geography')->not->toHaveKey('halal_evidence');
    documentGeography($this->place);
    app(PublishPlace::class)->publish($this->reviewer, $this->place);
    $photo = $this->place->photos()->create(['path' => 'restaurant-photos/'.$this->place->id.'/fictional.jpg', 'position' => 1, 'is_cover' => true]);
    Storage::disk('local')->put($photo->path, 'Synthetic restaurant photo');
    $this->get('/')->assertInertia(fn (Assert $page) => $page->where('places.0.halalStatus', 'certificate_provided'));
    $this->get('/?halal=certificate_provided')->assertInertia(fn (Assert $page) => $page->has('places', 1));
    $this->get('/?halal=verified_certification')->assertInertia(fn (Assert $page) => $page->has('places', 0));
    $this->get('/restaurants/'.$this->place->slug)->assertInertia(fn (Assert $page) => $page
        ->where('place.halalStatus', 'certificate_provided')->where('place.evidenceSummary.issuer', $this->issuer->name)
        ->missing('place.evidenceSummary.certificate_reference')->missing('place.evidenceSummary.document_path')
        ->missing('place.evidenceSummary.reason')->missing('place.evidenceSummary.reviewed_by'))
        ->assertDontSee('SYNTHETIC-PRIVATE-REF-001')->assertDontSee('Private synthetic provenance');
    $this->get(route('restaurants.photos.show', [$this->place, $photo]))->assertOk();
    $user = User::factory()->create();
    $user->savedPlaces()->attach($this->place);
    $this->actingAs($user)->get('/saved-places')->assertJsonCount(1, 'data');
    $this->get(route('admin.restaurants.evidence.document', [$this->place, $evidence]))->assertForbidden();
    $this->travel(32)->days();
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
    $this->get(route('restaurants.photos.show', [$this->place, $photo]))->assertNotFound();
    $this->get('/saved-places')->assertJsonCount(0, 'data');
    expect($user->savedPlaces()->whereKey($this->place->id)->exists())->toBeTrue();
});

it('adds schema without rewriting baseline history and refuses rollback of document review records', function () {
    $migration = require database_path('migrations/2026_12_06_000001_add_administrative_document_review.php');
    EligibleRestaurant::prepare($this->place);
    // The fixture abbreviation is new reference data; clear it only in this isolated rollback test.
    DB::table('halal_issuers')->where('id', $this->issuer->id)->update(['abbreviation' => null]);
    $migration->down();
    Artisan::call('restaurants:audit-public-eligibility');
    expect(json_decode(Artisan::output(), true)['schema_ready'])->toBeFalse();
    $tables = ['places', 'halal_issuers', 'halal_issuer_audits', 'restaurant_halal_evidence', 'restaurant_halal_decisions', 'place_geographic_verifications', 'place_lifecycle_audits', 'place_photos', 'saved_places'];
    $before = collect($tables)->mapWithKeys(fn ($table) => [$table => DB::table($table)->get()->map(fn ($row) => (array) $row)->all()]);
    $migration->up();
    foreach ($before as $table => $rows) {
        $after = DB::table($table)->get()->map(fn ($row) => collect((array) $row)->except(['abbreviation', 'review_checks', 'reviewed_document_sha256'])->all())->all();
        expect($after)->toBe($rows);
    }
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('verified_certification');
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    expect(fn () => $migration->down())->toThrow(RuntimeException::class);
});

it('preserves qualified precedence and prevents weaker fallback after qualified certificate revocation', function () {
    EligibleRestaurant::prepare($this->place);
    $qualified = $this->place->halalEvidence()->firstOrFail();
    $document = $this->workflow->submit($this->reviewer, $this->place, documentSubmission([
        'issuer_key' => $qualified->issuer_key, 'certificate_reference' => $qualified->certificate_reference,
    ]));
    $this->workflow->decide($this->reviewer, $this->place, $document, documentAcceptance());
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('verified_certification');
    $this->place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    $this->get('/?halal=verified_certification')->assertInertia(fn (Assert $page) => $page->has('places', 1));
    $this->get('/?halal=certificate_provided')->assertInertia(fn (Assert $page) => $page->has('places', 0));
    $this->reviewer->givePermissionTo('certifications.verify');
    $this->workflow->decide($this->reviewer, $this->place, $qualified, [
        'decision' => 'revoked', 'expected_decision_id' => $qualified->latestDecision->id,
        'reason' => 'Synthetic known certificate revocation prohibits document-only fallback.',
    ]);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown')
        ->and($document->fresh()->latestDecision->decision)->toBe('document_accepted');
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
});

it('rechecks stored administrative version hash checklist and policy at read time', function (string $field) {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission());
    $decision = $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance());
    match ($field) {
        'hash' => DB::table('restaurant_halal_decisions')->where('id', $decision->id)->update(['reviewed_document_sha256' => str_repeat('0', 64)]),
        'checklist' => DB::table('restaurant_halal_decisions')->where('id', $decision->id)->update(['review_checks' => json_encode([...$decision->review_checks, 'document_readable' => false])]),
        'policy' => config()->set('halal.document_review_policy_version', 'fixture-different-policy'),
        'reassessment' => DB::table('restaurant_halal_decisions')->where('id', $decision->id)->update(['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]),
    };
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with(['hash', 'checklist', 'policy', 'reassessment']);

it('does not allow administrative acceptance to enable declarations', function () {
    $evidence = $this->workflow->submit($this->reviewer, $this->place, documentSubmission([
        'kind' => 'declaration', 'declarant_name' => 'Fictional owner', 'declarant_capacity' => 'Owner',
        'declared_on' => now('Asia/Manila')->toDateString(), 'accuracy_attested' => true, 'changes_agreed' => true,
        ...array_fill_keys(['meat_ingredient_sources', 'preparation_handling', 'pork_alcohol', 'cross_contamination', 'supporting_information'], 'Fictional supporting declaration information.'),
    ]));
    expect(fn () => $this->workflow->decide($this->reviewer, $this->place, $evidence, documentAcceptance()))->toThrow(ValidationException::class);
    expect(config('halal.declarations_enabled'))->toBeFalse()->and($evidence->decisions()->count())->toBe(0);
});

it('rejects malformed issuer names with validation errors rather than executing alias lookup', function () {
    loginDocumentReviewer($this->reviewer);
    $this->post(route('admin.halal-issuers.store'), ['name' => ['unexpected' => 'array'], 'abbreviation' => 'INVALID'])
        ->assertRedirect()->assertSessionHasErrors('name');
    expect(HalalIssuer::count())->toBe(1);
});

it('limits reference-only issuer payloads to reference information and reference audit history', function () {
    $manager = User::factory()->create();
    $manager->assignRole('administrator');
    $manager->givePermissionTo('certification-issuers.manage');
    $issuer = app(IssuerRegistry::class)->assess($manager, $this->issuer, [
        'status' => 'suspended', 'expected_revision' => 0,
        'reason' => 'Private qualified assessor findings in an isolated fixture.',
    ]);
    app(IssuerRegistry::class)->updateReference($this->reviewer, $issuer, [
        'name' => $issuer->name, 'abbreviation' => 'DOCFIX', 'expected_revision' => 1,
        'reason' => 'Reference abbreviation confirmed against submitted organization name.',
    ]);
    loginDocumentReviewer($this->reviewer);
    $this->get(route('admin.halal-issuers.index'))->assertInertia(fn (Assert $page) => $page
        ->where('canAssess', false)->where('issuers.data.0.status', 'suspended')
        ->missing('issuers.data.0.accreditation_reference')->missing('issuers.data.0.accreditation_source')
        ->missing('issuers.data.0.verification_source')->missing('issuers.data.0.certification_scope')
        ->missing('issuers.data.0.reviewed_by')->missing('issuers.data.0.currently_eligible')
        ->has('issuers.data.0.audits', 1)
        ->where('issuers.data.0.audits.0.reason', 'Reference abbreviation confirmed against submitted organization name.'))
        ->assertDontSee('Private qualified assessor findings');
    auth()->logout();
    loginDocumentReviewer($manager);
    $this->get(route('admin.halal-issuers.index'))->assertInertia(fn (Assert $page) => $page
        ->where('canAssess', true)->has('issuers.data.0.accreditation_reference')
        ->has('issuers.data.0.audits', 3)
        ->where('issuers.data.0.audits.1.reason', 'Private qualified assessor findings in an isolated fixture.'));
});

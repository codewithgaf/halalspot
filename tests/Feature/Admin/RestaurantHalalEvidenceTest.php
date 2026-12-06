<?php

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\RestaurantHalalEvidence;
use App\Models\User;
use App\Services\Halal\EffectiveHalalStatus;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Symfony\Component\HttpKernel\Exception\HttpException;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    Storage::fake('local');
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->place = Place::create([
        'name' => 'Fictional Evidence Kitchen', 'slug' => 'fictional-evidence-kitchen',
        'city' => 'City of Iligan', 'address' => 'Fictional Test Street',
        'latitude' => 8.228, 'longitude' => 124.245, 'country_code' => 'PH',
    ]);
    $this->workflow = app(RestaurantEvidenceWorkflow::class);
});

function evidenceInput(string $kind = 'certification'): array
{
    return [
        'kind' => $kind,
        'source' => 'Fictional test evidence supplied directly by the establishment.',
        'branch_scope' => 'Fictional Iligan branch and all food preparation at this establishment.',
        'issuer_key' => $kind === 'certification' ? 'fictional-test-issuer' : null,
        'issued_on' => now('Asia/Manila')->subDay()->toDateString(),
        'meat_ingredient_sources' => 'Fictional documented ingredient sourcing.',
        'preparation_handling' => 'Fictional documented preparation and handling.',
        'pork_alcohol' => 'Fictional documented pork and alcohol policy.',
        'cross_contamination' => 'Fictional documented contamination prevention.',
        'supporting_information' => 'Fictional supporting statement in the uploaded document.',
        'accuracy_attested' => true, 'changes_agreed' => true,
        'certificate_reference' => $kind === 'certification' ? 'FIXTURE-ONLY-001' : null,
        'declarant_name' => $kind === 'declaration' ? 'Fictional Owner' : null,
        'declarant_capacity' => $kind === 'declaration' ? 'Owner' : null,
        'declared_on' => $kind === 'declaration' ? now('Asia/Manila')->toDateString() : null,
        'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_until' => now('Asia/Manila')->addMonth()->toDateString(),
        'document' => UploadedFile::fake()->image('private-original-name.jpg'),
    ];
}

function evidenceApproval(?int $expectedId = null): array
{
    return [
        'decision' => 'approved', 'reason' => 'Fictional authorized source and branch verification completed for this isolated test.',
        'source_reference' => 'Fictional issuer register check; fixture only.',
        'expected_decision_id' => $expectedId,
        'scope_confirmed' => true, 'provenance_confirmed' => true, 'current_validity_confirmed' => true,
    ];
}

function configureEvidenceTestPolicy(): void
{
    config()->set([
        'halal.intake_policy_version' => 'fixture-intake-v1',
        'halal.review_policy_version' => 'fixture-sop-v1',
        'halal.declarations_enabled' => true,
    ]);
    if (! HalalIssuer::where('key', 'fictional-test-issuer')->exists()) {
        (new HalalIssuer)->forceFill([
            'key' => 'fictional-test-issuer', 'name' => 'Fictional test issuer', 'status' => 'active',
            'accreditation_reference' => 'FIXTURE-ONLY', 'accreditation_source' => 'https://ncmf.gov.ph/fixture-only',
            'verification_source' => 'Fictional fixture verification source', 'certification_scope' => 'Fictional establishment coverage',
            'valid_from' => now('Asia/Manila')->subDay()->toDateString(), 'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
            'verified_on' => now('Asia/Manila')->toDateString(), 'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(),
        ])->save();
    }
}

function loginEvidenceAdministrator(User $admin): void
{
    app(EnableTwoFactorAuthentication::class)($admin);
    $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    test()->post('/login', ['email' => $admin->email, 'password' => 'password'])
        ->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($admin->fresh()->two_factor_secret);
    test()->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])
        ->assertRedirect();
    test()->assertAuthenticatedAs($admin);
}

it('defaults to unknown and closes intake without an approved privacy policy', function () {
    config()->set('halal.intake_policy_version', null);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    expect(fn () => $this->workflow->submit($this->admin, $this->place, evidenceInput()))
        ->toThrow(ValidationException::class);
    expect(RestaurantHalalEvidence::count())->toBe(0)
        ->and(Storage::disk('local')->allFiles())->toBe([]);
});

it('stores immutable private evidence with generated filenames and no fabricated decision', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    Storage::disk('local')->assertExists($evidence->document_path);
    expect($evidence->document_path)->toStartWith('restaurant-evidence/'.$this->place->id.'/')
        ->not->toContain('private-original-name')
        ->and($evidence->document_sha256)->toBe(hash('sha256', Storage::disk('local')->get($evidence->document_path)))
        ->and($evidence->toArray())->not->toHaveKeys(['document_path', 'document_sha256', 'source'])
        ->and($evidence->decisions()->count())->toBe(0)
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    expect(fn () => $evidence->forceFill(['source' => 'Replaced'])->save())->toThrow(LogicException::class);
    expect(fn () => $evidence->delete())->toThrow(LogicException::class);
});

it('separates ordinary administration and publishing from verification', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    expect($this->admin->can('places.publish'))->toBeTrue()
        ->and($this->admin->can('certifications.verify'))->toBeFalse();
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval()))
        ->toThrow(AuthorizationException::class);
    expect($evidence->decisions()->count())->toBe(0);
});

it('requires the approved SOP issuer source and declaration procedure', function (string $missing) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $kind = $missing === 'declarations' ? 'declaration' : 'certification';
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput($kind));
    if ($missing === 'issuer') {
        HalalIssuer::query()->update(['status' => 'inactive']);
    }
    config()->set(match ($missing) {
        'sop' => ['halal.review_policy_version' => null],
        'issuer' => [],
        'declarations' => ['halal.declarations_enabled' => false],
    });
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval()))
        ->toThrow(ValidationException::class);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with(['sop', 'issuer', 'declarations']);

it('derives distinct trust classifications only from approved current evidence', function (string $kind, string $status) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput($kind));
    $decision = $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    expect($decision->reviewed_by)->toBe($this->admin->id)
        ->and($decision->review_policy_version)->toBe('fixture-sop-v1')
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe($status);
    expect(fn () => $decision->forceFill(['decision' => 'rejected'])->save())->toThrow(LogicException::class);
    config()->set('halal.review_policy_version', 'fixture-sop-v2');
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with([['certification', 'verified_certification'], ['declaration', 'self_declared']]);

it('does not establish trust from pending rejected or correction-requested submissions', function (string $decision) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    if ($decision !== 'pending') {
        $this->workflow->decide($this->admin, $this->place, $evidence, [
            ...evidenceApproval(), 'decision' => $decision,
        ]);
    }
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with(['pending', 'rejected', 'correction_requested']);

it('checks inclusive Manila dates on reads without a scheduled job', function () {
    $this->travelTo(new DateTimeImmutable('2026-12-05T23:59:59+08:00'));
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, [
        ...evidenceInput(), 'valid_until' => '2026-12-05',
    ]);
    $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('verified_certification');
    $this->travel(1)->seconds();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
});

it('rejects expired future-dated or incomplete approval confirmations', function (string $invalid) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $input = evidenceInput();
    if ($invalid === 'expired') {
        $input['valid_from'] = now('Asia/Manila')->subMonth()->toDateString();
        $input['valid_until'] = now('Asia/Manila')->subDay()->toDateString();
    }
    if ($invalid === 'future') {
        $input['valid_from'] = now('Asia/Manila')->addDay()->toDateString();
    }
    $evidence = $this->workflow->submit($this->admin, $this->place, $input);
    $approval = evidenceApproval();
    if ($invalid === 'confirmation') {
        $approval['provenance_confirmed'] = false;
    }
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $evidence, $approval))->toThrow(ValidationException::class);
})->with(['expired', 'future', 'confirmation']);

it('rejects stale decisions and never silently reapproves terminal evidence', function () {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $approval = $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    $stale = [...evidenceApproval(), 'decision' => 'revoked'];
    try {
        $this->workflow->decide($this->admin, $this->place, $evidence, $stale);
        test()->fail('Stale decision was accepted.');
    } catch (HttpException $exception) {
        expect($exception->getStatusCode())->toBe(409);
    }
    $revocation = $this->workflow->decide($this->admin, $this->place, $evidence, [...$stale, 'expected_decision_id' => $approval->id]);
    expect($evidence->decisions()->count())->toBe(2)
        ->and(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval($revocation->id)))
        ->toThrow(HttpException::class);
});

it('falls back only to an independently approved current declaration', function () {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $certificate = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $approval = $this->workflow->decide($this->admin, $this->place, $certificate, evidenceApproval());
    $declaration = $this->workflow->submit($this->admin, $this->place, evidenceInput('declaration'));
    $this->workflow->decide($this->admin, $this->place, $certificate, [...evidenceApproval($approval->id), 'decision' => 'suspended']);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    $this->workflow->decide($this->admin, $this->place, $declaration, evidenceApproval());
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('self_declared');
});

it('invalidates material draft edits permanently while preserving evidence and saved associations', function () {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    $this->admin->savedPlaces()->attach($this->place);
    loginEvidenceAdministrator($this->admin);
    $this->patch(route('admin.restaurants.update', $this->place), ['name' => $this->place->name, 'description' => 'Non-material updated description'])
        ->assertRedirect(route('admin.restaurants.index'));
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('verified_certification');
    $this->patch(route('admin.restaurants.update', $this->place), ['name' => 'Changed branch identity'])->assertRedirect();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
    $this->patch(route('admin.restaurants.update', $this->place), ['name' => $this->place->name])->assertRedirect();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown')
        ->and($evidence->decisions()->reorder()->latest('id')->first()->decision)->toBe('invalidated')
        ->and($this->admin->savedPlaces()->whereKey($this->place->id)->exists())->toBeTrue();
    Storage::disk('local')->assertExists($evidence->document_path);
});

it('does not trust stale scope snapshots when approving or reading evidence', function () {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    Place::whereKey($this->place->id)->update(['address' => 'A different branch address']);
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval()))->toThrow(ValidationException::class);
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
});

it('rolls back failed decision writes and cleans up only new failed uploads', function () {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $retained = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    RestaurantHalalDecision::created(fn () => throw new RuntimeException('Simulated audit failure.'));
    expect(fn () => $this->workflow->decide($this->admin, $this->place, $retained, evidenceApproval()))->toThrow(RuntimeException::class);
    expect($retained->decisions()->count())->toBe(0);
    RestaurantHalalEvidence::created(fn () => throw new RuntimeException('Simulated evidence persistence failure.'));
    expect(fn () => $this->workflow->submit($this->admin, $this->place, evidenceInput()))->toThrow(RuntimeException::class);
    expect(RestaurantHalalEvidence::count())->toBe(1)
        ->and(Storage::disk('local')->allFiles())->toBe([$retained->document_path]);
});

it('requires real MFA and keeps private downloads scoped and uncached', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $url = route('admin.restaurants.evidence.document', [$this->place, $evidence]);
    $this->get($url)->assertRedirect(route('login'));
    $this->actingAs($this->admin)->get($url)->assertForbidden();
    auth()->logout();
    loginEvidenceAdministrator($this->admin);
    $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Content-Security-Policy', "default-src 'none'; sandbox")
        ->assertHeader('Content-Disposition', 'attachment; filename=evidence-'.$evidence->id.'.jpg');
    expect($this->get($url)->headers->get('Cache-Control'))->toContain('private')->toContain('no-store');
    $other = Place::create(['name' => 'Other', 'slug' => 'other', 'city' => 'City of Iligan']);
    $this->get(route('admin.restaurants.evidence.document', [$other, $evidence]))->assertNotFound();
    DB::table('restaurant_halal_evidence')->where('id', $evidence->id)->update(['document_path' => 'restaurant-evidence/'.$this->place->id.'/../../private/secret.pdf']);
    $this->get($url)->assertNotFound();
});

it('forbids nonstaff and revoked manager permissions from evidence access', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $user = User::factory()->create();
    $user->assignRole('user');
    $this->actingAs($user)->get(route('admin.restaurants.evidence.index', $this->place))->assertForbidden();
    auth()->logout();
    loginEvidenceAdministrator($this->admin);
    $this->admin->roles->each(fn ($role) => $role->revokePermissionTo('places.update'));
    $this->get(route('admin.restaurants.evidence.document', [$this->place, $evidence]))->assertForbidden();
    $this->admin->givePermissionTo('certifications.verify');
    $this->actingAs($this->admin->fresh());
    $this->get(route('admin.restaurants.evidence.index', $this->place))->assertOk();
    $this->admin->forceFill(['account_status' => 'suspended'])->save();
    $this->get(route('admin.restaurants.evidence.index', $this->place))->assertForbidden();
});

it('supports HTTP intake review and safe private props through real Fortify MFA', function () {
    configureEvidenceTestPolicy();
    loginEvidenceAdministrator($this->admin);
    $this->post(route('admin.restaurants.evidence.store', $this->place), [
        ...evidenceInput(), 'decision' => 'approved', 'reviewed_by' => $this->admin->id,
    ])->assertRedirect(route('admin.restaurants.evidence.index', $this->place));
    $evidence = $this->place->halalEvidence()->firstOrFail();
    $this->post(route('admin.restaurants.evidence.decide', [$this->place, $evidence]), evidenceApproval())->assertForbidden();
    $this->admin->givePermissionTo('certifications.verify');
    $this->actingAs($this->admin->fresh());
    $this->post(route('admin.restaurants.evidence.decide', [$this->place, $evidence]), evidenceApproval())
        ->assertRedirect(route('admin.restaurants.evidence.index', $this->place));
    $this->get(route('admin.restaurants.evidence.index', $this->place))->assertInertia(fn (Assert $page) => $page
        ->component('admin/restaurants/evidence')
        ->where('effectiveStatus', 'verified_certification')->where('canReview', true)
        ->has('evidence.data', 1)->has('evidence.data.0.decisions', 1)
        ->missing('evidence.data.0.document_path')->missing('evidence.data.0.document_sha256'));
});

it('validates evidence formats sizes scope metadata and dates before storage', function (string $invalid) {
    configureEvidenceTestPolicy();
    $input = evidenceInput('declaration');
    match ($invalid) {
        'file' => $input['document'] = UploadedFile::fake()->create('unsafe.svg', 10, 'image/svg+xml'),
        'size' => $input['document'] = UploadedFile::fake()->create('oversized.pdf', 5121, 'application/pdf'),
        'metadata' => $input['declarant_capacity'] = null,
        'dates' => $input['valid_until'] = '2020-01-01',
    };
    expect(fn () => $this->workflow->submit($this->admin, $this->place, $input))->toThrow(ValidationException::class);
    expect(Storage::disk('local')->allFiles())->toBe([]);
})->with(['file', 'size', 'metadata', 'dates']);

it('refuses populated evidence rollback without losing history', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $migration = require database_path('migrations/2026_12_05_000001_create_restaurant_halal_evidence_tables.php');
    expect(fn () => $migration->down())->toThrow(RuntimeException::class)
        ->and(RestaurantHalalEvidence::whereKey($evidence->id)->exists())->toBeTrue();
});

it('bounds declaration validity and certificate reassessment to 180 inclusive business dates', function (string $kind) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, [
        ...evidenceInput($kind), 'valid_from' => now('Asia/Manila')->toDateString(), 'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
    ]);
    $decision = $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    expect($decision->reassess_by)->toBe(now('Asia/Manila')->addDays(179)->toDateString());
    $this->travel(179)->days();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->not->toBe('unknown');
    $this->travel(1)->days();
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with(['certification', 'declaration']);

it('immediately loses certified eligibility when the issuer is suspended or reassessment is overdue', function (string $change) {
    configureEvidenceTestPolicy();
    $this->admin->givePermissionTo('certifications.verify');
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $this->workflow->decide($this->admin, $this->place, $evidence, evidenceApproval());
    HalalIssuer::where('key', 'fictional-test-issuer')->update(match ($change) {
        'suspension' => ['status' => 'suspended'],
        'overdue' => ['reassess_by' => now('Asia/Manila')->subDay()->toDateString(), 'verified_on' => now('Asia/Manila')->subDays(180)->toDateString()],
    });
    expect(app(EffectiveHalalStatus::class)->forPlace($this->place))->toBe('unknown');
})->with(['suspension', 'overdue']);

it('rejects a symlink masquerading as a private evidence document', function () {
    configureEvidenceTestPolicy();
    $evidence = $this->workflow->submit($this->admin, $this->place, evidenceInput());
    $disk = Storage::disk('local');
    $disk->put('other-private.txt', 'Private unrelated fixture content');
    $disk->delete($evidence->document_path);
    symlink($disk->path('other-private.txt'), $disk->path($evidence->document_path));
    loginEvidenceAdministrator($this->admin);
    $this->get(route('admin.restaurants.evidence.document', [$this->place, $evidence]))->assertNotFound()->assertDontSee('Private unrelated fixture content');
});

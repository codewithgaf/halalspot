<?php

use App\Models\HalalIssuer;
use App\Models\User;
use App\Services\Halal\IssuerRegistry;
use Database\Seeders\HalalIssuerCandidateSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Symfony\Component\HttpKernel\Exception\HttpException;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->registry = app(IssuerRegistry::class);
});

function issuerAssessment(int $revision = 0): array
{
    return [
        'status' => 'active', 'expected_revision' => $revision,
        'reason' => 'Fictional accreditation and establishment scope checked in an isolated test.',
        'accreditation_reference' => 'FICTIONAL-ACCREDITATION-001',
        'accreditation_source' => 'https://ncmf.gov.ph/fixture-only-not-real-accreditation',
        'verification_source' => 'Independently confirmed fictional issuer contact for fixture only.',
        'certification_scope' => 'Fictional scope covering complete restaurant establishments, not a single product.',
        'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
        'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
        'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(),
        'scope_confirmed' => true,
    ];
}

it('seeds all founder candidates pending without overwriting any existing decision', function () {
    $this->seed(HalalIssuerCandidateSeeder::class);
    expect(HalalIssuer::count())->toBe(15)
        ->and(HalalIssuer::where('status', 'pending')->count())->toBe(15);
    HalalIssuer::where('key', 'idcp')->update(['status' => 'suspended']);
    $this->seed(HalalIssuerCandidateSeeder::class);
    expect(HalalIssuer::count())->toBe(15)
        ->and(HalalIssuer::where('key', 'idcp')->first()->status)->toBe('suspended');
});

it('requires separate issuer management authority beyond publication and certification review', function () {
    $this->admin->givePermissionTo('certifications.verify');
    expect(fn () => $this->registry->create($this->admin, ['key' => 'fixture', 'name' => 'Fictional issuer']))
        ->toThrow(AuthorizationException::class);
    expect(HalalIssuer::count())->toBe(0);
});

it('records current scoped approval and requires fresh revision for suspension and reassessment', function () {
    $this->admin->givePermissionTo('certification-issuers.manage');
    $issuer = $this->registry->create($this->admin, ['key' => 'fixture', 'name' => 'Fictional issuer', 'status' => 'active']);
    expect($issuer->status)->toBe('pending')->and($issuer->isCurrentlyEligible())->toBeFalse();
    $active = $this->registry->assess($this->admin, $issuer, issuerAssessment());
    expect($active->isCurrentlyEligible())->toBeTrue()->and($active->revision)->toBe(1)
        ->and($active->reviewed_by)->toBe($this->admin->id);
    expect(fn () => $this->registry->assess($this->admin, $issuer, issuerAssessment()))->toThrow(HttpException::class);
    $suspended = $this->registry->assess($this->admin, $issuer, [
        'status' => 'suspended', 'expected_revision' => 1, 'reason' => 'Credible source requires a precautionary reassessment.',
    ]);
    expect($suspended->isCurrentlyEligible())->toBeFalse()
        ->and(DB::table('halal_issuer_audits')->where('issuer_id', $issuer->id)->count())->toBe(3);
});

it('fails closed after accreditation expiry or the mandatory reassessment deadline', function (string $field) {
    $this->admin->givePermissionTo('certification-issuers.manage');
    $issuer = $this->registry->create($this->admin, ['key' => 'fixture', 'name' => 'Fictional issuer']);
    $active = $this->registry->assess($this->admin, $issuer, [
        ...issuerAssessment(), $field => now('Asia/Manila')->toDateString(),
    ]);
    expect($active->isCurrentlyEligible())->toBeTrue();
    $this->travel(1)->days();
    expect($active->isCurrentlyEligible())->toBeFalse();
})->with(['valid_until', 'reassess_by']);

it('rejects missing scope unapproved accreditation sources and extended reassessment intervals', function (string $invalid) {
    $this->admin->givePermissionTo('certification-issuers.manage');
    $issuer = $this->registry->create($this->admin, ['key' => 'fixture', 'name' => 'Fictional issuer']);
    $assessment = issuerAssessment();
    match ($invalid) {
        'scope' => $assessment['scope_confirmed'] = false,
        'source' => $assessment['accreditation_source'] = 'https://unofficial.example.test/accreditation',
        'deadline' => $assessment['reassess_by'] = now('Asia/Manila')->addDays(180)->toDateString(),
    };
    expect(fn () => $this->registry->assess($this->admin, $issuer, $assessment))->toThrow(ValidationException::class);
    expect($issuer->fresh()->status)->toBe('pending');
})->with(['scope', 'source', 'deadline']);

it('requires real MFA and explicit permission for HTTP issuer approval', function () {
    $this->admin->givePermissionTo('certification-issuers.manage');
    $issuer = $this->registry->create($this->admin, ['key' => 'fixture', 'name' => 'Fictional issuer']);
    $url = route('admin.halal-issuers.update', $issuer);
    $this->actingAs($this->admin)->patch($url, issuerAssessment())->assertForbidden();
    auth()->logout();
    app(EnableTwoFactorAuthentication::class)($this->admin);
    $this->admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    $this->post('/login', ['email' => $this->admin->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($this->admin->fresh()->two_factor_secret);
    $this->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
    $this->patch($url, issuerAssessment())->assertRedirect(route('admin.halal-issuers.index'));
    $this->get(route('admin.halal-issuers.index'))->assertOk();
    $this->admin->revokePermissionTo('certification-issuers.manage');
    $this->actingAs($this->admin->fresh())->patch($url, [...issuerAssessment(1), 'status' => 'inactive'])->assertForbidden();
});

it('rejects an incomplete active issuer at the PostgreSQL persistence boundary', function () {
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('PostgreSQL-specific active issuer integrity check.');
    }
    expect(fn () => DB::transaction(fn () => DB::table('halal_issuers')->insert([
        'key' => 'invalid-active', 'name' => 'Fictional invalid issuer', 'status' => 'active',
    ])))->toThrow(QueryException::class);
});

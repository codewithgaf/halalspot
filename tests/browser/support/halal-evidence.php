<?php

// CLI-only, isolated fixture. Never enables providers or alters real issuer records.
use App\Models\Place;
use App\Models\User;
use App\Services\Halal\EvidenceScope;
use App\Services\Halal\IssuerRegistry;
use App\Services\Places\RestaurantLifecycle;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

require dirname(__DIR__, 3).'/vendor/autoload.php';
if (getenv('APP_ENV') !== 'testing') {
    throw new RuntimeException('Evidence fixtures require APP_ENV=testing.');
}
$app = require dirname(__DIR__, 3).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
// Laravel's uncaught CLI renderer writes formatted errors to stdout and may
// exit successfully. Preserve stdout for fixture payloads and fail the caller.
set_exception_handler(static function (Throwable $exception): never {
    fwrite(STDERR, 'Evidence fixture failed: '.$exception::class.': '.$exception->getMessage().PHP_EOL);
    exit(1);
});
$expected = realpath(base_path('playwright/.cache/database.sqlite'));
$storage = realpath(base_path('playwright/.cache/private-storage'));
if (! $app->environment('testing') || DB::getDefaultConnection() !== 'sqlite' || $expected === false
    || realpath(DB::connection()->getDatabaseName()) !== $expected || $storage === false
    || realpath(config('filesystems.disks.local.root')) !== $storage) {
    throw new RuntimeException('Evidence fixtures require isolated Playwright database and private storage.');
}
$action = $argv[1] ?? '';
if (in_array($action, ['setup', 'setup-documents'], true)) {
    $token = bin2hex(random_bytes(8));
    $admin = User::factory()->create([
        'email' => 'evidence-'.$token.'@example.test', 'password' => 'playwright-evidence-only-2026',
    ]);
    $admin->assignRole('administrator');
    $documentReview = $action === 'setup-documents';
    $admin->givePermissionTo($documentReview ? ['halal-evidence.review', 'halal-issuers.manage-reference'] : ['certifications.verify', 'certification-issuers.manage']);
    app(EnableTwoFactorAuthentication::class)($admin);
    $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    $registry = app(IssuerRegistry::class);
    $issuer = $registry->create($admin, ['key' => 'fixture-'.$token, 'name' => 'Fictional browser-only issuer '.$token]);
    if (! $documentReview) {
        $registry->assess($admin, $issuer, [
            'status' => 'active', 'expected_revision' => 0,
            'reason' => 'Synthetic browser-only accreditation and scope fixture. Never real accreditation.',
            'accreditation_reference' => 'FIXTURE-ONLY', 'accreditation_source' => 'https://ncmf.gov.ph/fixture-only',
            'verification_source' => 'Synthetic official channel for deterministic browser testing only.',
            'certification_scope' => 'Synthetic whole-restaurant branch scope, for browser testing only.',
            'valid_from' => now('Asia/Manila')->subDay()->toDateString(),
            'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
            'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(), 'scope_confirmed' => true,
        ]);
    }
    $place = Place::create([
        'name' => 'Fictional Evidence Restaurant '.$token, 'slug' => 'evidence-'.$token,
        'city' => 'City of Iligan', 'address' => 'Synthetic browser fixture address',
        'latitude' => 8.228, 'longitude' => 124.245,
    ]);
    $place->locality_code = '1030900000';
    $place->save();
    echo json_encode(['id' => $place->id, 'email' => $admin->email, 'issuer' => $issuer->key, 'slug' => $place->slug, 'name' => $place->name,
        'today' => now('Asia/Manila')->toDateString(), 'until' => now('Asia/Manila')->addMonth()->toDateString()], JSON_THROW_ON_ERROR);
} elseif ($action === 'otp') {
    $email = $argv[2] ?? '';
    if (! preg_match('/\Aevidence-[a-f0-9]{16}@example\.test\z/D', $email)) {
        throw new RuntimeException('Only dedicated evidence fixture identities are allowed.');
    }
    $admin = User::where('email', $email)->firstOrFail();
    echo app(Google2FA::class)->getCurrentOtp(Fortify::currentEncrypter()->decrypt($admin->two_factor_secret));
} elseif ($action === 'geography') {
    $place = Place::whereKey($argv[2] ?? '')->where('slug', 'like', 'evidence-%')->firstOrFail();
    DB::table('place_geographic_verifications')->insert([
        'place_id' => $place->id, 'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($place),
        'locality_code' => $place->locality_code, 'source_key' => 'fixture-geography', 'source_version' => 'fixture-v1',
        'source_reference' => 'Synthetic isolated browser fixture. Never production geographic proof.',
        'is_synthetic' => true, 'verified_at' => now('UTC'), 'expires_at' => now('UTC')->addMonth(),
    ]);
    echo 'synthetic test geography recorded';
} elseif ($action === 'restore-private') {
    $place = Place::whereKey($argv[2] ?? '')->where('slug', 'like', 'evidence-%')->firstOrFail();
    if (! preg_match('/\Aevidence-[a-f0-9]{16}\z/D', $place->slug)) {
        throw new RuntimeException('Only dedicated evidence fixtures may be restored.');
    }
    if ($place->publication_status === 'published') {
        $actor = User::where('email', $place->slug.'@example.test')->firstOrFail();
        app(RestaurantLifecycle::class)->transition($actor, $place, 'unpublish', $place->lifecycle_revision,
            'Return the isolated browser documentation fixture to private draft after assertions.');
    }
    echo 'fictional fixture remains private';
} elseif ($action === 'state') {
    $place = Place::whereKey($argv[2] ?? '')->where('slug', 'like', 'evidence-%')->firstOrFail();
    echo json_encode(['count' => $place->halalEvidence()->count(), 'files_exist' => $place->halalEvidence()->get()
        ->every(fn ($item) => Storage::disk('local')->exists($item->document_path))], JSON_THROW_ON_ERROR);
} else {
    throw new RuntimeException('Unknown evidence fixture action.');
}

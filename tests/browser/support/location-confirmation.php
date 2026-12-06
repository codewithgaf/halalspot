<?php

// CLI-only fictional fixtures. Never touch development data or forge an HTTP MFA session.
use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\User;
use App\Services\Halal\IssuerRegistry;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Services\Places\RestaurantLifecycle;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

require dirname(__DIR__, 3).'/vendor/autoload.php';
if (getenv('APP_ENV') !== 'testing') {
    throw new RuntimeException('Location fixtures require testing.');
}
$app = require dirname(__DIR__, 3).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$expected = realpath(base_path('playwright/.cache/database.sqlite'));
$storage = realpath(base_path('playwright/.cache/private-storage'));
if (! $app->environment('testing') || DB::getDefaultConnection() !== 'sqlite' || $expected === false
    || realpath(DB::connection()->getDatabaseName()) !== $expected || $storage === false
    || realpath(config('filesystems.disks.local.root')) !== $storage) {
    throw new RuntimeException('Location fixtures require disposable browser database and media.');
}
$action = $argv[1] ?? '';
if ($action === 'create') {
    $admin = User::firstOrCreate(['email' => 'location-admin@example.test'], ['name' => 'Fictional Location Administrator', 'password' => 'playwright-test-only-2026']);
    $admin->assignRole('administrator');
    $admin->givePermissionTo(['places.confirm-location', 'halal-evidence.review', 'halal-issuers.manage-reference']);
    if ($admin->two_factor_secret === null) {
        app(EnableTwoFactorAuthentication::class)($admin);
        $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    }
    $place = Place::create(['name' => 'Fictional Cebu Location Kitchen', 'slug' => 'fictional-cebu-location-'.bin2hex(random_bytes(6)), 'city' => 'City of Cebu', 'address' => 'Synthetic browser-only Cebu branch address', 'latitude' => 10.3157, 'longitude' => 123.8854]);
    $place->forceFill(['locality_code' => '0730600000'])->save();
    $issuer = app(IssuerRegistry::class)->create($admin, ['name' => 'Fictional Location Browser Reference '.bin2hex(random_bytes(4))]);
    $workflow = app(RestaurantEvidenceWorkflow::class);
    $evidence = $workflow->submit($admin, $place, [
        'kind' => 'certification', 'issuer_key' => $issuer->key, 'certificate_reference' => 'SYNTHETIC-BROWSER-LOCATION',
        'source' => 'Synthetic document provided for isolated browser test only.', 'branch_scope' => 'Fictional whole restaurant at synthetic Cebu branch.',
        'issued_on' => now('Asia/Manila')->subDay()->toDateString(), 'valid_from' => now('Asia/Manila')->subDay()->toDateString(), 'valid_until' => now('Asia/Manila')->addMonth()->toDateString(),
        'document' => UploadedFile::fake()->image('synthetic-private-certificate.jpg'),
    ]);
    $workflow->decide($admin, $place, $evidence, [...array_fill_keys(RestaurantHalalDecision::DOCUMENT_CHECKS, true),
        'decision' => 'document_accepted', 'expected_decision_id' => null, 'reason' => 'Synthetic document consistency review only; no real authenticity or accreditation claim.',
        'source_reference' => 'Synthetic browser document; fictional branch consistency check.',
    ]);
    $path = 'restaurant-photos/'.$place->id.'/synthetic.png';
    Storage::disk('local')->put($path, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='));
    $place->photos()->create(['path' => $path, 'position' => 1, 'is_cover' => true]);
    echo json_encode(['id' => $place->id, 'slug' => $place->slug, 'reassessBy' => now('Asia/Manila')->addMonth()->toDateString()]);
} elseif ($action === 'otp') {
    $admin = User::where('email', 'location-admin@example.test')->firstOrFail();
    echo app(Google2FA::class)->getCurrentOtp(Fortify::currentEncrypter()->decrypt($admin->two_factor_secret));
} elseif ($action === 'state' || $action === 'cleanup') {
    $place = Place::findOrFail((int) ($argv[2] ?? 0));
    if ($action === 'cleanup' && $place->publication_status === 'published') {
        app(RestaurantLifecycle::class)->transition(User::where('email', 'location-admin@example.test')->firstOrFail(), $place, 'unpublish', $place->lifecycle_revision, 'Restore fictional location fixture to draft after browser verification.');
        $place->refresh();
    }
    echo json_encode(['publication_status' => $place->publication_status, 'proofs' => DB::table('place_geographic_verifications')->where('place_id', $place->id)->count(), 'decision' => $place->halalEvidence()->firstOrFail()->latestDecision->decision]);
} else {
    throw new RuntimeException('Unknown location fixture action.');
}

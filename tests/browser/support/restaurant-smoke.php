<?php

// CLI-only fixture access. No HTTP route or authentication/session bypass.
use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

require dirname(__DIR__, 3).'/vendor/autoload.php';

if (getenv('APP_ENV') !== 'testing') {
    throw new RuntimeException('Browser fixture access requires APP_ENV=testing.');
}

$app = require dirname(__DIR__, 3).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$expectedDatabase = base_path('playwright/.cache/database.sqlite');
$expectedPath = realpath($expectedDatabase);

if (
    ! $app->environment('testing')
    || DB::getDefaultConnection() !== 'sqlite'
    || $expectedPath === false
    || realpath(DB::connection()->getDatabaseName()) !== $expectedPath
) {
    throw new RuntimeException('Browser fixture access requires the isolated Playwright database.');
}

$action = $argv[1] ?? '';

if ($action === 'otp') {
    $admin = User::where('email', 'restaurant-admin@example.test')->firstOrFail();
    $secret = Fortify::currentEncrypter()->decrypt($admin->two_factor_secret);
    echo app(Google2FA::class)->getCurrentOtp($secret);
} elseif ($action === 'deactivate' || $action === 'restore') {
    DB::transaction(function () use ($action): void {
        Cuisine::where('slug', 'filipino')->update(['is_active' => $action === 'restore']);
        RestaurantCategory::where('slug', 'casual-dining')->update(['is_active' => $action === 'restore']);
    });
} elseif ($action === 'draft') {
    $place = Place::where('slug', 'rev-real-classification-smoke')->firstOrFail();
    echo json_encode([
        'name' => $place->name,
        'place_type' => $place->place_type,
        'publication_status' => $place->publication_status,
        'published_at' => $place->published_at,
        'category' => $place->restaurantDetail?->category?->slug,
        'cuisines' => $place->restaurantDetail?->cuisines()->orderBy('slug')->pluck('slug')->all(),
        'photos' => $place->photos()->count(),
    ], JSON_THROW_ON_ERROR);
} else {
    throw new RuntimeException('Unsupported browser fixture action.');
}

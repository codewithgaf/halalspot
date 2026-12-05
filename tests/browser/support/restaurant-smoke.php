<?php

// CLI-only fixture access. No HTTP route or authentication/session bypass.
use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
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
} elseif ($action === 'deactivate') {
    DB::transaction(function (): void {
        Cuisine::where('slug', 'filipino')->update(['is_active' => false]);
        RestaurantCategory::where('slug', 'casual-dining')->update(['is_active' => false]);
    });
} elseif ($action === 'taxonomy' || $action === 'edit-taxonomy') {
    $categorySlug = $action === 'taxonomy' ? 'casual-dining' : 'fine-dining';
    $cuisineSlug = $action === 'taxonomy' ? 'filipino' : 'bangladeshi';
    echo json_encode([
        'category_active' => RestaurantCategory::where('slug', $categorySlug)->firstOrFail()->is_active,
        'cuisine_active' => Cuisine::where('slug', $cuisineSlug)->firstOrFail()->is_active,
    ], JSON_THROW_ON_ERROR);
} elseif ($action === 'restore' || $action === 'edit-restore') {
    // Never guess active=true: the caller must supply the pre-mutation snapshot.
    $previous = json_decode($argv[2] ?? '', true, 512, JSON_THROW_ON_ERROR);
    if (! is_array($previous) || count($previous) !== 2
        || ! is_bool($previous['category_active'] ?? null)
        || ! is_bool($previous['cuisine_active'] ?? null)) {
        throw new RuntimeException('Taxonomy restoration requires the original boolean states.');
    }
    $categorySlug = $action === 'restore' ? 'casual-dining' : 'fine-dining';
    $cuisineSlug = $action === 'restore' ? 'filipino' : 'bangladeshi';
    DB::transaction(function () use ($previous, $categorySlug, $cuisineSlug): void {
        RestaurantCategory::where('slug', $categorySlug)->update(['is_active' => $previous['category_active']]);
        Cuisine::where('slug', $cuisineSlug)->update(['is_active' => $previous['cuisine_active']]);
    });
} elseif ($action === 'modal-fixture') {
    // Metadata only: no access to the shared development media disk.
    $place = DB::transaction(function (): Place {
        $place = Place::firstOrCreate(['slug' => 'e2e-modal-position'], [
            'name' => 'E2E Modal Position Restaurant', 'city' => 'City of Iligan',
            'description' => str_repeat('Dedicated modal positioning fixture. ', 20),
            'address' => 'Fictional browser test address',
        ]);
        for ($position = 1; $position <= 5; $position++) {
            $place->photos()->firstOrCreate(['position' => $position], [
                'path' => 'restaurant-photos/'.$place->id.'/modal-fixture-'.$position.'.png',
                'is_cover' => $position === 1,
            ]);
        }

        return $place;
    });
    echo $place->id;
} elseif ($action === 'edit-fixture') {
    // Dedicated draft, no shared media and no changes to the founder's account.
    DB::transaction(function (): void {
        $place = Place::firstOrCreate(['slug' => 'e2e-edit-restaurant'], [
            'name' => 'E2E Edit Restaurant', 'city' => 'City of Iligan',
            'province' => null, 'description' => 'Original description',
            'address' => 'Original address', 'latitude' => 8.228, 'longitude' => 124.245,
        ]);
        $category = RestaurantCategory::where('slug', 'fine-dining')->firstOrFail();
        $cuisine = Cuisine::where('slug', 'bangladeshi')->firstOrFail();
        $detail = $place->restaurantDetail()->firstOrCreate([], ['restaurant_category_id' => $category->id]);
        $detail->update(['restaurant_category_id' => $category->id]);
        $detail->cuisines()->sync([$cuisine->id]);
        $category->update(['is_active' => false]);
        $cuisine->update(['is_active' => false]);
        echo $place->id;
    });
} elseif ($action === 'edit-state') {
    $place = Place::where('slug', 'e2e-edit-restaurant')->firstOrFail();
    echo json_encode([
        ...$place->only(['id', 'slug', 'name', 'description', 'address', 'city', 'province', 'latitude', 'longitude', 'place_type', 'publication_status', 'published_at']),
        'category' => $place->restaurantDetail?->category?->slug,
        'cuisines' => $place->restaurantDetail?->cuisines()->orderBy('slug')->pluck('slug')->all(),
        'photos' => $place->photos()->count(),
    ], JSON_THROW_ON_ERROR);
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
} elseif (in_array($action, [
    'media-fixture',
    'media-state',
    'media-cleanup',
], true)) {
    $expectedStorage = realpath(
        base_path('playwright/.cache/private-storage')
    );

    $actualStorage = realpath(
        config('filesystems.disks.local.root')
    );

    if (
        $expectedStorage === false
        || $actualStorage !== $expectedStorage
        || is_link(base_path('playwright/.cache/private-storage'))
    ) {
        throw new RuntimeException(
            'Media fixtures require isolated Playwright private storage.'
        );
    }

    $disk = Storage::disk('local');
    $slug = 'e2e-real-media-restaurant';

    if ($action === 'media-fixture') {
        $place = Place::create([
            'slug' => $slug,
            'name' => 'E2E Real Media Restaurant',
            'city' => 'City of Iligan',
            'description' => 'Disposable media integration fixture.',
            'address' => 'Fictional browser test address',
            'latitude' => 8.228,
            'longitude' => 124.245,
        ]);

        echo $place->id;
    } elseif ($action === 'media-state') {
        $place = Place::where('slug', $slug)->firstOrFail();

        echo json_encode([
            'id' => $place->id,
            'photos' => $place->photos()
                ->orderBy('position')
                ->get()
                ->map(fn ($photo) => [
                    'id' => $photo->id,
                    'path' => $photo->path,
                    'position' => $photo->position,
                    'is_cover' => (bool) $photo->is_cover,
                    'exists' => $disk->exists($photo->path),
                    'size' => $disk->exists($photo->path)
                        ? $disk->size($photo->path)
                        : null,
                ])->all(),
            'files' => $disk->allFiles(
                'restaurant-photos/'.$place->id
            ),
        ], JSON_THROW_ON_ERROR);
    } else {
        $place = Place::where('slug', $slug)->first();

        if ($place) {
            $directory = 'restaurant-photos/'.$place->id;

            if (
                $disk->directoryExists($directory)
                && ! $disk->deleteDirectory($directory)
            ) {
                throw new RuntimeException(
                    'Unable to clean up isolated media fixture.'
                );
            }

            $place->delete();
        }
    }
} else {
    throw new RuntimeException('Unsupported browser fixture action.');
}

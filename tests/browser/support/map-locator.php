<?php

use App\Models\Place;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Support\EligibleRestaurant;

require dirname(__DIR__, 3).'/vendor/autoload.php';
if (getenv('APP_ENV') !== 'testing') {
    throw new RuntimeException('Map fixtures require testing.');
}
$app = require dirname(__DIR__, 3).'/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
$expected = realpath(base_path('playwright/.cache/database.sqlite'));
$storage = realpath(base_path('playwright/.cache/private-storage'));
if (! $app->environment('testing') || DB::getDefaultConnection() !== 'sqlite' || $expected === false
    || realpath(DB::connection()->getDatabaseName()) !== $expected || $storage === false
    || realpath(config('filesystems.disks.local.root')) !== $storage) {
    throw new RuntimeException('Map fixtures require isolated browser database and media.');
}
$action = $argv[1] ?? '';
if ($action === 'fixture') {
    $place = Place::create(['name' => 'Fictional Map Locator Kitchen', 'slug' => 'map-locator-'.bin2hex(random_bytes(6)), 'city' => 'City of Iligan', 'address' => 'Synthetic map test address', 'latitude' => 8.228, 'longitude' => 124.245]);
    EligibleRestaurant::prepare($place);
    $path = 'restaurant-photos/'.$place->id.'/map-fixture.png';
    Storage::disk('local')->put($path, base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='));
    $photo = $place->photos()->create(['path' => $path, 'position' => 1, 'is_cover' => true]);
    echo json_encode(['id' => $place->id, 'slug' => $place->slug, 'photoId' => $photo->id]);
} elseif ($action === 'state') {
    $place = Place::findOrFail((int) ($argv[2] ?? 0));
    echo json_encode(['id' => $place->id, 'slug' => $place->slug, 'latitude' => $place->latitude, 'longitude' => $place->longitude, 'photos' => $place->photos()->count(), 'decision' => $place->halalEvidence()->first()?->latestDecision?->decision, 'public' => $place->publication_status]);
} elseif ($action === 'find') {
    $place = Place::where('name', $argv[2] ?? '')->firstOrFail();
    echo json_encode(['id' => $place->id, 'latitude' => $place->latitude, 'longitude' => $place->longitude, 'status' => $place->publication_status]);
} else {
    throw new RuntimeException('Unknown map fixture action.');
}

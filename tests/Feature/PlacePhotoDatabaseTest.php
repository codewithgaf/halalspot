<?php

use App\Models\Place;
use App\Models\PlacePhoto;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

/**
 * Create a restaurant with a unique slug.
 */
function createPhotoTestRestaurant(): Place
{
    return Place::query()->create([
        'name' => 'Photo Test Restaurant',
        'slug' => 'photo-test-'.str()->random(12),
        'city' => 'Bislig',
        'province' => 'Surigao del Sur',
        'country_code' => 'PH',
    ]);
}

/**
 * Create photo metadata without uploading an actual file.
 */
function createPhotoRecord(
    Place $place,
    int $position,
    bool $isCover = false
): PlacePhoto {
    return $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/photo-{$position}.jpg",
        'position' => $position,
        'is_cover' => $isCover,
    ]);
}

it('allows a restaurant to have multiple photos', function () {
    $place = createPhotoTestRestaurant();

    createPhotoRecord($place, 1, true);
    createPhotoRecord($place, 2);
    createPhotoRecord($place, 3);

    expect($place->photos()->count())->toBe(3);
});

it('associates each photo with its restaurant', function () {
    $place = createPhotoTestRestaurant();

    $photo = createPhotoRecord($place, 1, true);

    expect($photo->place->is($place))->toBeTrue();
});

it('returns restaurant photos in position order', function () {
    $place = createPhotoTestRestaurant();

    createPhotoRecord($place, 3);
    createPhotoRecord($place, 1, true);
    createPhotoRecord($place, 2);

    expect(
        $place->photos->pluck('position')->all()
    )->toBe([1, 2, 3]);
});

it('rejects duplicate photo positions for the same restaurant', function () {
    $place = createPhotoTestRestaurant();

    createPhotoRecord($place, 1, true);

    expect(fn () => createPhotoRecord($place, 1))
        ->toThrow(QueryException::class);
});

it('allows different restaurants to use the same photo position', function () {
    $first = createPhotoTestRestaurant();
    $second = createPhotoTestRestaurant();

    createPhotoRecord($first, 1, true);
    createPhotoRecord($second, 1, true);

    expect($first->photos()->count())->toBe(1)
        ->and($second->photos()->count())->toBe(1);
});

it('rejects multiple cover photos for the same restaurant', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Partial unique cover index is PostgreSQL-specific.'
        );
    }

    $place = createPhotoTestRestaurant();

    createPhotoRecord($place, 1, true);

    expect(fn () => createPhotoRecord($place, 2, true))
        ->toThrow(QueryException::class);
});

it('rejects photo positions outside the allowed range', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Position check constraint is PostgreSQL-specific.'
        );
    }

    $place = createPhotoTestRestaurant();

    expect(fn () => createPhotoRecord($place, 0))
        ->toThrow(QueryException::class);
});

it('deletes photo metadata when its restaurant is deleted', function () {
    $place = createPhotoTestRestaurant();

    $photo = createPhotoRecord($place, 1, true);

    $photoId = $photo->id;

    $place->delete();

    expect(PlacePhoto::query()->find($photoId))->toBeNull();
});

<?php

use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Models\RestaurantDetail;
use App\Models\User;
use Database\Seeders\RestaurantClassificationSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

function classificationRestaurant(string $slug = 'classification-test'): Place
{
    return Place::create(['name' => 'Classification Test', 'slug' => $slug, 'city' => 'Iligan City']);
}

beforeEach(function () {
    $this->seed(RestaurantClassificationSeeder::class);
});

it('installs only the approved reference data idempotently without reactivating records', function () {
    $cuisine = Cuisine::where('slug', 'filipino')->firstOrFail();
    $category = RestaurantCategory::where('slug', 'casual-dining')->firstOrFail();
    $detail = classificationRestaurant()->restaurantDetail()->create(['restaurant_category_id' => $category->id]);
    $detail->cuisines()->attach($cuisine->id, ['created_at' => now()]);
    $cuisine->update(['is_active' => false]);
    $category->update(['is_active' => false]);

    $this->artisan('restaurants:install-classifications')->assertSuccessful();
    $this->seed(RestaurantClassificationSeeder::class);

    expect(Cuisine::count())->toBe(24)
        ->and(RestaurantCategory::count())->toBe(10)
        ->and(Cuisine::where('slug', 'filipino')->value('id'))->toBe($cuisine->id)
        ->and(RestaurantCategory::where('slug', 'casual-dining')->value('id'))->toBe($category->id)
        ->and($cuisine->fresh()->is_active)->toBeFalse()
        ->and($category->fresh()->is_active)->toBeFalse()
        ->and($detail->fresh()->cuisines->modelKeys())->toBe([$cuisine->id])
        ->and(User::count())->toBe(0);
});

it('allows existing restaurants without details and a nullable category', function () {
    $place = classificationRestaurant();
    expect($place->restaurantDetail)->toBeNull();
    $detail = $place->restaurantDetail()->create();
    expect($detail->getKeyName())->toBe('place_id')
        ->and($detail->getIncrementing())->toBeFalse()
        ->and($detail->place->is($place))->toBeTrue()
        ->and($detail->category)->toBeNull();
});

it('supports shared cuisines and inverse category relationships without an updated pivot timestamp', function () {
    $category = RestaurantCategory::firstOrFail();
    $cuisines = Cuisine::orderBy('id')->take(2)->get();
    $first = classificationRestaurant('first')->restaurantDetail()->create(['restaurant_category_id' => $category->id]);
    $second = classificationRestaurant('second')->restaurantDetail()->create();
    $first->cuisines()->attach($cuisines->modelKeys(), ['created_at' => now()]);
    $second->cuisines()->attach($cuisines->first()->id, ['created_at' => now()]);
    expect($first->cuisines()->count())->toBe(2)
        ->and($cuisines->first()->restaurants()->count())->toBe(2)
        ->and($category->restaurants()->first()->is($first))->toBeTrue()
        ->and(DB::table('restaurant_cuisine')->where('place_id', $first->place_id)->whereNull('created_at')->exists())->toBeFalse();
});

it('rejects duplicate taxonomy identifiers', function (string $table, string $column) {
    $existing = DB::table($table)->first();
    expect(fn () => DB::table($table)->insert([
        'name' => $column === 'name' ? $existing->name : 'Another name',
        'slug' => $column === 'slug' ? $existing->slug : 'another-slug',
    ]))->toThrow(QueryException::class);
})->with([
    ['cuisines', 'slug'], ['cuisines', 'name'],
    ['restaurant_categories', 'slug'], ['restaurant_categories', 'name'],
]);

it('rejects duplicate restaurant details', function () {
    $place = classificationRestaurant();
    $place->restaurantDetail()->create();
    expect(fn () => DB::table('restaurant_details')->insert(['place_id' => $place->id]))->toThrow(QueryException::class);
});

it('rejects invalid classification foreign keys', function (string $table, array $values) {
    expect(fn () => DB::table($table)->insert($values))->toThrow(QueryException::class);
})->with([
    ['restaurant_details', ['place_id' => 999999]],
    ['restaurant_cuisine', ['place_id' => 999999, 'cuisine_id' => 999999, 'created_at' => '2026-12-04 00:00:00']],
]);

it('rejects invalid category references', function () {
    $place = classificationRestaurant();
    expect(fn () => $place->restaurantDetail()->create(['restaurant_category_id' => 999999]))->toThrow(QueryException::class);
});

it('rejects invalid cuisine references on existing details', function () {
    $detail = classificationRestaurant()->restaurantDetail()->create();
    expect(fn () => $detail->cuisines()->attach(999999, ['created_at' => now()]))->toThrow(QueryException::class);
});

it('rejects duplicate cuisine assignments at the database boundary', function () {
    $detail = classificationRestaurant()->restaurantDetail()->create();
    $id = Cuisine::firstOrFail()->id;
    $detail->cuisines()->attach($id, ['created_at' => now()]);
    expect(fn () => $detail->cuisines()->attach($id, ['created_at' => now()]))->toThrow(QueryException::class);
});

it('restricts deletion of referenced taxonomies', function (string $taxonomy) {
    $category = RestaurantCategory::firstOrFail();
    $cuisine = Cuisine::firstOrFail();
    $detail = classificationRestaurant()->restaurantDetail()->create(['restaurant_category_id' => $category->id]);
    $detail->cuisines()->attach($cuisine->id, ['created_at' => now()]);
    expect(fn () => ($taxonomy === 'category' ? $category : $cuisine)->delete())->toThrow(QueryException::class);
})->with(['category', 'cuisine']);

it('cascades metadata deletion while preserving controlled taxonomies', function (bool $deletePlace) {
    $place = classificationRestaurant();
    $detail = $place->restaurantDetail()->create();
    $detail->cuisines()->attach(Cuisine::firstOrFail()->id, ['created_at' => now()]);
    ($deletePlace ? $place : $detail)->delete();
    expect(RestaurantDetail::count())->toBe(0)
        ->and(DB::table('restaurant_cuisine')->count())->toBe(0)
        ->and(Cuisine::count())->toBe(24);
})->with([true, false]);

it('protects restaurant metadata from other place types in model mutations', function () {
    $place = classificationRestaurant();
    // Simulate the future type without altering PostgreSQL's restaurant-only constraint.
    $place->place_type = 'mosque';
    expect(fn () => $place->restaurantDetail()->make()->setRelation('place', $place)->save())
        ->toThrow(LogicException::class);
});

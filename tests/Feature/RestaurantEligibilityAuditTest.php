<?php

use App\Models\Place;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Tests\Support\EligibleRestaurant;

it('audits eligibility without changing published records or evidence history', function () {
    $place = Place::create(['name' => 'Synthetic audit kitchen', 'slug' => 'synthetic-audit-kitchen', 'city' => 'City of Iligan']);
    EligibleRestaurant::prepare($place);
    $place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    Artisan::call('restaurants:audit-public-eligibility');
    $result = json_decode(Artisan::output(), true, flags: JSON_THROW_ON_ERROR);
    expect($result)->toMatchArray(['read_only' => true, 'schema_ready' => true, 'eligibility_evaluated' => true, 'published_restaurants' => 1, 'eligible_restaurants' => 1, 'published_ineligible' => 0]);
    DB::table('restaurant_halal_decisions')->update(['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]);
    Artisan::call('restaurants:audit-public-eligibility');
    $result = json_decode(Artisan::output(), true, flags: JSON_THROW_ON_ERROR);
    expect($result)->toMatchArray(['published_restaurants' => 1, 'eligible_restaurants' => 0, 'published_ineligible' => 1])
        ->and($place->fresh()->publication_status)->toBe('published')
        ->and(DB::table('restaurant_halal_evidence')->count())->toBe(1)
        ->and(DB::table('restaurant_halal_decisions')->count())->toBe(1);
});

it('refuses schema rollback when restaurant trust metadata exists even without verification history', function () {
    $place = Place::create(['name' => 'Synthetic rollback kitchen', 'slug' => 'synthetic-rollback-kitchen', 'city' => 'City of Iligan']);
    $place->forceFill(['locality_code' => '1030900000'])->save();
    expect(DB::table('place_geographic_verifications')->count())->toBe(0)
        ->and(DB::table('place_lifecycle_audits')->count())->toBe(0);
    $migration = require database_path('migrations/2026_12_05_000002_add_publication_eligibility_and_audits.php');
    expect(fn () => $migration->down())->toThrow(RuntimeException::class)
        ->and($place->fresh()->locality_code)->toBe('1030900000');
});

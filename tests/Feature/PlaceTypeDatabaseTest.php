<?php

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

it('has a place_type column on the places table', function () {
    expect(Schema::hasColumn('places', 'place_type'))
        ->toBeTrue();
});

it('defaults new places to restaurant', function () {
    DB::table('places')->insert([
        'name' => 'PL-01 Test Restaurant',
        'slug' => 'pl-01-test-restaurant',
        'city' => 'Iligan City',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $placeType = DB::table('places')
        ->where('slug', 'pl-01-test-restaurant')
        ->value('place_type');

    expect($placeType)->toBe('restaurant');
});

it('rejects an unsupported place type in PostgreSQL', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped('PostgreSQL constraint test.');
    }

    expect(fn () => DB::table('places')->insert([
        'name' => 'Unsupported Place',
        'slug' => 'pl-01-unsupported-place',
        'city' => 'Iligan City',
        'place_type' => 'mosque',
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);
});

it('rejects a null place type in PostgreSQL', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped('PostgreSQL constraint test.');
    }

    expect(fn () => DB::table('places')->insert([
        'name' => 'Null Type Place',
        'slug' => 'pl-01-null-type-place',
        'city' => 'Iligan City',
        'place_type' => null,
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);
});

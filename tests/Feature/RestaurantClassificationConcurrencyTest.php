<?php

use App\Models\Place;
use App\Services\RestaurantClassification;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

it('holds parent and taxonomy locks through classification persistence across independent PostgreSQL sessions', function () {
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Requires independent PostgreSQL sessions.');
    }

    $original = DB::getDefaultConnection();
    foreach (['classification_a', 'classification_b'] as $name) {
        config()->set('database.connections.'.$name, config('database.connections.pgsql'));
    }
    $a = DB::connection('classification_a');
    $b = DB::connection('classification_b');
    $token = bin2hex(random_bytes(8));

    try {
        foreach ([$a, $b] as $connection) {
            $identity = $connection->selectOne('SELECT current_database() AS database, current_user AS username');
            expect($identity->database)->toBe('halalspot_testing_clean')
                ->and($identity->username)->toBe('halalspot_testing_user');
        }
        $placeId = $a->table('places')->insertGetId(['name' => 'Concurrent restaurant', 'slug' => 'cls-'.$token, 'city' => 'Iligan City']);
        $categoryId = $a->table('restaurant_categories')->insertGetId(['name' => 'Category '.$token, 'slug' => 'cls-'.$token]);
        $cuisineId = $a->table('cuisines')->insertGetId(['name' => 'Cuisine '.$token, 'slug' => 'cls-'.$token]);
        DB::setDefaultConnection('classification_a');
        $a->beginTransaction();
        $place = Place::query()->whereKey($placeId)->lockForUpdate()->firstOrFail();
        app(RestaurantClassification::class)->apply($place, ['restaurant_category_id' => $categoryId, 'cuisine_ids' => [$cuisineId]]);

        $b->statement("SET lock_timeout = '300ms'");
        foreach ([['places', $placeId], ['cuisines', $cuisineId], ['restaurant_categories', $categoryId]] as [$table, $id]) {
            try {
                $b->table($table)->where('id', $id)->lockForUpdate()->first();
                $this->fail('A competing mutation must wait for the classification transaction.');
            } catch (QueryException $exception) {
                expect($exception->getCode())->toBe('55P03');
            }
        }
        $a->commit();
        expect($b->table('restaurant_cuisine')->where('place_id', $placeId)->value('cuisine_id'))->toBe($cuisineId)
            ->and($b->table('cuisines')->where('id', $cuisineId)->update(['is_active' => false]))->toBe(1);
    } finally {
        DB::setDefaultConnection($original);
        try {
            if ($a->transactionLevel() > 0) {
                $a->rollBack();
            }
            if (isset($placeId)) {
                $a->table('places')->where('id', $placeId)->delete();
            }
            if (isset($cuisineId)) {
                $a->table('cuisines')->where('id', $cuisineId)->delete();
            }
            if (isset($categoryId)) {
                $a->table('restaurant_categories')->where('id', $categoryId)->delete();
            }
        } finally {
            DB::purge('classification_a');
            DB::purge('classification_b');
        }
    }
});

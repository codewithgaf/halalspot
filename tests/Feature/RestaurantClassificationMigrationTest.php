<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

it('preserves existing drafts published restaurants saved places and photos through classification upgrade and rollback', function () {
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Requires an isolated PostgreSQL schema.');
    }

    $originalConnection = DB::getDefaultConnection();
    $connectionName = 'classification_migration';
    $schemaName = 'cls02_'.bin2hex(random_bytes(8));
    config()->set("database.connections.{$connectionName}", config('database.connections.pgsql'));
    $connection = DB::connection($connectionName);
    $schemaCreated = false;

    try {
        $connection->statement('CREATE SCHEMA "'.$schemaName.'"');
        $schemaCreated = true;
        $connection->statement('SET search_path TO "'.$schemaName.'"');
        DB::setDefaultConnection($connectionName);

        foreach (glob(database_path('migrations/*.php')) as $path) {
            if (! str_contains($path, 'create_restaurant_classification_tables')) {
                (require $path)->up();
            }
        }

        $userId = DB::table('users')->insertGetId(['name' => 'Migration user', 'email' => 'migration@example.test', 'password' => 'test-only']);
        $draftId = DB::table('places')->insertGetId(['name' => 'Existing draft', 'slug' => 'existing-draft', 'city' => 'Iligan City']);
        $publishedId = DB::table('places')->insertGetId([
            'name' => 'Existing published', 'slug' => 'existing-published', 'city' => 'Iligan City',
            'address' => 'Sample Street', 'latitude' => 8.228, 'longitude' => 124.245,
            'publication_status' => 'published', 'published_at' => now(),
        ]);
        DB::table('saved_places')->insert(['user_id' => $userId, 'place_id' => $publishedId, 'created_at' => now(), 'updated_at' => now()]);
        DB::table('place_photos')->insert(['place_id' => $draftId, 'path' => 'test-only/photo.jpg', 'position' => 1, 'is_cover' => true]);
        $before = collect(['places', 'saved_places', 'place_photos'])->mapWithKeys(fn ($table) => [$table => DB::table($table)->orderBy('id')->get()->toJson()]);

        $migration = require database_path('migrations/2026_12_04_000001_create_restaurant_classification_tables.php');
        $migration->up();
        expect(DB::table('restaurant_details')->count())->toBe(0);
        $categoryId = DB::table('restaurant_categories')->insertGetId(['name' => 'Migration category', 'slug' => 'migration-category']);
        $cuisineId = DB::table('cuisines')->insertGetId(['name' => 'Migration cuisine', 'slug' => 'migration-cuisine']);
        DB::table('restaurant_details')->insert(['place_id' => $draftId, 'restaurant_category_id' => $categoryId]);
        DB::table('restaurant_cuisine')->insert(['place_id' => $draftId, 'cuisine_id' => $cuisineId, 'created_at' => now()]);
        $indexes = $connection->select("SELECT indexdef FROM pg_indexes WHERE schemaname = ? AND tablename IN ('restaurant_details', 'restaurant_cuisine')", [$schemaName]);
        expect(collect($indexes)->pluck('indexdef')->implode('\n'))
            ->toContain('(cuisine_id, place_id)', '(restaurant_category_id)');

        $migration->down();
        foreach ($before as $table => $rows) {
            expect(DB::table($table)->orderBy('id')->get()->toJson())->toBe($rows);
        }
        foreach (['restaurant_cuisine', 'restaurant_details', 'cuisines', 'restaurant_categories'] as $table) {
            expect(Schema::hasTable($table))->toBeFalse();
        }
        expect(Schema::hasColumn('places', 'place_type'))->toBeTrue();
    } finally {
        DB::setDefaultConnection($originalConnection);
        try {
            if ($schemaCreated) {
                $connection->statement('DROP SCHEMA "'.$schemaName.'" CASCADE');
            }
        } finally {
            DB::purge($connectionName);
        }
    }
});

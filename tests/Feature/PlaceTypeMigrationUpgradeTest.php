<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

it('preserves an existing restaurant during upgrade and rollback', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL.');
    }

    $originalConnection = DB::getDefaultConnection();

    // Use a separate connection so RefreshDatabase's
    // transaction on the normal connection stays untouched.
    $connectionName = 'pl01_migration';
    $schemaName = 'pl01_'.bin2hex(random_bytes(8));

    config()->set(
        "database.connections.{$connectionName}",
        config('database.connections.pgsql')
    );

    $connection = DB::connection($connectionName);
    $schemaCreated = false;

    try {
        // Create an isolated PostgreSQL namespace.
        $connection->statement(
            'CREATE SCHEMA "'.$schemaName.'"'
        );

        $schemaCreated = true;

        $connection->statement(
            'SET search_path TO "'.$schemaName.'"'
        );

        // The migrations use Laravel's default connection.
        // Switch it temporarily to our isolated connection.
        DB::setDefaultConnection($connectionName);

        $originalMigration = require database_path(
            'migrations/2026_11_15_153520_create_places_table.php'
        );

        $placeTypeMigration = require database_path(
            'migrations/2026_11_29_151957_add_place_type_to_places_table.php'
        );

        // Step 1: Create the original table.
        $originalMigration->up();

        expect(Schema::hasColumn('places', 'place_type'))
            ->toBeFalse();

        // Step 2: Insert a restaurant before PL-01.
        $placeId = DB::table('places')->insertGetId([
            'name' => 'Existing Restaurant',
            'slug' => 'pl-01-existing-restaurant',
            'city' => 'Iligan City',
            'publication_status' => 'draft',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Step 3: Apply PL-01.
        $placeTypeMigration->up();

        $upgraded = DB::table('places')
            ->where('id', $placeId)
            ->first();

        expect($upgraded)->not->toBeNull()
            ->and($upgraded->id)->toBe($placeId)
            ->and($upgraded->slug)->toBe('pl-01-existing-restaurant')
            ->and($upgraded->publication_status)->toBe('draft')
            ->and($upgraded->place_type)->toBe('restaurant');

        // Step 4: Roll back PL-01.
        $placeTypeMigration->down();

        expect(Schema::hasColumn('places', 'place_type'))
            ->toBeFalse();

        $restored = DB::table('places')
            ->where('id', $placeId)
            ->first();

        expect($restored)->not->toBeNull()
            ->and($restored->id)->toBe($placeId)
            ->and($restored->slug)->toBe('pl-01-existing-restaurant')
            ->and($restored->publication_status)->toBe('draft');

    } finally {
        // Restore Laravel's normal connection first.
        DB::setDefaultConnection($originalConnection);

        try {
            if ($schemaCreated) {
                // Only remove our randomly named test schema.
                $connection->statement(
                    'DROP SCHEMA "'.$schemaName.'" CASCADE'
                );
            }
        } finally {
            DB::purge($connectionName);
        }
    }
});

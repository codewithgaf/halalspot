<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('places', function (Blueprint $table) {
            $table->string('place_type', 30)
                ->default('restaurant');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("
                ALTER TABLE places
                ADD CONSTRAINT places_type_check
                CHECK (place_type IN ('restaurant'))
            ");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('
                ALTER TABLE places
                DROP CONSTRAINT places_type_check
            ');
        }

        Schema::table('places', function (Blueprint $table) {
            $table->dropColumn('place_type');
        });
    }
};

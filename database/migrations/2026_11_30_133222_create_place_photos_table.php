<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('place_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('place_id')
                ->constrained('places')
                ->cascadeOnDelete();
            $table->string('path');
            $table->unsignedSmallInteger('position');
            $table->boolean('is_cover')->default(false);
            $table->timestampsTz();

            $table->unique(['place_id', 'position']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement(
                'ALTER TABLE place_photos
                 ADD CONSTRAINT place_photos_position_check
                 CHECK (position BETWEEN 1 AND 5)'
            );

            DB::statement(
                'CREATE UNIQUE INDEX place_photos_one_cover_per_place
                 ON place_photos (place_id)
                 WHERE is_cover = TRUE'
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('place_photos');
    }
};

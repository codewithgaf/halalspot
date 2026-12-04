<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['restaurant_categories', 'cuisines'] as $name) {
            Schema::create($name, function (Blueprint $table) {
                $table->id();
                $table->string('name', 100)->unique();
                $table->string('slug', 100)->unique();
                $table->boolean('is_active')->default(true);
                $table->timestampsTz();
            });
        }

        Schema::create('restaurant_details', function (Blueprint $table) {
            $table->foreignId('place_id')->primary()->constrained('places')->cascadeOnDelete();
            $table->foreignId('restaurant_category_id')->nullable()
                ->constrained('restaurant_categories')->restrictOnDelete();
            $table->index('restaurant_category_id');
            $table->timestampsTz();
        });

        Schema::create('restaurant_cuisine', function (Blueprint $table) {
            $table->foreignId('place_id')->constrained('restaurant_details', 'place_id')->cascadeOnDelete();
            $table->foreignId('cuisine_id')->constrained('cuisines')->restrictOnDelete();
            $table->timestampTz('created_at');
            $table->primary(['place_id', 'cuisine_id']);
            $table->index(['cuisine_id', 'place_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restaurant_cuisine');
        Schema::dropIfExists('restaurant_details');
        Schema::dropIfExists('cuisines');
        Schema::dropIfExists('restaurant_categories');
    }
};

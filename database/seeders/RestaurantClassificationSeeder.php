<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RestaurantClassificationSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $this->call([RestaurantCategorySeeder::class, CuisineSeeder::class]);
        });
    }
}

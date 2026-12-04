<?php

namespace Database\Seeders;

use App\Models\RestaurantCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class RestaurantCategorySeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            'Casual dining', 'Fast food', 'Café & coffee shop', 'Bakery & desserts',
            'Buffet', 'Fine dining', 'Food stall & kiosk', 'Carinderia & eatery',
            'Street food', 'Takeout restaurant',
        ] as $name) {
            RestaurantCategory::firstOrCreate(['slug' => Str::slug($name)], ['name' => $name, 'is_active' => true]);
        }
    }
}

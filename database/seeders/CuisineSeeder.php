<?php

namespace Database\Seeders;

use App\Models\Cuisine;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class CuisineSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            'Filipino', 'Maranao', 'Tausug', 'Maguindanaon',
            'Indonesian', 'Malaysian', 'Thai', 'Singaporean', 'Vietnamese',
            'Middle Eastern', 'Turkish', 'Lebanese', 'Arabian',
            'Indian', 'Pakistani', 'Bangladeshi',
            'Chinese', 'Japanese', 'Korean',
            'American', 'Italian', 'Western', 'International', 'Fusion',
        ] as $name) {
            Cuisine::firstOrCreate(['slug' => Str::slug($name)], ['name' => $name, 'is_active' => true]);
        }
    }
}

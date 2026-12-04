<?php

use Database\Seeders\RestaurantClassificationSeeder;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('restaurants:install-classifications {--force : Run reference seeding in production}', function () {
    return $this->call('db:seed', [
        '--class' => RestaurantClassificationSeeder::class,
        '--force' => $this->option('force'),
    ]);
})->purpose('Install controlled restaurant reference data without development users');

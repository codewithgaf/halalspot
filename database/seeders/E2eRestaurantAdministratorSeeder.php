<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use RuntimeException;

class E2eRestaurantAdministratorSeeder extends Seeder
{
    public function run(): void
    {
        $expectedDatabase = base_path('playwright/.cache/database.sqlite');
        $expectedPath = realpath($expectedDatabase);

        if (
            ! app()->environment('testing')
            || DB::getDefaultConnection() !== 'sqlite'
            || $expectedPath === false
            || realpath(DB::connection()->getDatabaseName()) !== $expectedPath
        ) {
            throw new RuntimeException('E2E administrator seeding requires the isolated Playwright database.');
        }

        $this->call([RolePermissionSeeder::class, RestaurantClassificationSeeder::class]);

        $admin = User::factory()->create([
            'name' => 'E2E Restaurant Administrator',
            'email' => 'restaurant-admin@example.test',
            'email_verified_at' => now(),
            'password' => 'playwright-test-only-2026',
        ]);
        $admin->assignRole('administrator');
        // Enroll a real random Fortify secret; the browser must still complete
        // the real challenge to establish the middleware's MFA assurance.
        app(EnableTwoFactorAuthentication::class)($admin);
        $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    }
}

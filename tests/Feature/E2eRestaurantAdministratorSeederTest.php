<?php

use App\Models\User;
use Database\Seeders\E2eRestaurantAdministratorSeeder;
use Illuminate\Support\Facades\DB;

it('refuses privileged browser fixtures outside the exact isolated Playwright database before any writes', function () {
    $usersBefore = User::count();
    $rolesBefore = DB::table('roles')->count();

    expect(fn () => $this->seed(E2eRestaurantAdministratorSeeder::class))
        ->toThrow(RuntimeException::class, 'E2E administrator seeding requires the isolated Playwright database.');

    expect(User::count())->toBe($usersBefore)
        ->and(DB::table('roles')->count())->toBe($rolesBefore);
});

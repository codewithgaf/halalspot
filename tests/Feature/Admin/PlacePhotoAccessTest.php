<?php

use App\Models\Place;
use App\Models\PlacePhoto;
use App\Models\User;
use App\Services\RestaurantPhotoStorage;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function signInPlacePhotoAdministrator(): User
{
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    test()->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    test()->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    test()->assertAuthenticatedAs($admin);

    return $admin;
}

it('allows an authorized administrator to view a private place photo', function () {
    Storage::fake('local');
    signInPlacePhotoAdministrator();

    // Set up an authenticated administrator with
    // privileged MFA and places.update permission.
    // Reuse the repository's existing test helper here.

    $place = Place::query()->create([
        'name' => 'Test Restaurant',
        'slug' => 'test-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = PlacePhoto::query()->create([
        'place_id' => $place->id,
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $response = $this->get(
        route('admin.places.photos.show', [$place, $photo])
    );

    $response->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    $cacheControl = $response->headers->get('Cache-Control', '');

    expect($cacheControl)
        ->toContain('private')
        ->toContain('no-store')
        ->toContain('max-age=0');
});

it('redirects guests attempting to view private place photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Guest Access Test',
        'slug' => 'guest-photo-access-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertRedirect(route('login'));
});

it('forbids ordinary users from viewing private place photos', function () {
    Storage::fake('local');

    $user = User::factory()->create();
    $user->assignRole('user');

    $place = Place::query()->create([
        'name' => 'User Access Test',
        'slug' => 'user-photo-access-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->actingAs($user)
        ->get(route('admin.places.photos.show', [$place, $photo]))
        ->assertForbidden();
});

it('forbids administrators without MFA from viewing private photos', function () {
    Storage::fake('local');

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $place = Place::query()->create([
        'name' => 'MFA Test Restaurant',
        'slug' => 'mfa-photo-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.places.photos.show', [$place, $photo]))
        ->assertForbidden();
});
it('returns 404 when a photo belongs to another place', function () {
    Storage::fake('local');

    signInPlacePhotoAdministrator();

    $firstPlace = Place::query()->create([
        'name' => 'First Restaurant',
        'slug' => 'first-photo-place',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $secondPlace = Place::query()->create([
        'name' => 'Second Restaurant',
        'slug' => 'second-photo-place',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$secondPlace->id}", 'local');

    $photo = $secondPlace->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->get(
        route('admin.places.photos.show', [$firstPlace, $photo])
    )->assertNotFound();
});

it('returns 404 when the private photo file is missing', function () {
    Storage::fake('local');

    signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Missing Photo Restaurant',
        'slug' => 'missing-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $photo = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/missing.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    Storage::disk('local')->assertMissing($photo->path);

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertNotFound();
});

it('denies suspended administrators access to private place photos', function () {
    Storage::fake('local');

    $admin = signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Suspended Admin Test',
        'slug' => 'suspended-admin-photo-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Change the account status after the administrator
    // has successfully completed MFA.
    $admin->forceFill([
        'account_status' => 'suspended',
    ])->save();

    $response = $this->get(
        route('admin.places.photos.show', [$place, $photo])
    );

    $response->assertForbidden();
});

it('forbids administrators without places.update permission', function () {
    Storage::fake('local');

    $admin = signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Permission Test Restaurant',
        'slug' => 'permission-photo-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = UploadedFile::fake()
        ->image('restaurant.jpg')
        ->store("restaurant-photos/{$place->id}", 'local');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Revoke the permission from the administrator role.
    $admin->roles->each(function ($role) {
        $role->revokePermissionTo('places.update');
    });

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertForbidden();
});

it('refuses to serve unrelated private files', function () {
    Storage::fake('local');

    signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Path Security Restaurant',
        'slug' => 'path-security-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Create an unrelated private file.
    Storage::disk('local')->put(
        'private-documents/secret.txt',
        'This file must never be served.'
    );

    // Simulate a corrupted or manipulated database record.
    $photo = $place->photos()->create([
        'path' => 'private-documents/secret.txt',
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertNotFound();
});

it('rejects photo paths containing directory traversal', function () {
    Storage::fake('local');

    signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Traversal Test Restaurant',
        'slug' => 'traversal-photo-test',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $photo = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/../../../private-documents/secret.txt",
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertNotFound();
});

it('retrieves a photo saved by the restaurant photo storage service', function () {
    Storage::fake('local');

    signInPlacePhotoAdministrator();

    $place = Place::query()->create([
        'name' => 'Storage Integration Restaurant',
        'slug' => 'storage-integration-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $upload = UploadedFile::fake()->image('restaurant.png');

    $path = app(RestaurantPhotoStorage::class)
        ->store($upload, $place->id);

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    Storage::disk('local')->assertExists($path);

    $this->get(
        route('admin.places.photos.show', [$place, $photo])
    )->assertOk();
});

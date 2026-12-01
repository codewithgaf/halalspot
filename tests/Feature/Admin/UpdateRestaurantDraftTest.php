<?php

use App\Models\Place;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Spatie\Permission\PermissionRegistrar;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});
function signInRestaurantDraftEditor(): User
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

it('redirects guests attempting to update a restaurant draft', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $this->patch("/admin/restaurants/{$place->id}", [
        'name' => 'Updated Restaurant',
    ])->assertRedirect(route('login'));

    expect($place->fresh()->name)
        ->not->toBe('Updated Restaurant');
});

it('forbids ordinary users from updating restaurant drafts', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->patch("/admin/restaurants/{$place->id}", [
            'name' => 'Updated Restaurant',
        ])
        ->assertForbidden();

    expect($place->fresh()->name)
        ->not->toBe('Updated Restaurant');
});

it('requires MFA assurance for administrator draft updates', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->patch("/admin/restaurants/{$place->id}", [
            'name' => 'Updated Restaurant',
        ])
        ->assertForbidden();

    expect($place->fresh()->name)
        ->not->toBe('Updated Restaurant');
});

it('allows an MFA-authenticated administrator to update a restaurant draft', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    // Complete the real Fortify MFA login flow.
    $this->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $this->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $this->assertAuthenticatedAs($admin);

    // Update the existing draft.
    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Updated Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect();

    $place->refresh();

    expect($place->name)->toBe('Updated Restaurant')
        ->and($place->slug)->toBe('original-restaurant')
        ->and($place->place_type)->toBe(Place::TYPE_RESTAURANT)
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull();
});

it('rejects edits to a published restaurant', function () {
    $place = Place::query()->create([
        'name' => 'Published Restaurant',
        'slug' => 'published-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'address' => 'Sample Street, Iligan City',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    // Authenticate as an administrator using the same
    // real Fortify MFA flow from the successful-edit test.
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    $this->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $this->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Unauthorized Updated Name',
        'city' => 'Iligan City',
    ])->assertStatus(409);

    $place->refresh();

    expect($place->name)->toBe('Published Restaurant')
        ->and($place->publication_status)->toBe('published');
});

it('rejects edits to an archived restaurant', function () {
    $place = Place::query()->create([
        'name' => 'Archived Restaurant',
        'slug' => 'archived-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'publication_status' => 'archived',
    ])->save();

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    $this->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $this->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Unauthorized Archived Update',
        'city' => 'Iligan City',
    ])->assertStatus(409);

    $place->refresh();

    expect($place->name)->toBe('Archived Restaurant')
        ->and($place->publication_status)->toBe('archived');
});

it('preserves protected fields when updating a restaurant draft', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    $this->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $this->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Updated Restaurant',
        'city' => 'Iligan City',
        'slug' => 'malicious-slug',
        'place_type' => 'mosque',
        'publication_status' => 'published',
        'published_at' => now()->toDateTimeString(),
    ])->assertRedirect();

    $place->refresh();

    expect($place->name)->toBe('Updated Restaurant')
        ->and($place->slug)->toBe('original-restaurant')
        ->and($place->place_type)->toBe(Place::TYPE_RESTAURANT)
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull();
});

it('rejects a blank restaurant name during draft editing', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Use the real MFA-authenticated administrator
    // helper from your existing tests.
    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => '   ',
        'city' => 'Iligan City',
    ])->assertSessionHasErrors(['name']);

    expect($place->fresh()->name)->toBe('Original Restaurant');
});

it('rejects a missing city during draft editing', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Updated Restaurant',
        'city' => '',
    ])->assertSessionHasErrors(['city']);

    expect($place->fresh()->city)->toBe('Iligan City');
    expect($place->fresh()->name)->toBe('Original Restaurant');
});

it('forbids an administrator without places.update permission', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = signInRestaurantDraftEditor();

    // Revoke the permission from the administrator role.
    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.update');

    app(PermissionRegistrar::class)
        ->forgetCachedPermissions();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Unauthorized Update',
        'city' => 'Iligan City',
    ])->assertForbidden();

    expect($place->fresh()->name)->toBe('Original Restaurant');
});

it('allows an administrator to update restaurant draft location details', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Original Restaurant',
        'city' => 'Iligan City',
        'description' => 'Updated restaurant description.',
        'address' => 'New Sample Street, Iligan City',
        'province' => 'Lanao del Norte',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ])->assertRedirect();

    $place->refresh();

    expect($place->description)
        ->toBe('Updated restaurant description.')
        ->and($place->address)
        ->toBe('New Sample Street, Iligan City')
        ->and($place->province)
        ->toBe('Lanao del Norte')
        ->and((float) $place->latitude)
        ->toBe(8.228)
        ->and((float) $place->longitude)
        ->toBe(124.245)
        ->and($place->publication_status)
        ->toBe('draft');
});

it('preserves existing location when optional fields are omitted', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
        'address' => 'Original Street',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Renamed Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect();

    $place->refresh();

    expect($place->name)->toBe('Renamed Restaurant')
        ->and($place->address)->toBe('Original Street')
        ->and((float) $place->latitude)->toBe(8.228)
        ->and((float) $place->longitude)->toBe(124.245);
});

it('allows an administrator to clear both map coordinates', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Original Restaurant',
        'city' => 'Iligan City',
        'latitude' => null,
        'longitude' => null,
    ])->assertRedirect();

    $place->refresh();

    expect($place->latitude)->toBeNull()
        ->and($place->longitude)->toBeNull()
        ->and($place->publication_status)->toBe('draft');
});

it('rejects an update containing only one coordinate', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Unauthorized Location Change',
        'city' => 'Iligan City',
        'latitude' => 9.0000000,
    ])->assertSessionHasErrors(['longitude']);

    $place->refresh();

    expect($place->name)->toBe('Original Restaurant')
        ->and((float) $place->latitude)->toBe(8.228)
        ->and((float) $place->longitude)->toBe(124.245);
});

it('rejects restaurant coordinates outside valid geographic ranges', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Invalid Coordinate Restaurant',
        'city' => 'Iligan City',
        'latitude' => 91,
        'longitude' => 181,
    ])->assertSessionHasErrors(['latitude', 'longitude']);

    $place->refresh();

    expect($place->name)->toBe('Original Restaurant')
        ->and($place->latitude)->toBeNull()
        ->and($place->longitude)->toBeNull();
});

it('allows an administrator to clear an address without removing coordinates', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
        'address' => 'Original Street',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Original Restaurant',
        'city' => 'Iligan City',
        'address' => '',
    ])->assertRedirect(route('admin.restaurants.index'));

    $place->refresh();

    expect($place->address)->toBeNull()
        ->and((float) $place->latitude)->toBe(8.228)
        ->and((float) $place->longitude)->toBe(124.245)
        ->and($place->publication_status)->toBe('draft');
});

it('shows the edit page for an authorized restaurant draft', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->get("/admin/restaurants/{$place->id}/edit")
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/edit')
                ->where('restaurant.id', $place->id)
                ->where('restaurant.name', 'Sample Restaurant')
                ->where('restaurant.city', 'Iligan City')
                ->etc()
        );
});

it('redirects guests viewing the restaurant edit page', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $this->get(route('admin.restaurants.edit', $place))
        ->assertRedirect(route('login'));
});

it('forbids ordinary users from viewing the edit page', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->get(route('admin.restaurants.edit', $place))
        ->assertForbidden();
});

it('requires MFA assurance to view the restaurant edit page', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->get(route('admin.restaurants.edit', $place))
        ->assertForbidden();
});

it('forbids viewing the edit page without update permission', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $admin = signInRestaurantDraftEditor();

    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.update');

    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->get(route('admin.restaurants.edit', $place))
        ->assertForbidden();
});

it('rejects viewing the edit page for a published restaurant', function () {
    $place = Place::query()->create([
        'name' => 'Published Restaurant',
        'slug' => 'published-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'address' => 'Sample Street, Iligan City',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    signInRestaurantDraftEditor();

    $this->get(route('admin.restaurants.edit', $place))
        ->assertStatus(409);
});

it('rejects viewing the edit page for an archived restaurant', function () {
    $place = Place::query()->create([
        'name' => 'Archived Restaurant',
        'slug' => 'archived-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'publication_status' => 'archived',
    ])->save();

    signInRestaurantDraftEditor();

    $this->get(route('admin.restaurants.edit', $place))
        ->assertStatus(409);
});

it('loads existing restaurant details into the edit page', function () {
    $place = Place::query()->create([
        'name' => 'Al Barakah Restaurant',
        'slug' => 'al-barakah-restaurant',
        'city' => 'Iligan City',
        'province' => 'Lanao del Norte',
        'description' => 'Family-friendly restaurant.',
        'address' => '123 Sample Street',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->get(route('admin.restaurants.edit', $place))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/restaurants/edit')
            ->where('restaurant.id', $place->id)
            ->where('restaurant.name', 'Al Barakah Restaurant')
            ->where('restaurant.city', 'Iligan City')
            ->where('restaurant.province', 'Lanao del Norte')
            ->where('restaurant.description', 'Family-friendly restaurant.')
            ->where('restaurant.address', '123 Sample Street')
            ->etc()
        );
});

it('preserves the existing city when an edit omits city', function () {
    $place = Place::query()->create([
        'name' => 'Original Restaurant',
        'slug' => 'original-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    $this->patch(route('admin.restaurants.update', $place), [
        'name' => 'Renamed Restaurant',
        'description' => 'Updated description.',
    ])->assertRedirect(route('admin.restaurants.index'));

    $place->refresh();

    expect($place->name)->toBe('Renamed Restaurant')
        ->and($place->description)->toBe('Updated description.')
        ->and($place->city)->toBe('Iligan City');
});

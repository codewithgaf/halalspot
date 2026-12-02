<?php

use App\Models\Place;
use App\Models\PlacePhoto;
use App\Models\User;
use App\Services\RestaurantPhotoStorage;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

it('loads existing restaurant photos in position order without exposing private paths', function () {
    $place = Place::query()->create([
        'name' => 'Photo Gallery Restaurant',
        'slug' => 'photo-gallery-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Insert position 2 first to verify ordering.
    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    $coverPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/cover.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    $this->get(route('admin.restaurants.edit', $place))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/restaurants/edit')
            ->where('restaurant.photos', [
                [
                    'id' => $coverPhoto->id,
                    'url' => route('admin.places.photos.show', [
                        $place,
                        $coverPhoto,
                    ]),
                    'position' => 1,
                    'is_cover' => true,
                ],
                [
                    'id' => $secondPhoto->id,
                    'url' => route('admin.places.photos.show', [
                        $place,
                        $secondPhoto,
                    ]),
                    'position' => 2,
                    'is_cover' => false,
                ],
            ])
            ->etc()
        );
});

it('changes an existing restaurant cover photo', function () {
    $place = Place::query()->create([
        'name' => 'Cover Photo Restaurant',
        'slug' => 'cover-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $firstPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    signInRestaurantDraftEditor();

    $this->patch(
        "/admin/restaurants/{$place->id}/photos/{$secondPhoto->id}/cover"
    )->assertRedirect(
        route('admin.restaurants.edit', $place)
    );

    // Old cover must be cleared.
    expect($firstPhoto->fresh()->is_cover)->toBeFalse();

    // Selected photo becomes the new cover.
    expect($secondPhoto->fresh()->is_cover)->toBeTrue();

    // Exactly one cover must remain.
    expect(
        $place->photos()->where('is_cover', true)->count()
    )->toBe(1);

    // Display positions must remain unchanged.
    expect($firstPhoto->fresh()->position)->toBe(1)
        ->and($secondPhoto->fresh()->position)->toBe(2);
});

it('rejects changing the cover using another restaurant photo', function () {
    $firstPlace = Place::query()->create([
        'name' => 'First Restaurant',
        'slug' => 'first-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $secondPlace = Place::query()->create([
        'name' => 'Second Restaurant',
        'slug' => 'second-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $firstCover = $firstPlace->photos()->create([
        'path' => "restaurant-photos/{$firstPlace->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondCover = $secondPlace->photos()->create([
        'path' => "restaurant-photos/{$secondPlace->id}/second.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    // Attempt to modify Restaurant A using
    // a photo ID belonging to Restaurant B.
    $this->patch(
        route('admin.restaurants.photos.cover', [
            $firstPlace,
            $secondCover,
        ])
    )->assertNotFound();

    // Neither restaurant's cover should change.
    expect($firstCover->fresh()->is_cover)->toBeTrue()
        ->and($secondCover->fresh()->is_cover)->toBeTrue();

    expect(
        $firstPlace->photos()->where('is_cover', true)->count()
    )->toBe(1);

    expect(
        $secondPlace->photos()->where('is_cover', true)->count()
    )->toBe(1);
});

it('rejects cover changes for published restaurants', function () {
    $place = Place::query()->create([
        'name' => 'Published Cover Restaurant',
        'slug' => 'published-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $firstPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    signInRestaurantDraftEditor();

    // Simulate the restaurant being published
    // after the administrator initially opened it.
    $place->forceFill([
        'address' => 'Sample Street, Iligan City',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    $this->patch(
        route('admin.restaurants.photos.cover', [
            $place,
            $secondPhoto,
        ])
    )->assertStatus(409);

    // The original cover must remain unchanged.
    expect($firstPhoto->fresh()->is_cover)->toBeTrue()
        ->and($secondPhoto->fresh()->is_cover)->toBeFalse();

    expect(
        $place->photos()->where('is_cover', true)->count()
    )->toBe(1);
});

it('rejects cover changes for archived restaurants', function () {
    $place = Place::query()->create([
        'name' => 'Archived Cover Restaurant',
        'slug' => 'archived-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $originalCover = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    signInRestaurantDraftEditor();

    $place->forceFill([
        'publication_status' => 'archived',
    ])->save();

    $this->patch(
        route('admin.restaurants.photos.cover', [
            $place,
            $secondPhoto,
        ])
    )->assertStatus(409);

    expect($originalCover->fresh()->is_cover)->toBeTrue()
        ->and($secondPhoto->fresh()->is_cover)->toBeFalse();

    expect(
        $place->photos()->where('is_cover', true)->count()
    )->toBe(1);
});

it('redirects guests attempting to change a cover photo', function () {
    $place = Place::query()->create([
        'name' => 'Guest Access Restaurant',
        'slug' => 'guest-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $cover = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/cover.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->patch(
        route('admin.restaurants.photos.cover', [
            $place,
            $cover,
        ])
    )->assertRedirect(route('login'));

    expect($cover->fresh()->is_cover)->toBeTrue();
});

it('requires MFA assurance to change a restaurant cover photo', function () {
    $place = Place::query()->create([
        'name' => 'MFA Cover Restaurant',
        'slug' => 'mfa-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $originalCover = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    // Administrator exists, but has not completed MFA.
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->patch(route('admin.restaurants.photos.cover', [
            $place,
            $secondPhoto,
        ]))
        ->assertForbidden();

    expect($originalCover->fresh()->is_cover)->toBeTrue()
        ->and($secondPhoto->fresh()->is_cover)->toBeFalse();
});

it('forbids cover changes without places.update permission', function () {
    $place = Place::query()->create([
        'name' => 'Permission Cover Restaurant',
        'slug' => 'permission-cover-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $originalCover = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/first.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $secondPhoto = $place->photos()->create([
        'path' => "restaurant-photos/{$place->id}/second.jpg",
        'position' => 2,
        'is_cover' => false,
    ]);

    // Administrator has completed MFA.
    $admin = signInRestaurantDraftEditor();

    // Remove the required authorization permission.
    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.update');

    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->patch(route('admin.restaurants.photos.cover', [
        $place,
        $secondPhoto,
    ]))->assertForbidden();

    expect($originalCover->fresh()->is_cover)->toBeTrue()
        ->and($secondPhoto->fresh()->is_cover)->toBeFalse();
});

it('appends photos to a draft without replacing its existing cover', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Additional Photos Restaurant',
        'slug' => 'additional-photos-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Simulate an existing private cover photo.
    $existingPath = "restaurant-photos/{$place->id}/original.jpg";

    Storage::disk('local')->put(
        $existingPath,
        'existing photo'
    );

    $existingCover = $place->photos()->create([
        'path' => $existingPath,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Complete the existing administrator MFA test flow.
    signInRestaurantDraftEditor();

    // Upload two additional photos.
    $this->post(
        "/admin/restaurants/{$place->id}/photos",
        [
            'photos' => [
                UploadedFile::fake()->image('dining.jpg'),
                UploadedFile::fake()->image('interior.png'),
            ],
        ]
    )->assertRedirect(
        route('admin.restaurants.edit', $place)
    );

    // Reload photos in their saved order.
    $photos = $place->photos()
        ->orderBy('position')
        ->get();

    // All three photos must exist.
    expect($photos)->toHaveCount(3);

    // Existing photo stays first; new photos are appended.
    expect($photos->pluck('position')->all())
        ->toBe([1, 2, 3]);

    // Cover selection must not change.
    expect($photos->pluck('is_cover')->all())
        ->toBe([true, false, false]);

    expect($photos->first()->id)
        ->toBe($existingCover->id);

    // Uploaded files remain in private storage.
    foreach ($photos as $photo) {
        Storage::disk('local')->assertExists($photo->path);

        expect($photo->path)->toStartWith(
            "restaurant-photos/{$place->id}/"
        );
    }

    // Photo uploads must not publish the restaurant.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('rejects uploads that exceed the five-photo total limit', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Photo Capacity Restaurant',
        'slug' => 'photo-capacity-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Restaurant already has four photos.
    foreach (range(1, 4) as $position) {
        $path = "restaurant-photos/{$place->id}/existing-{$position}.jpg";

        Storage::disk('local')->put(
            $path,
            "Existing photo {$position}"
        );

        $place->photos()->create([
            'path' => $path,
            'position' => $position,
            'is_cover' => $position === 1,
        ]);
    }

    $originalFiles = Storage::disk('local')->allFiles(
        "restaurant-photos/{$place->id}"
    );

    sort($originalFiles);

    signInRestaurantDraftEditor();

    // Four existing + two new = six, exceeding the limit.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('fifth.jpg'),
                UploadedFile::fake()->image('sixth.jpg'),
            ],
        ]
    )->assertSessionHasErrors('photos');

    // Existing photos must remain unchanged.
    $photos = $place->photos()
        ->orderBy('position')
        ->get();

    expect($photos)->toHaveCount(4);

    expect($photos->pluck('position')->all())
        ->toBe([1, 2, 3, 4]);

    expect($photos->pluck('is_cover')->all())
        ->toBe([true, false, false, false]);

    // Rejected uploads must not leave new files behind.
    $remainingFiles = Storage::disk('local')->allFiles(
        "restaurant-photos/{$place->id}"
    );

    sort($remainingFiles);

    expect($remainingFiles)->toBe($originalFiles);

    // Restaurant must remain a private draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('rejects photo uploads for published restaurants', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Published Photo Restaurant',
        'slug' => 'published-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // PostgreSQL requires complete publication details.
    $place->forceFill([
        'address' => 'Sample Street, Iligan City',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    signInRestaurantDraftEditor();

    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('new-photo.jpg'),
            ],
        ]
    )->assertStatus(409);

    // The restaurant must remain published.
    expect($place->fresh()->publication_status)
        ->toBe('published');

    // No photos should be created.
    expect($place->photos()->count())
        ->toBe(0);

    // Rejected uploads must not store files.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);
});

it('rejects photo uploads for archived restaurants', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Archived Photo Restaurant',
        'slug' => 'archived-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'publication_status' => 'archived',
    ])->save();

    signInRestaurantDraftEditor();

    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('new-photo.jpg'),
            ],
        ]
    )->assertStatus(409);

    // The restaurant must remain archived.
    expect($place->fresh()->publication_status)
        ->toBe('archived');

    // No photo records may be created.
    expect($place->photos()->count())
        ->toBe(0);

    // Rejected uploads must not leave private files.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);
});

it('redirects guests attempting to upload restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Guest Upload Restaurant',
        'slug' => 'guest-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // No administrator login or MFA.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('guest-photo.jpg'),
            ],
        ]
    )->assertRedirect(route('login'));

    // Guests must not create photo metadata.
    expect($place->photos()->count())->toBe(0);

    // Guests must not store uploaded files.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // The restaurant must remain a draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('forbids ordinary users from uploading restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Unauthorized Upload Restaurant',
        'slug' => 'unauthorized-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Create a registered user without administrator privileges.
    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->post(
            route('admin.restaurants.photos.store', $place),
            [
                'photos' => [
                    UploadedFile::fake()->image('unauthorized.jpg'),
                ],
            ]
        )
        ->assertForbidden();

    // No photo metadata should be created.
    expect($place->photos()->count())->toBe(0);

    // No uploaded files should be stored.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // Restaurant status must remain unchanged.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('requires MFA assurance to upload restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'MFA Protected Upload Restaurant',
        'slug' => 'mfa-protected-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Administrator role exists, but MFA assurance is absent.
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->post(
            route('admin.restaurants.photos.store', $place),
            [
                'photos' => [
                    UploadedFile::fake()->image('photo.jpg'),
                ],
            ]
        )
        ->assertForbidden();

    // No photo metadata should be created.
    expect($place->photos()->count())->toBe(0);

    // No private files should be stored.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // Restaurant must remain a draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('forbids restaurant photo uploads without places.update permission', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Permission Protected Restaurant',
        'slug' => 'permission-protected-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Authenticate an administrator with real MFA assurance.
    $admin = signInRestaurantDraftEditor();

    // Remove the permission required to update restaurants.
    $role = $admin->roles()->firstOrFail();

    $role->revokePermissionTo('places.update');

    // Refresh cached role and permission information.
    app(PermissionRegistrar::class)
        ->forgetCachedPermissions();

    // The administrator must now be denied access.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('unauthorized.jpg'),
            ],
        ]
    )->assertForbidden();

    // No photo metadata should be created.
    expect($place->photos()->count())->toBe(0);

    // No new files should be stored.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // The restaurant must remain a draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('rejects non-image uploads to existing restaurant drafts', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Invalid Photo Upload Restaurant',
        'slug' => 'invalid-photo-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    // Attempt to upload a PDF instead of an image.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->create(
                    'document.pdf',
                    100,
                    'application/pdf'
                ),
            ],
        ]
    )->assertSessionHasErrors('photos.0');

    // Invalid uploads must not create photo records.
    expect($place->photos()->count())->toBe(0);

    // Invalid uploads must not create private files.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // Restaurant status must remain unchanged.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('rejects oversized photos uploaded to existing restaurant drafts', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Oversized Upload Restaurant',
        'slug' => 'oversized-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    // Upload a photo larger than the 5120 KiB limit.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()
                    ->image('large-photo.jpg')
                    ->size(5121),
            ],
        ]
    )->assertSessionHasErrors('photos.0');

    // No photo records should be created.
    expect($place->photos()->count())->toBe(0);

    // No private files should be stored.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([]);

    // The restaurant must remain a draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('rolls back additional photos when a later upload fails', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Failed Additional Upload Restaurant',
        'slug' => 'failed-additional-upload-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // An existing cover photo must be preserved.
    $existingPath = "restaurant-photos/{$place->id}/original.jpg";

    Storage::disk('local')->put(
        $existingPath,
        'existing photo'
    );

    $existingCover = $place->photos()->create([
        'path' => $existingPath,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    // Simulate the first upload succeeding
    // and the second upload throwing an exception.
    $storage = Mockery::mock(RestaurantPhotoStorage::class);

    $attempts = 0;

    $storage->shouldReceive('store')
        ->twice()
        ->andReturnUsing(
            function (
                UploadedFile $photo,
                int $placeId
            ) use (&$attempts) {
                $attempts++;

                if ($attempts === 2) {
                    throw new RuntimeException(
                        'Simulated second upload failure.'
                    );
                }

                return $photo->store(
                    "restaurant-photos/{$placeId}",
                    'local'
                );
            }
        );

    app()->instance(
        RestaurantPhotoStorage::class,
        $storage
    );

    // Submit two additional photos.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('first.jpg'),
                UploadedFile::fake()->image('second.jpg'),
            ],
        ]
    )->assertStatus(500);

    // The database transaction must roll back
    // the new photo metadata.
    $photos = $place->photos()
        ->orderBy('position')
        ->get();

    expect($photos)->toHaveCount(1);

    expect($photos->first()->id)
        ->toBe($existingCover->id);

    expect($photos->pluck('position')->all())
        ->toBe([1]);

    expect($photos->pluck('is_cover')->all())
        ->toBe([true]);

    // The existing file must still be present.
    Storage::disk('local')->assertExists($existingPath);

    // The newly stored file must be cleaned up.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([$existingPath]);

    // The failed operation must not publish the restaurant.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('assigns the first uploaded photo as cover when no cover exists', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Restaurant Without Cover',
        'slug' => 'restaurant-without-cover',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDraftEditor();

    // Upload two photos to a restaurant without a cover.
    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('front.jpg'),
                UploadedFile::fake()->image('interior.jpg'),
            ],
        ]
    )->assertRedirect(
        route('admin.restaurants.edit', $place)
    );

    $photos = $place->photos()
        ->orderBy('position')
        ->get();

    expect($photos)->toHaveCount(2);

    // Photos must have consecutive positions.
    expect($photos->pluck('position')->all())
        ->toBe([1, 2]);

    // Only the first photo becomes the cover.
    expect($photos->pluck('is_cover')->all())
        ->toBe([true, false]);

    // Exactly one cover must exist.
    expect(
        $place->photos()->where('is_cover', true)->count()
    )->toBe(1);

    // Both files must be stored privately.
    foreach ($photos as $photo) {
        Storage::disk('local')->assertExists($photo->path);
    }

    // Uploading photos does not publish the restaurant.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('removes additional photo files when metadata creation fails', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Metadata Failure Restaurant',
        'slug' => 'metadata-failure-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // Existing photo must survive the failed upload.
    $existingPath = "restaurant-photos/{$place->id}/original.jpg";

    Storage::disk('local')->put(
        $existingPath,
        'existing photo'
    );

    $existingCover = $place->photos()->create([
        'path' => $existingPath,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    // Simulate a failure when inserting new photo metadata.
    PlacePhoto::creating(function (PlacePhoto $photo) use ($place) {
        if (
            (int) $photo->place_id === (int) $place->id
            && (int) $photo->position === 2
        ) {
            throw new RuntimeException(
                'Simulated photo metadata failure.'
            );
        }
    });

    $this->post(
        route('admin.restaurants.photos.store', $place),
        [
            'photos' => [
                UploadedFile::fake()->image('new-photo.jpg'),
            ],
        ]
    )->assertStatus(500);

    // No additional database records should remain.
    $photos = $place->photos()
        ->orderBy('position')
        ->get();

    expect($photos)->toHaveCount(1);

    expect($photos->first()->id)
        ->toBe($existingCover->id);

    expect($photos->first()->is_cover)
        ->toBeTrue();

    // Existing private file must remain intact.
    Storage::disk('local')->assertExists($existingPath);

    // Failed upload must not leave an orphaned file.
    expect(
        Storage::disk('local')->allFiles(
            "restaurant-photos/{$place->id}"
        )
    )->toBe([$existingPath]);

    // The restaurant must remain a draft.
    expect($place->fresh()->publication_status)
        ->toBe('draft');
});

it('deletes a non-cover draft photo and closes the position gap', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Photo Removal Restaurant',
        'slug' => 'photo-removal-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $paths = [
        "restaurant-photos/{$place->id}/first.jpg",
        "restaurant-photos/{$place->id}/second.jpg",
        "restaurant-photos/{$place->id}/third.jpg",
    ];

    foreach ($paths as $path) {
        Storage::disk('local')->put($path, 'test image');
    }

    $cover = $place->photos()->create([
        'path' => $paths[0],
        'position' => 1,
        'is_cover' => true,
    ]);

    $middle = $place->photos()->create([
        'path' => $paths[1],
        'position' => 2,
        'is_cover' => false,
    ]);

    $last = $place->photos()->create([
        'path' => $paths[2],
        'position' => 3,
        'is_cover' => false,
    ]);

    signInRestaurantDraftEditor();

    $this->delete(
        "/admin/restaurants/{$place->id}/photos/{$middle->id}"
    )->assertRedirect(route('admin.restaurants.edit', $place));

    // Only the selected photo metadata is removed.
    $this->assertDatabaseMissing('place_photos', [
        'id' => $middle->id,
    ]);

    // Existing photos remain.
    $this->assertDatabaseHas('place_photos', [
        'id' => $cover->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->assertDatabaseHas('place_photos', [
        'id' => $last->id,
        'position' => 2,
        'is_cover' => false,
    ]);

    // The deleted file is removed from private storage.
    Storage::disk('local')->assertMissing($paths[1]);

    // Other files are preserved.
    Storage::disk('local')->assertExists([
        $paths[0],
        $paths[2],
    ]);
});

it('promotes the first remaining photo when deleting the cover', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Cover Removal Restaurant',
        'slug' => 'cover-removal-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $paths = [
        "restaurant-photos/{$place->id}/cover.jpg",
        "restaurant-photos/{$place->id}/second.jpg",
        "restaurant-photos/{$place->id}/third.jpg",
    ];

    foreach ($paths as $path) {
        Storage::disk('local')->put($path, 'test image');
    }

    $cover = $place->photos()->create([
        'path' => $paths[0],
        'position' => 1,
        'is_cover' => true,
    ]);

    $second = $place->photos()->create([
        'path' => $paths[1],
        'position' => 2,
        'is_cover' => false,
    ]);

    $third = $place->photos()->create([
        'path' => $paths[2],
        'position' => 3,
        'is_cover' => false,
    ]);

    signInRestaurantDraftEditor();

    $this->delete(
        "/admin/restaurants/{$place->id}/photos/{$cover->id}"
    )->assertRedirect(route('admin.restaurants.edit', $place));

    // Original cover is removed.
    $this->assertDatabaseMissing('place_photos', [
        'id' => $cover->id,
    ]);

    // Second photo becomes the new cover.
    $this->assertDatabaseHas('place_photos', [
        'id' => $second->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Third photo remains a non-cover.
    $this->assertDatabaseHas('place_photos', [
        'id' => $third->id,
        'position' => 2,
        'is_cover' => false,
    ]);

    // Only one cover remains.
    expect(
        $place->photos()->where('is_cover', true)->count()
    )->toBe(1);

    // Remove only the deleted cover file.
    Storage::disk('local')->assertMissing($paths[0]);

    Storage::disk('local')->assertExists([
        $paths[1],
        $paths[2],
    ]);
});

it('allows deleting the last photo from a restaurant draft', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Last Photo Restaurant',
        'slug' => 'last-photo-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$place->id}/only-photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    $this->delete(
        "/admin/restaurants/{$place->id}/photos/{$photo->id}"
    )->assertRedirect(route('admin.restaurants.edit', $place));

    // The restaurant still exists and remains a draft.
    $this->assertDatabaseHas('places', [
        'id' => $place->id,
        'publication_status' => 'draft',
    ]);

    // The gallery is now completely empty.
    expect($place->photos()->count())->toBe(0);

    // The photo record is removed.
    $this->assertDatabaseMissing('place_photos', [
        'id' => $photo->id,
    ]);

    // The private file is also removed.
    Storage::disk('local')->assertMissing($path);
});

it('rejects deleting a photo belonging to another restaurant', function () {
    Storage::fake('local');

    $first = Place::query()->create([
        'name' => 'First Restaurant',
        'slug' => 'first-restaurant-removal',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $second = Place::query()->create([
        'name' => 'Second Restaurant',
        'slug' => 'second-restaurant-removal',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$second->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $second->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    // Attempt to delete a photo through the wrong restaurant.
    $this->delete(
        "/admin/restaurants/{$first->id}/photos/{$photo->id}"
    )->assertNotFound();

    // The photo must remain associated with its real restaurant.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $second->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The private file must not be deleted.
    Storage::disk('local')->assertExists($path);

    // Both restaurants must remain unchanged.
    expect($first->photos()->count())->toBe(0)
        ->and($second->photos()->count())->toBe(1);
});

it('redirects guests attempting to delete restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Guest Security Restaurant',
        'slug' => 'guest-photo-delete-security',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    // No authentication: the visitor is a guest.
    $this->delete(
        route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ])
    )->assertRedirect(route('login'));

    // The database record must remain unchanged.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The private file must still exist.
    Storage::disk('local')->assertExists($path);
});

it('forbids ordinary users from deleting restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Role Security Restaurant',
        'slug' => 'role-photo-delete-security',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->delete(route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ]))
        ->assertForbidden();

    // Unauthorized requests must not change the database.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The original file must remain untouched.
    Storage::disk('local')->assertExists($path);
});

it('requires MFA assurance to delete restaurant photos', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'MFA Security Restaurant',
        'slug' => 'mfa-photo-delete-security',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Administrator role, but no privileged MFA assurance.
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->delete(route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ]))
        ->assertForbidden();

    // The photo metadata must remain unchanged.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The private photo file must remain intact.
    Storage::disk('local')->assertExists($path);
});

it('forbids deleting restaurant photos without places.update permission', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Permission Security Restaurant',
        'slug' => 'permission-photo-delete-security',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    // Complete the real administrator MFA login.
    $admin = signInRestaurantDraftEditor();

    // Revoke the permission from the administrator role.
    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.update');

    // Clear cached permissions to reflect the change.
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->delete(
        route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ])
    )->assertForbidden();

    // Unauthorized deletion must not affect metadata.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The private file must remain untouched.
    Storage::disk('local')->assertExists($path);
});

it('rejects deleting photos from published restaurants', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Published Photo Restaurant',
        'slug' => 'published-photo-removal',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    // PostgreSQL requires complete location details
    // before a restaurant can be published.
    $place->forceFill([
        'address' => 'Sample Street, Iligan City',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    $this->delete(
        route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ])
    )->assertStatus(409);

    // The published restaurant must remain unchanged.
    $this->assertDatabaseHas('places', [
        'id' => $place->id,
        'publication_status' => 'published',
    ]);

    // The photo must remain the cover.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // No private file should be deleted.
    Storage::disk('local')->assertExists($path);
});

it('rejects deleting photos from archived restaurants', function () {
    Storage::fake('local');

    $place = Place::query()->create([
        'name' => 'Archived Photo Restaurant',
        'slug' => 'archived-photo-removal',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $place->forceFill([
        'publication_status' => 'archived',
    ])->save();

    $path = "restaurant-photos/{$place->id}/photo.jpg";

    Storage::disk('local')->put($path, 'test image');

    $photo = $place->photos()->create([
        'path' => $path,
        'position' => 1,
        'is_cover' => true,
    ]);

    signInRestaurantDraftEditor();

    $this->delete(
        route('admin.restaurants.photos.destroy', [
            'place' => $place,
            'photo' => $photo,
        ])
    )->assertStatus(409);

    // The restaurant remains archived.
    $this->assertDatabaseHas('places', [
        'id' => $place->id,
        'publication_status' => 'archived',
    ]);

    // Its original photo remains unchanged.
    $this->assertDatabaseHas('place_photos', [
        'id' => $photo->id,
        'place_id' => $place->id,
        'position' => 1,
        'is_cover' => true,
    ]);

    // The private file must not be deleted.
    Storage::disk('local')->assertExists($path);
});

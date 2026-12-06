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

beforeEach(function (): void {
    $this->seed(RolePermissionSeeder::class);
});

function signInRestaurantDirectoryAdministrator(): User
{
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    app(EnableTwoFactorAuthentication::class)(
        $admin
    );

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

it('forbids ordinary users from viewing the restaurant directory', function () {
    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->get('/admin/restaurants')
        ->assertForbidden();
});

it('redirects guests attempting to view the restaurant directory', function () {
    $this->get('/admin/restaurants')
        ->assertRedirect(route('login'));
});

it('requires MFA assurance before an administrator can view the restaurant directory', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->get('/admin/restaurants')
        ->assertForbidden();
});

it('forbids an MFA-authenticated administrator without places.update permission', function () {
    $admin = signInRestaurantDirectoryAdministrator();

    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.update');

    app(PermissionRegistrar::class)
        ->forgetCachedPermissions();

    $this->get('/admin/restaurants')
        ->assertForbidden();
});

it('allows an MFA-authenticated administrator with places.update permission', function () {
    $admin = signInRestaurantDirectoryAdministrator();

    expect($admin->can('places.update'))->toBeTrue();

    $this->get(route('admin.restaurants.index'))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants')
                ->etc()
        );
});

it('returns restaurant directory data through Inertia', function () {
    $place = Place::query()->create([
        'name' => 'Sample Restaurant',
        'slug' => 'sample-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index'))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 1)
                ->where('restaurants.data.0.id', $place->id)
                ->where('restaurants.data.0.name', 'Sample Restaurant')
                ->where('restaurants.data.0.city', 'Iligan City')
                ->where('restaurants.data.0.publication_status', 'draft')
                ->missing('restaurants.data.0.description')
                ->missing('restaurants.data.0.address')
                ->missing('restaurants.data.0.latitude')
                ->missing('restaurants.data.0.longitude')
                ->etc()
        );
});

it('lists restaurants newest first', function () {
    $older = Place::query()->create([
        'name' => 'Older Restaurant',
        'slug' => 'older-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $newer = Place::query()->create([
        'name' => 'Newer Restaurant',
        'slug' => 'newer-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index'))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 2)
                ->where('restaurants.data.0.id', $newer->id)
                ->where('restaurants.data.1.id', $older->id)
                ->etc()
        );
});

it('searches restaurant names and cities', function () {
    Place::query()->create([
        'name' => 'Saffron Kitchen',
        'slug' => 'saffron-kitchen',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    Place::query()->create([
        'name' => 'Garden Restaurant',
        'slug' => 'garden-restaurant',
        'city' => 'Cagayan de Oro',
        'country_code' => 'PH',
    ]);

    Place::query()->create([
        'name' => 'Coastal Café',
        'slug' => 'coastal-cafe',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index', [
        'search' => 'saffron',
    ]))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 1)
                ->where('restaurants.data.0.name', 'Saffron Kitchen')
                ->etc()
        );

    $this->get(route('admin.restaurants.index', [
        'search' => 'Iligan',
    ]))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 2)
                ->etc()
        );
});

it('treats SQL wildcard characters as literal search text', function () {
    Place::query()->create([
        'name' => '100% Halal Kitchen',
        'slug' => 'hundred-percent-kitchen',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    Place::query()->create([
        'name' => 'Garden Restaurant',
        'slug' => 'garden-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index', [
        'search' => '%',
    ]))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 1)
                ->where('restaurants.data.0.name', '100% Halal Kitchen')
                ->etc()
        );
});

it('filters restaurant records by publication status', function () {
    Place::query()->create([
        'name' => 'Draft Restaurant',
        'slug' => 'draft-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $published = Place::query()->create([
        'name' => 'Published Restaurant',
        'slug' => 'published-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $published->forceFill([
        'address' => 'Sample Street',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    $archived = Place::query()->create([
        'name' => 'Archived Restaurant',
        'slug' => 'archived-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $archived->forceFill([
        'publication_status' => 'archived',
    ])->save();

    signInRestaurantDirectoryAdministrator();

    foreach (['draft', 'published', 'archived'] as $status) {
        $this->get(route('admin.restaurants.index', [
            'status' => $status,
        ]))
            ->assertOk()
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('admin/restaurants/index')
                    ->has('restaurants.data', 1)
                    ->where('restaurants.data.0.publication_status', $status)
                    ->etc()
            );
    }
});

it('rejects invalid restaurant publication status filters', function () {
    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index', [
        'status' => 'unknown',
    ]))
        ->assertSessionHasErrors(['status']);
});

it('paginates restaurant records and preserves active filters', function () {
    for ($index = 1; $index <= 18; $index++) {
        Place::query()->create([
            'name' => "Iligan Restaurant {$index}",
            'slug' => "iligan-restaurant-{$index}",
            'city' => 'Iligan City',
            'country_code' => 'PH',
        ]);
    }

    Place::query()->create([
        'name' => 'Other City Restaurant',
        'slug' => 'other-city-restaurant',
        'city' => 'Cagayan de Oro',
        'country_code' => 'PH',
    ]);

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index', [
        'search' => 'Iligan Restaurant',
        'status' => 'draft',
        'page' => 2,
    ]))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 3)
                ->where('restaurants.current_page', 2)
                ->where('restaurants.per_page', 15)
                ->where('restaurants.total', 18)
                ->where('filters.search', 'Iligan Restaurant')
                ->where('filters.status', 'draft')
                ->where('restaurants.prev_page_url', function ($url): bool {
                    if (! is_string($url)) {
                        return false;
                    }

                    $query = parse_url($url, PHP_URL_QUERY);

                    if (! is_string($query)) {
                        return false;
                    }

                    parse_str($query, $parameters);

                    return ($parameters['search'] ?? null) === 'Iligan Restaurant'
                        && ($parameters['status'] ?? null) === 'draft'
                        && ($parameters['page'] ?? null) == 1;
                })
                ->etc()
        );
});

it('shows global restaurant statistics independently of directory filters', function () {
    Place::query()->create([
        'name' => 'Draft Restaurant',
        'slug' => 'draft-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $published = Place::query()->create([
        'name' => 'Published Restaurant',
        'slug' => 'published-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $published->forceFill([
        'address' => 'Sample Street',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'publication_status' => 'published',
        'published_at' => now(),
    ])->save();

    $archived = Place::query()->create([
        'name' => 'Archived Restaurant',
        'slug' => 'archived-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $archived->forceFill([
        'publication_status' => 'archived',
    ])->save();

    signInRestaurantDirectoryAdministrator();

    $this->get(route('admin.restaurants.index', [
        'search' => 'Draft Restaurant',
        'status' => 'draft',
    ]))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/index')
                ->has('restaurants.data', 1)
                ->where('stats.totalRestaurants', 3)
                ->where('stats.draftRestaurants', 1)
                ->where('stats.publishedRestaurants', 1)
                ->where('stats.archivedRestaurants', 1)
                ->etc()
        );
});

it('includes the cover photo URL without exposing private paths', function () {
    Storage::fake('local');

    // Reuse the existing MFA-authenticated administrator
    // helper from RestaurantDirectoryTest.php.
    signInRestaurantDirectoryAdministrator();

    $restaurant = Place::query()->create([
        'name' => 'Photo Directory Restaurant',
        'slug' => 'photo-directory-restaurant',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $photo = $restaurant->photos()->create([
        'path' => "restaurant-photos/{$restaurant->id}/sample.jpg",
        'position' => 1,
        'is_cover' => true,
    ]);

    $this->get('/admin/restaurants')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/restaurants/index')
            ->where(
                'restaurants.data.0.cover_photo_url',
                route('admin.places.photos.show', [
                    'place' => $restaurant->id,
                    'photo' => $photo->id,
                ])
            )
            ->missing('restaurants.data.0.path')
        );
});

it('returns null for restaurants without a cover photo', function () {
    signInRestaurantDirectoryAdministrator();

    $restaurant = Place::query()->create([
        'name' => 'Restaurant Without Cover',
        'slug' => 'restaurant-without-cover',
        'city' => 'Iligan City',
        'country_code' => 'PH',
    ]);

    $this->get('/admin/restaurants')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/restaurants/index')
            ->where('restaurants.data.0.id', $restaurant->id)
            ->where('restaurants.data.0.cover_photo_url', null)
        );
});

it('provides only authorized restaurant workspace destinations and keeps editing draft only', function (string $status, array $permissions) {
    $admin = signInRestaurantDirectoryAdministrator();
    $admin->roles()->firstOrFail()->syncPermissions($permissions);
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    $admin->unsetRelation('roles')->unsetRelation('permissions');
    $place = Place::create([
        'name' => 'Navigation fixture', 'slug' => 'navigation-fixture',
        'city' => 'City of Iligan',
    ]);
    $place->forceFill([
        'publication_status' => $status,
        'address' => 'Synthetic navigation fixture address',
        'latitude' => 8.228,
        'longitude' => 124.245,
        'published_at' => $status === 'published' ? now() : null,
    ])->save();
    $links = [
        'details' => $status === 'draft' && in_array('places.update', $permissions, true)
            ? route('admin.restaurants.edit', $place) : null,
        'evidence' => array_intersect(['places.update', 'certifications.verify'], $permissions) !== []
            ? route('admin.restaurants.evidence.index', $place) : null,
        'publication' => in_array('places.publish', $permissions, true)
            ? route('admin.restaurants.publication.show', $place) : null,
    ];
    foreach (['details', 'evidence', 'publication'] as $workspace) {
        $url = match ($workspace) {
            'details' => route('admin.restaurants.edit', $place),
            'evidence' => route('admin.restaurants.evidence.index', $place),
            'publication' => route('admin.restaurants.publication.show', $place),
        };
        $response = $this->get($url);
        if ($links[$workspace] !== null) {
            $response->assertOk()->assertInertia(fn (Assert $page) => $page->where('workspaceLinks', $links));
        } elseif ($workspace === 'details' && in_array('places.update', $permissions, true)) {
            $response->assertStatus(409);
        } else {
            $response->assertForbidden();
        }
    }
    if (in_array('places.update', $permissions, true)) {
        $this->get(route('admin.restaurants.index'))->assertOk()->assertInertia(
            fn (Assert $page) => $page->where('restaurants.data.0.publication_url', $links['publication'])
        );
    }
})->with([
    'draft administrator' => ['draft', ['places.update', 'places.publish']],
    'published administrator' => ['published', ['places.update', 'places.publish']],
    'archived administrator' => ['archived', ['places.update', 'places.publish']],
    'draft editor' => ['draft', ['places.update']],
    'publisher without evidence or edit permission' => ['draft', ['places.publish']],
    'evidence reviewer without edit or publish permission' => ['draft', ['certifications.verify']],
    'no workspace permissions' => ['draft', []],
]);

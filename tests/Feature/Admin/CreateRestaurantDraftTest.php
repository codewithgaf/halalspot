<?php

use App\Models\Place;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function signInRestaurantDraftAdministrator(): User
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

it('redirects guests attempting to create a restaurant draft', function () {
    $this->post('/admin/restaurants', [
        'name' => 'Sample Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect(route('login'));

    $this->assertDatabaseCount('places', 0);
});

it('forbids ordinary users from creating restaurant drafts', function () {
    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->post('/admin/restaurants', [
            'name' => 'Sample Restaurant',
            'city' => 'Iligan City',
        ])
        ->assertForbidden();

    $this->assertDatabaseCount('places', 0);
});

it('requires MFA assurance for administrator draft creation', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    // actingAs() authenticates the user,
    // but does not establish Fortify MFA assurance.
    $this->actingAs($admin)
        ->post('/admin/restaurants', [
            'name' => 'Sample Restaurant',
            'city' => 'Iligan City',
        ])
        ->assertForbidden();

    $this->assertDatabaseCount('places', 0);
});

it('allows an MFA-authenticated administrator to create a restaurant draft', function () {
    signInRestaurantDraftAdministrator();

    // An authorized administrator creates a restaurant draft.
    $this->post('/admin/restaurants', [
        'name' => 'Sample Iligan Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect();

    $place = Place::query()
        ->where('slug', 'sample-iligan-restaurant')
        ->first();

    expect($place)->not->toBeNull()
        ->and($place->place_type)->toBe(Place::TYPE_RESTAURANT)
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull();
});

it('ignores protected fields submitted during restaurant draft creation', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Protected Fields Restaurant',
        'city' => 'Iligan City',
        'place_type' => 'mosque',
        'publication_status' => 'published',
        'published_at' => now()->toDateTimeString(),
    ])->assertRedirect();

    $place = Place::query()
        ->where('slug', 'protected-fields-restaurant')
        ->firstOrFail();

    expect($place->place_type)
        ->toBe(Place::TYPE_RESTAURANT)
        ->and($place->publication_status)
        ->toBe('draft')
        ->and($place->published_at)
        ->toBeNull();
});

it('rejects a restaurant draft with a blank name', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => '   ',
        'city' => 'Iligan City',
    ])->assertSessionHasErrors(['name']);

    $this->assertDatabaseCount('places', 0);
});

it('rejects a restaurant draft without a city', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Sample Restaurant',
        'city' => '',
    ])->assertSessionHasErrors(['city']);

    $this->assertDatabaseCount('places', 0);
});

it('rejects a restaurant draft when its slug already exists', function () {
    signInRestaurantDraftAdministrator();

    // Create the first restaurant.
    $this->post('/admin/restaurants', [
        'name' => 'Al Barakah Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect();

    // Attempt to create another restaurant with the same slug.
    $this->post('/admin/restaurants', [
        'name' => 'Al Barakah Restaurant',
        'city' => 'Iligan City',
    ])->assertSessionHasErrors(['name']);

    $this->assertDatabaseCount('places', 1);

    $this->assertDatabaseHas('places', [
        'slug' => 'al-barakah-restaurant',
        'place_type' => Place::TYPE_RESTAURANT,
        'publication_status' => 'draft',
    ]);
});

it('does not expose newly created drafts through public restaurant pages', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Private Draft Restaurant',
        'city' => 'Iligan City',
    ])->assertRedirect();

    $place = Place::query()
        ->where('slug', 'private-draft-restaurant')
        ->firstOrFail();

    expect($place->publication_status)->toBe('draft');

    // Test public access as a guest, not the administrator.
    $this->post('/logout');

    $this->get('/')
        ->assertOk()
        ->assertDontSee('Private Draft Restaurant');

    $this->get('/restaurants/private-draft-restaurant')
        ->assertNotFound();
});

it('forbids suspended administrators from creating restaurant drafts', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $admin->forceFill([
        'account_status' => 'suspended',
    ])->save();

    $this->actingAs($admin)
        ->post('/admin/restaurants', [
            'name' => 'Suspended Admin Restaurant',
            'city' => 'Iligan City',
        ])
        ->assertForbidden();

    $this->assertDatabaseCount('places', 0);
});

it('forbids an MFA-authenticated administrator without places.create permission', function () {
    $admin = signInRestaurantDraftAdministrator();

    // Revoke the specific permission from the administrator role.
    $role = $admin->roles()->firstOrFail();

    $role->revokePermissionTo('places.create');

    app(PermissionRegistrar::class)
        ->forgetCachedPermissions();

    $this->post('/admin/restaurants', [
        'name' => 'Unauthorized Restaurant',
        'city' => 'Iligan City',
    ])->assertForbidden();

    $this->assertDatabaseCount('places', 0);
});

it('forbids an MFA-authenticated moderator from creating restaurant drafts', function () {
    $moderator = User::factory()->create();
    $moderator->assignRole('moderator');

    app(EnableTwoFactorAuthentication::class)($moderator);

    $moderator->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    // Complete the real Fortify MFA flow.
    $this->post('/login', [
        'email' => $moderator->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($moderator->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $this->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $this->assertAuthenticatedAs($moderator);

    // MFA does not grant administrator privileges.
    $this->post('/admin/restaurants', [
        'name' => 'Moderator Restaurant',
        'city' => 'Iligan City',
    ])->assertForbidden();

    $this->assertDatabaseCount('places', 0);
});

it('converts a save-time slug conflict into a validation error', function () {
    signInRestaurantDraftAdministrator();

    $slug = 'competing-restaurant';

    // Confirm the slug is available before the request.
    expect(
        Place::query()->where('slug', $slug)->exists()
    )->toBeFalse();

    // Simulate another insert after the controller's
    // availability check but before its INSERT.
    Place::creating(function (Place $place) use ($slug): void {
        if ($place->slug !== $slug) {
            return;
        }

        // Query Builder bypasses Eloquent model events,
        // preventing recursive event execution.
        DB::table('places')->insert([
            'name' => 'Competing Restaurant Record',
            'slug' => $slug,
            'city' => 'Iligan City',
            'country_code' => 'PH',
            'place_type' => Place::TYPE_RESTAURANT,
            'publication_status' => 'draft',
        ]);
    });

    $this->post('/admin/restaurants', [
        'name' => 'Competing Restaurant',
        'city' => 'Iligan City',
    ])->assertSessionHasErrors(['name']);

    // The simulated competing insert occurred inside the savepoint.
    // Rolling back the failed operation also removes that insert.
    $this->assertDatabaseCount('places', 0);
});

it('rejects restaurant names that cannot generate a URL slug', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => '!!!',
        'city' => 'Iligan City',
    ])->assertSessionHasErrors(['name']);

    $this->assertDatabaseCount('places', 0);
});

it('does not disguise unrelated unique violations as duplicate restaurant slugs', function () {
    signInRestaurantDraftAdministrator();

    Place::creating(function (Place $place): void {
        if ($place->slug !== 'unrelated-constraint-test') {
            return;
        }

        $databaseError = new PDOException(
            'duplicate key violates unique constraint "some_other_unique_index"',
            23505
        );

        $databaseError->errorInfo = [
            '23505',
            7,
            'duplicate key violates unique constraint "some_other_unique_index"',
        ];

        throw new UniqueConstraintViolationException(
            'pgsql',
            'insert into places ...',
            [],
            $databaseError
        );
    });

    $this->withoutExceptionHandling();

    $this->expectException(UniqueConstraintViolationException::class);

    $this->post('/admin/restaurants', [
        'name' => 'Unrelated Constraint Test',
        'city' => 'Iligan City',
    ]);
});

it('allows a restaurant draft with valid location details', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Located Restaurant',
        'city' => 'Iligan City',
        'description' => 'A family-owned restaurant.',
        'address' => 'Sample Street, Iligan City',
        'province' => 'Lanao del Norte',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ])->assertRedirect();

    $this->assertDatabaseHas('places', [
        'slug' => 'located-restaurant',
        'address' => 'Sample Street, Iligan City',
        'province' => 'Lanao del Norte',
        'latitude' => 8.2280000,
        'longitude' => 124.2450000,
    ]);
});

it('rejects a restaurant draft with only one coordinate', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Incomplete Location Restaurant',
        'city' => 'Iligan City',
        'latitude' => 8.2280000,
    ])->assertSessionHasErrors(['longitude']);

    $this->assertDatabaseCount('places', 0);
});

it('rejects a restaurant draft with one null coordinate', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Invalid Coordinate Restaurant',
        'city' => 'Iligan City',
        'latitude' => 8.2280000,
        'longitude' => null,
    ])->assertSessionHasErrors(['longitude']);

    $this->assertDatabaseCount('places', 0);
});

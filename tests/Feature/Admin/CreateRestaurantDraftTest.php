<?php

use App\Models\Place;
use App\Models\PlacePhoto;
use App\Models\User;
use App\Services\RestaurantPhotoStorage;
use App\Support\PhilippineLocalityDirectory;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Inertia\Testing\AssertableInertia as Assert;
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
        'city' => 'Iligan City', ])
        ->assertRedirect(route('admin.restaurants.index'));

    $place = Place::query()
        ->where('slug', 'sample-iligan-restaurant')
        ->first();

    expect($place)->not->toBeNull()
        ->and($place->place_type)->toBe(Place::TYPE_RESTAURANT)
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull();
});

it('rejects more than five restaurant photos', function () {
    Storage::fake('local');
    signInRestaurantDraftAdministrator();

    $photos = collect(range(1, 6))
        ->map(fn ($n) => UploadedFile::fake()->image("photo-{$n}.jpg"))
        ->all();

    $this->post('/admin/restaurants', [
        'name' => 'Photo Limit Restaurant',
        'city' => 'Iligan City',
        'photos' => $photos,
        'cover_photo_index' => 0,
    ])->assertSessionHasErrors('photos');

    $this->assertDatabaseCount('places', 0);
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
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

it('redirects guests from the restaurant creation page', function () {
    $this->get(route('admin.restaurants.create'))
        ->assertRedirect(route('login'));
});

it('forbids ordinary users from viewing the restaurant creation page', function () {
    $user = User::factory()->create();
    $user->assignRole('user');

    $this->actingAs($user)
        ->get(route('admin.restaurants.create'))
        ->assertForbidden();
});

it('requires MFA assurance to view the restaurant creation page', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $this->actingAs($admin)
        ->get(route('admin.restaurants.create'))
        ->assertForbidden();
});

it('forbids administrators without restaurant creation permission', function () {
    $admin = signInRestaurantDraftAdministrator();

    $role = $admin->roles()->firstOrFail();
    $role->revokePermissionTo('places.create');

    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $this->get(route('admin.restaurants.create'))
        ->assertForbidden();
});

it('allows authorized administrators to view the restaurant creation page', function () {
    $this->withoutVite();

    $admin = signInRestaurantDraftAdministrator();

    expect($admin->can('create', Place::class))->toBeTrue();

    $this->get(route('admin.restaurants.create'))
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('admin/restaurants/create')
                ->etc()
        );
});

it('resolves the city and province from a valid locality code', function () {
    signInRestaurantDraftAdministrator();

    $locality = collect(
        app(PhilippineLocalityDirectory::class)->all()
    )->first(fn (array $city) => $city['province'] !== null);

    expect($locality)->not->toBeNull();

    $this->post('/admin/restaurants', [
        'name' => 'Locality Test Restaurant',
        'city' => 'Incorrect City',
        'province' => 'Incorrect Province',
        'locality_code' => $locality['code'],
    ])->assertRedirect(route('admin.restaurants.index'));

    $this->assertDatabaseHas('places', [
        'slug' => 'locality-test-restaurant',
        'city' => $locality['name'],
        'province' => $locality['province'],
        'publication_status' => 'draft',
    ]);
});

it('rejects unknown restaurant locality codes', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Invalid Locality Restaurant',
        'city' => 'Somewhere',
        'locality_code' => '9999999999',
    ])->assertSessionHasErrors(['locality_code']);

    $this->assertDatabaseCount('places', 0);
});

it('creates a restaurant using only its locality code', function () {
    signInRestaurantDraftAdministrator();

    $locality = collect(
        app(PhilippineLocalityDirectory::class)->all()
    )->first(
        fn (array $city) => $city['province'] !== null
    );

    expect($locality)->not->toBeNull();

    $this->post('/admin/restaurants', [
        'name' => 'Locality Only Restaurant',
        'locality_code' => $locality['code'],
    ])->assertRedirect(route('admin.restaurants.index'));

    $this->assertDatabaseHas('places', [
        'slug' => 'locality-only-restaurant',
        'city' => $locality['name'],
        'province' => $locality['province'],
        'publication_status' => 'draft',
        'published_at' => null,
    ]);
});

it('provides Philippine province options to the restaurant creation page', function () {
    signInRestaurantDraftAdministrator();

    $this->get('/admin/restaurants/create')
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('admin/restaurants/create')
            ->has('provinces')
            ->where(
                'provinces',
                app(PhilippineLocalityDirectory::class)
                    ->provinces()
            )
        );
});

it('rejects a cover photo index that does not point to an uploaded photo', function () {
    Storage::fake('local');
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Cover Index Restaurant',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('one.jpg'),
            UploadedFile::fake()->image('two.jpg'),
        ],
        'cover_photo_index' => 4,
    ])->assertSessionHasErrors('cover_photo_index');

    $this->assertDatabaseCount('places', 0);
});

it('rejects a restaurant photo larger than 5 MB', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Oversized Photo Restaurant',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('large.jpg')
                ->size(5121),
        ],
        'cover_photo_index' => 0,
    ])->assertSessionHasErrors('photos.0');
});

it('rejects non-image restaurant photo uploads', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Invalid Photo Restaurant',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->create(
                'document.pdf',
                100,
                'application/pdf'
            ),
        ],
        'cover_photo_index' => 0,
    ])->assertSessionHasErrors('photos.0');
});

it('rejects a missing cover photo index', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Missing Cover Restaurant',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('restaurant.jpg'),
        ],
    ])->assertSessionHasErrors('cover_photo_index');
});

it('rejects a sparse restaurant photo array', function () {
    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Sparse Photo Restaurant',
        'city' => 'Iligan City',
        'photos' => [
            0 => UploadedFile::fake()->image('first.jpg'),
            2 => UploadedFile::fake()->image('third.jpg'),
        ],
        'cover_photo_index' => 0,
    ])->assertSessionHasErrors('photos');
});

it('stores restaurant photos privately with one cover', function () {
    Storage::fake('local');

    signInRestaurantDraftAdministrator();

    $this->post('/admin/restaurants', [
        'name' => 'Restaurant With Photos',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('front.jpg'),
            UploadedFile::fake()->image('interior.jpg'),
        ],
        'cover_photo_index' => 1,
    ])->assertRedirect(route('admin.restaurants.index'));

    $place = Place::query()
        ->where('slug', 'restaurant-with-photos')
        ->firstOrFail();

    expect($place->publication_status)->toBe('draft')
        ->and($place->photos()->count())->toBe(2);

    $photos = $place->photos()->get();

    expect($photos->pluck('position')->all())->toBe([1, 2])
        ->and($photos->pluck('is_cover')->all())->toBe([false, true]);

    foreach ($photos as $photo) {
        Storage::disk('local')->assertExists($photo->path);

        expect($photo->path)->toStartWith('restaurant-photos/');
    }
});

it('rolls back the restaurant and removes earlier photos when a later upload fails', function () {
    Storage::fake('local');

    signInRestaurantDraftAdministrator();

    $storage = Mockery::mock(
        RestaurantPhotoStorage::class
    );

    $storage->shouldReceive('store')
        ->twice()
        ->andReturnUsing(
            function (
                UploadedFile $photo,
                int $placeId
            ) {
                static $attempt = 0;

                $attempt++;

                if ($attempt === 2) {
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

    $response = $this->post('/admin/restaurants', [
        'name' => 'Restaurant With Failed Upload',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('first.jpg'),
            UploadedFile::fake()->image('second.jpg'),
        ],
        'cover_photo_index' => 0,
    ]);

    $response->assertStatus(500);

    $this->assertDatabaseMissing('places', [
        'slug' => 'restaurant-with-failed-upload',
    ]);

    $this->assertDatabaseCount('place_photos', 0);

    expect(
        Storage::disk('local')->allFiles('restaurant-photos')
    )->toBe([]);
});

it('removes uploaded files when photo metadata creation fails', function () {
    Storage::fake('local');

    signInRestaurantDraftAdministrator();

    PlacePhoto::creating(function () {
        throw new RuntimeException(
            'Simulated photo metadata failure.'
        );
    });

    $response = $this->post('/admin/restaurants', [
        'name' => 'Restaurant With Metadata Failure',
        'city' => 'Iligan City',
        'photos' => [
            UploadedFile::fake()->image('front.jpg'),
        ],
        'cover_photo_index' => 0,
    ]);

    $response->assertStatus(500);

    $this->assertDatabaseMissing('places', [
        'slug' => 'restaurant-with-metadata-failure',
    ]);

    $this->assertDatabaseCount('place_photos', 0);

    expect(
        Storage::disk('local')->allFiles('restaurant-photos')
    )->toBe([]);
});

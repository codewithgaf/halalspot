<?php

use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Models\RestaurantDetail;
use App\Models\User;
use App\Services\RestaurantPhotoStorage;
use Database\Seeders\RestaurantClassificationSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

beforeEach(function () {
    $this->seed([RolePermissionSeeder::class, RestaurantClassificationSeeder::class]);
    $this->draft = Place::create(['name' => 'Original draft', 'slug' => 'original-draft', 'city' => 'Iligan City', 'address' => 'Sample Street', 'latitude' => 8.228, 'longitude' => 124.245]);
    $this->category = RestaurantCategory::where('slug', 'casual-dining')->firstOrFail();
    $this->cuisines = Cuisine::orderBy('id')->take(6)->get();
});

function authenticateClassificationAdmin(): User
{
    $admin = User::factory()->create();
    $admin->assignRole('administrator');
    app(EnableTwoFactorAuthentication::class)($admin);
    $admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    test()->post('/login', ['email' => $admin->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($admin->fresh()->two_factor_secret);
    test()->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();

    return $admin;
}

function assignExistingClassification(Place $place, RestaurantCategory $category, Cuisine $cuisine): void
{
    $place->restaurantDetail()->create(['restaurant_category_id' => $category->id])->cuisines()->attach($cuisine->id);
}

it('creates classified private drafts without trusting protected fields', function () {
    authenticateClassificationAdmin();
    $this->post('/admin/restaurants', [
        'name' => 'Classified restaurant', 'city' => 'Iligan City',
        'restaurant_category_id' => $this->category->id,
        'cuisine_ids' => $this->cuisines->take(5)->modelKeys(),
        'place_type' => 'mosque', 'publication_status' => 'published', 'published_at' => now(), 'halal_status' => 'certified',
    ])->assertRedirect('/admin/restaurants');
    $place = Place::where('slug', 'classified-restaurant')->firstOrFail();
    expect($place->place_type)->toBe('restaurant')
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull()
        ->and($place->restaurantDetail->category->is($this->category))->toBeTrue()
        ->and($place->restaurantDetail->cuisines()->count())->toBe(5);
    $this->post('/logout');
    $this->get('/restaurants/classified-restaurant')->assertNotFound();
});

it('creates unclassified drafts lazily', function (array $classification) {
    authenticateClassificationAdmin();
    $this->post('/admin/restaurants', ['name' => 'Unclassified', 'city' => 'Iligan City', ...$classification])->assertRedirect();
    expect(RestaurantDetail::count())->toBe(0);
})->with([[[]], [['restaurant_category_id' => null, 'cuisine_ids' => []]]]);

it('accepts string integer identifiers sent by multipart clients', function () {
    authenticateClassificationAdmin();
    $this->post('/admin/restaurants', [
        'name' => 'Multipart classifications', 'city' => 'Iligan City',
        'restaurant_category_id' => (string) $this->category->id,
        'cuisine_ids' => [(string) $this->cuisines[0]->id],
        'cuisine_ids_present' => '1',
    ])->assertRedirect('/admin/restaurants');
    $detail = Place::where('slug', 'multipart-classifications')->firstOrFail()->restaurantDetail;
    expect($detail->category->is($this->category))->toBeTrue()
        ->and($detail->cuisines->modelKeys())->toBe([$this->cuisines[0]->id]);
});

it('replaces classifications and preserves protected lifecycle values on updates', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    $category = RestaurantCategory::where('slug', 'fast-food')->firstOrFail();
    $this->patch('/admin/restaurants/'.$this->draft->id, [
        'name' => 'Updated draft', 'restaurant_category_id' => $category->id,
        'cuisine_ids' => [$this->cuisines[1]->id], 'publication_status' => 'published', 'place_type' => 'mosque', 'published_at' => now(),
    ])->assertRedirect();
    $place = $this->draft->fresh();
    expect($place->restaurantDetail->category->is($category))->toBeTrue()
        ->and($place->restaurantDetail->cuisines->modelKeys())->toBe([$this->cuisines[1]->id])
        ->and($place->publication_status)->toBe('draft')
        ->and($place->published_at)->toBeNull()
        ->and($place->place_type)->toBe('restaurant');
});

it('preserves omitted fields and supports independent explicit clearing', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    $url = '/admin/restaurants/'.$this->draft->id;
    $this->patch($url, ['name' => 'Unrelated edit'])->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->restaurant_category_id)->toBe($this->category->id)
        ->and($this->draft->fresh()->restaurantDetail->cuisines->modelKeys())->toBe([$this->cuisines[0]->id]);
    $this->patch($url, ['name' => 'Clear category', 'restaurant_category_id' => null])->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->category)->toBeNull()
        ->and($this->draft->fresh()->restaurantDetail->cuisines()->count())->toBe(1);
    $this->patch($url, ['name' => 'Clear cuisines', 'cuisine_ids' => []])->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->cuisines()->count())->toBe(0);
});

it('supports an explicit empty cuisine set in Inertia multipart updates', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    // FormData omits empty arrays. The presence marker retains clear versus omit semantics.
    $this->post('/admin/restaurants/'.$this->draft->id, ['_method' => 'PATCH', 'name' => 'Multipart clear', 'cuisine_ids_present' => '1'])
        ->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->cuisines()->count())->toBe(0)
        ->and($this->draft->fresh()->restaurantDetail->restaurant_category_id)->toBe($this->category->id);
});

it('rejects malformed classification payloads on create and update', function (array $payload, string $field, bool $update) {
    authenticateClassificationAdmin();
    $response = $update
        ? $this->patch('/admin/restaurants/'.$this->draft->id, ['name' => 'Rejected update', ...$payload])
        : $this->post('/admin/restaurants', ['name' => 'Rejected create', 'city' => 'Iligan City', ...$payload]);
    $response->assertSessionHasErrors($field);
    expect($this->draft->fresh()->name)->toBe('Original draft');
    $this->assertDatabaseCount('places', 1);
    $this->assertDatabaseCount('restaurant_details', 0);
})->with([
    [['restaurant_category_id' => true], 'restaurant_category_id'],
    [['restaurant_category_id' => 1.0], 'restaurant_category_id'],
    [['cuisine_ids' => [true]], 'cuisine_ids.0'],
    [['cuisine_ids' => [1.0]], 'cuisine_ids.0'],
    [['restaurant_category_id' => 'arbitrary'], 'restaurant_category_id'],
    [['restaurant_category_id' => 999999], 'restaurant_category_id'],
    [['restaurant_category_id' => []], 'restaurant_category_id'],
    [['cuisine_ids' => 'filipino'], 'cuisine_ids'],
    [['cuisine_ids' => null], 'cuisine_ids'],
    [['cuisine_ids' => [999999]], 'cuisine_ids.0'],
    [['cuisine_ids' => ['arbitrary']], 'cuisine_ids.0'],
    [['cuisine_ids' => [1, '1']], 'cuisine_ids.0'],
    [['cuisine_ids' => [1, 2, 3, 4, 5, 6]], 'cuisine_ids'],
    [['cuisine_ids' => ['unexpected' => 1]], 'cuisine_ids'],
])->with([false, true]);

it('rejects newly assigned inactive references', function (string $kind, bool $update) {
    authenticateClassificationAdmin();
    $this->category->update(['is_active' => false]);
    $this->cuisines[0]->update(['is_active' => false]);
    $data = $kind === 'category' ? ['restaurant_category_id' => $this->category->id] : ['cuisine_ids' => [$this->cuisines[0]->id]];
    ($update ? $this->patch('/admin/restaurants/'.$this->draft->id, ['name' => 'Inactive', ...$data])
        : $this->post('/admin/restaurants', ['name' => 'Inactive', 'city' => 'Iligan City', ...$data]))
        ->assertSessionHasErrors($kind === 'category' ? 'restaurant_category_id' : 'cuisine_ids.0');
})->with(['category', 'cuisine'])->with([false, true]);

it('preserves existing inactive selections explicitly or by omission but never borrows another restaurants eligibility', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    $this->category->update(['is_active' => false]);
    $this->cuisines[0]->update(['is_active' => false]);
    $url = '/admin/restaurants/'.$this->draft->id;
    $this->patch($url, ['name' => 'Unrelated edit'])->assertRedirect();
    $this->patch($url, ['name' => 'Retained selections', 'restaurant_category_id' => $this->category->id, 'cuisine_ids' => [$this->cuisines[0]->id]])->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->cuisines()->count())->toBe(1);
    $this->post('/admin/restaurants', ['name' => 'Other restaurant', 'city' => 'Iligan City', 'restaurant_category_id' => $this->category->id, 'cuisine_ids' => [$this->cuisines[0]->id]])->assertSessionHasErrors(['restaurant_category_id', 'cuisine_ids.0']);
    $this->patch($url, ['name' => 'Remove inactive', 'restaurant_category_id' => null, 'cuisine_ids' => []])->assertRedirect();
    $this->patch($url, ['name' => 'Cannot readd inactive', 'cuisine_ids' => [$this->cuisines[0]->id]])->assertSessionHasErrors('cuisine_ids.0');
});

it('rechecks taxonomy eligibility after validation and cleans already uploaded files atomically', function () {
    authenticateClassificationAdmin();
    Storage::fake('local');
    $cuisine = $this->cuisines[0];
    $storage = Mockery::mock(RestaurantPhotoStorage::class);
    $storage->shouldReceive('store')->once()->andReturnUsing(function (UploadedFile $photo, int $id) use ($cuisine) {
        // The upload runs after FormRequest validation, inside the Place transaction.
        $cuisine->update(['is_active' => false]);

        return $photo->store('restaurant-photos/'.$id, 'local');
    });
    app()->instance(RestaurantPhotoStorage::class, $storage);
    $this->post('/admin/restaurants', ['name' => 'Atomic classification', 'city' => 'Iligan City', 'cuisine_ids' => [$cuisine->id], 'photos' => [UploadedFile::fake()->image('front.jpg')], 'cover_photo_index' => 0])
        ->assertSessionHasErrors('cuisine_ids.0');
    $this->assertDatabaseCount('places', 1);
    $this->assertDatabaseCount('place_photos', 0);
    $this->assertDatabaseCount('restaurant_details', 0);
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
});

it('rolls back text and category updates if a cuisine becomes ineligible before persistence', function () {
    authenticateClassificationAdmin();
    $cuisineId = $this->cuisines[0]->id;
    Place::updating(function () use ($cuisineId) {
        DB::table('cuisines')->where('id', $cuisineId)->update(['is_active' => false]);
    });
    $this->patch('/admin/restaurants/'.$this->draft->id, ['name' => 'Must roll back', 'restaurant_category_id' => $this->category->id, 'cuisine_ids' => [$cuisineId]])->assertSessionHasErrors('cuisine_ids.0');
    expect($this->draft->fresh()->name)->toBe('Original draft');
    $this->assertDatabaseCount('restaurant_details', 0);
});

it('rechecks lifecycle after route binding when another administrator publishes the draft', function () {
    authenticateClassificationAdmin();
    $id = $this->draft->id;
    $changed = false;
    Place::retrieved(function (Place $place) use ($id, &$changed) {
        if (! $changed && $place->id === $id) {
            $changed = true;
            DB::table('places')->where('id', $id)->update(['publication_status' => 'published', 'published_at' => now()]);
        }
    });
    $this->patch('/admin/restaurants/'.$id, ['name' => 'Stale form', 'cuisine_ids' => [$this->cuisines[0]->id]])->assertStatus(409);
    expect($this->draft->fresh()->publication_status)->toBe('published');
    $this->assertDatabaseCount('restaurant_details', 0);
});

it('provides minimal active create options and distinguishes inactive selections on edit', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    $this->category->update(['is_active' => false]);
    $this->cuisines[0]->update(['is_active' => false]);
    $this->get('/admin/restaurants/create')->assertInertia(fn (Assert $page) => $page
        ->has('cuisines', 23)->has('restaurantCategories', 9)
        ->has('cuisines.0', fn (Assert $option) => $option->hasAll(['id', 'name', 'slug'])));
    $this->get('/admin/restaurants/'.$this->draft->id.'/edit')->assertInertia(fn (Assert $page) => $page
        ->where('restaurant.restaurant_category_id', $this->category->id)
        ->where('restaurant.cuisine_ids', [$this->cuisines[0]->id])
        ->where('restaurant.classification.category.is_active', false)
        ->where('restaurant.classification.cuisines.0.is_active', false));
});

it('enforces backend authorization with classification payloads', function (string $actor, bool $update) {
    if ($actor === 'mfa-admin') {
        $user = authenticateClassificationAdmin();
        $user->forceFill(['account_status' => 'suspended'])->save();
    } elseif ($actor !== 'guest') {
        $user = User::factory()->create();
        $user->assignRole($actor === 'admin-without-mfa' ? 'administrator' : 'user');
        $this->actingAs($user);
    }
    $data = ['name' => 'Forbidden classification', 'city' => 'Iligan City', 'restaurant_category_id' => $this->category->id, 'cuisine_ids' => [$this->cuisines[0]->id]];
    $response = $update ? $this->patch('/admin/restaurants/'.$this->draft->id, $data) : $this->post('/admin/restaurants', $data);
    if ($actor === 'guest') {
        $response->assertRedirect('/login');
    } else {
        $response->assertForbidden();
    }
    $this->assertDatabaseCount('restaurant_details', 0);
})->with(['guest', 'user', 'admin-without-mfa', 'mfa-admin'])->with([false, true]);

it('preserves another administrators classifications when a stale editor omits them and replaces only explicit sets', function () {
    authenticateClassificationAdmin();
    assignExistingClassification($this->draft, $this->category, $this->cuisines[0]);
    $url = '/admin/restaurants/'.$this->draft->id;
    $original = $this->draft->fresh()->only(['id', 'slug', 'city', 'province', 'latitude', 'longitude', 'place_type', 'publication_status', 'published_at']);
    // A stale editor was opened before a separate administrator's explicit update.
    $this->get($url.'/edit')->assertOk();
    $replacement = RestaurantCategory::where('slug', 'fast-food')->firstOrFail();
    $this->patchJson($url, ['name' => 'Another administrator', 'restaurant_category_id' => $replacement->id, 'cuisine_ids' => [$this->cuisines[1]->id]])->assertRedirect();
    $this->patchJson($url, ['name' => 'Stale text-only edit', 'description' => 'Unsaved description', 'address' => 'Updated address'])->assertRedirect();
    $place = $this->draft->fresh();
    expect($place->only(array_keys($original)))->toBe($original)
        ->and($place->restaurantDetail->restaurant_category_id)->toBe($replacement->id)
        ->and($place->restaurantDetail->cuisines->modelKeys())->toBe([$this->cuisines[1]->id]);
    // A later explicit set replaces the previous set; there is no version check.
    $this->patchJson($url, ['name' => 'Explicit replacement', 'cuisine_ids' => [$this->cuisines[2]->id]])->assertRedirect();
    expect($this->draft->fresh()->restaurantDetail->cuisines->modelKeys())->toBe([$this->cuisines[2]->id]);
});

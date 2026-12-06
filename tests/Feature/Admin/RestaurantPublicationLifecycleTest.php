<?php

use App\Models\Place;
use App\Models\User;
use App\Services\Places\PublishPlace;
use App\Services\Places\RestaurantLifecycle;
use App\Support\PhilippineLocalityDirectory;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->place = Place::create(['name' => 'Lifecycle fixture', 'slug' => 'lifecycle-fixture', 'city' => 'City of Iligan', 'address' => 'Test Street', 'latitude' => 8.228, 'longitude' => 124.245]);
});

it('fails closed without evidence or coordinate verification even with a recognized Philippine locality', function () {
    $this->place->locality_code = '1030900000';
    $this->place->save();
    expect(fn () => app(PublishPlace::class)->publish($this->admin, $this->place))->toThrow(ValidationException::class);
    expect($this->place->fresh()->publication_status)->toBe('draft');
    EligibleRestaurant::prepare($this->place);
    DB::table('place_geographic_verifications')->delete();
    expect(fn () => app(PublishPlace::class)->publish($this->admin, $this->place))->toThrow(ValidationException::class);
});

it('preserves identity evidence photos classifications and saved associations through unpublish edit republish archive and restore', function () {
    EligibleRestaurant::prepare($this->place);
    $user = User::factory()->create();
    $user->savedPlaces()->attach($this->place);
    $this->place->photos()->create(['path' => 'restaurant-photos/'.$this->place->id.'/fixture.jpg', 'position' => 1, 'is_cover' => true]);
    $originalId = $this->place->id;
    $lifecycle = app(RestaurantLifecycle::class);
    $published = $lifecycle->transition($this->admin, $this->place, 'publish', 0, 'Ready for controlled publication.');
    $timestamp = $published->published_at->toISOString();
    expect($published->publication_status)->toBe('published')->and(Place::publiclyEligible()->whereKey($originalId)->exists())->toBeTrue();
    $draft = $lifecycle->transition($this->admin, $published, 'unpublish', 1, 'Update restaurant description.');
    expect(Place::publiclyEligible()->whereKey($originalId)->exists())->toBeFalse()->and($draft->published_at->toISOString())->toBe($timestamp);
    $draft->description = 'An ordinary non-material edit.';
    $draft->save();
    $published = $lifecycle->transition($this->admin, $draft, 'publish', 2, 'Revalidated after private editing.');
    $archived = $lifecycle->transition($this->admin, $published, 'archive', 3, 'Temporarily archived for management.');
    expect(fn () => $lifecycle->transition($this->admin, $archived, 'publish', 4, 'Attempt direct archived publication.'))->toThrow(ValidationException::class);
    $restored = $lifecycle->transition($this->admin, $archived, 'restore', 4, 'Restore to private draft for review.');
    expect($restored->id)->toBe($originalId)->and($restored->slug)->toBe('lifecycle-fixture')
        ->and($restored->publication_status)->toBe('draft')->and($restored->photos()->count())->toBe(1)
        ->and($restored->halalEvidence()->count())->toBe(1)->and($user->savedPlaces()->whereKey($originalId)->exists())->toBeTrue()
        ->and(DB::table('place_lifecycle_audits')->where('place_id', $originalId)->count())->toBe(5);
});

it('rejects stale lifecycle revisions and unaudited transitions roll back', function () {
    EligibleRestaurant::prepare($this->place);
    $lifecycle = app(RestaurantLifecycle::class);
    $published = $lifecycle->transition($this->admin, $this->place, 'publish', 0, 'Ready for controlled publication.');
    expect(fn () => $lifecycle->transition($this->admin, $this->place, 'archive', 0, 'Stale archive must be rejected.'))->toThrow(HttpException::class);
    DB::listen(function ($event) {
        if (str_starts_with(strtolower($event->sql), 'insert into "place_lifecycle_audits"')) {
            throw new RuntimeException('Simulated lifecycle audit failure.');
        }
    });
    expect(fn () => $lifecycle->transition($this->admin, $published, 'unpublish', 1, 'Must roll back when audit fails.'))->toThrow(RuntimeException::class);
    expect($this->place->fresh()->publication_status)->toBe('published')
        ->and(DB::table('place_lifecycle_audits')->count())->toBe(1);
});

it('supports nationwide localities while rejecting international publication', function () {
    $locality = collect(app(PhilippineLocalityDirectory::class)->all())->firstWhere('name', 'City of Cebu');
    $this->place->city = $locality['name'];
    $this->place->locality_code = $locality['code'];
    $this->place->save();
    EligibleRestaurant::prepare($this->place);
    expect(app(PublishPlace::class)->publish($this->admin, $this->place)->publication_status)->toBe('published');
    $this->place->refresh()->forceFill(['country_code' => 'MY', 'publication_status' => 'draft'])->save();
    expect(fn () => app(PublishPlace::class)->publish($this->admin, $this->place))->toThrow(ValidationException::class);
});

it('removes expired evidence from every existing public surface without detaching saved places', function () {
    EligibleRestaurant::prepare($this->place);
    app(PublishPlace::class)->publish($this->admin, $this->place);
    $user = User::factory()->create();
    $user->savedPlaces()->attach($this->place);
    $this->get('/restaurants/'.$this->place->slug)->assertOk();
    DB::table('restaurant_halal_decisions')->update(['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]);
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
    $this->get('/')->assertInertia(fn (Assert $page) => $page->has('places', 0));
    $this->actingAs($user)->get('/saved-places')->assertJsonCount(0, 'data');
    $this->get('/account/saved-places')->assertInertia(fn (Assert $page) => $page->has('savedPlaces', 0));
    $this->get('/dashboard')->assertInertia(fn (Assert $page) => $page->where('savedPlacesCount', 0)->has('recentSavedPlaces', 0));
    $this->post('/saved-places/'.$this->place->id)->assertNotFound();
    expect($user->savedPlaces()->whereKey($this->place->id)->exists())->toBeTrue();
});

it('does not allow synthetic geographic proof outside testing even with configured source keys', function () {
    EligibleRestaurant::prepare($this->place);
    app(PublishPlace::class)->publish($this->admin, $this->place);
    expect(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeTrue();
    app()->instance('env', 'production');
    try {
        expect(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeFalse();
    } finally {
        app()->instance('env', 'testing');
    }
});

it('enforces role permissions and privileged MFA for HTTP lifecycle operations', function () {
    $url = route('admin.restaurants.publication.update', $this->place);
    $this->patch($url, ['action' => 'archive', 'expected_revision' => 0, 'reason' => 'Archive this private restaurant.'])->assertRedirect(route('login'));
    $this->actingAs($this->admin)->patch($url, ['action' => 'archive', 'expected_revision' => 0, 'reason' => 'Archive this private restaurant.'])->assertForbidden();
    expect($this->place->fresh()->publication_status)->toBe('draft');
});

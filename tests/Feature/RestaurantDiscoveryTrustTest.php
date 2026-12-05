<?php

use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Support\PhilippineLocalityDirectory;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\EligibleRestaurant;

function discoveryFixture(string $slug, string $name = 'Alpha Kitchen', ?string $locality = null): Place
{
    $place = Place::create(['name' => $name, 'slug' => $slug, 'city' => 'City of Iligan', 'address' => 'Synthetic address', 'latitude' => 8.228, 'longitude' => 124.245]);
    if ($locality !== null) {
        $place->locality_code = $locality;
        $place->save();
    }
    EligibleRestaurant::prepare($place);
    $place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();

    return $place;
}

it('defaults to Iligan and preserves an explicit nationwide locality preference', function () {
    $iligan = discoveryFixture('iligan-default');
    $davaoCode = collect(app(PhilippineLocalityDirectory::class)->all())->firstWhere('name', 'City of Davao')['code'];
    $davao = discoveryFixture('davao-explicit', 'Davao Fixture', $davaoCode);
    $this->get('/')->assertInertia(fn (Assert $page) => $page->has('places', 1)->where('places.0.id', (string) $iligan->id)->where('discoveryFilters.locality', '1030900000'));
    $this->get('/?locality='.$davaoCode)->assertInertia(fn (Assert $page) => $page->has('places', 1)->where('places.0.id', (string) $davao->id));
    $this->get('/')->assertInertia(fn (Assert $page) => $page->where('discoveryFilters.locality', $davaoCode)->where('places.0.id', (string) $davao->id));
    $this->get('/?locality=all')->assertInertia(fn (Assert $page) => $page->has('places', 2));
});

it('paginates twelve results with stable ties and preserves validated search filters', function () {
    $ids = [];
    for ($i = 0; $i < 13; $i++) {
        $ids[] = (string) discoveryFixture('alpha-'.$i)->id;
    }
    $this->get('/?q=Alpha')->assertInertia(fn (Assert $page) => $page
        ->has('places', 12)->where('pagination.total', 13)->where('pagination.per_page', 12)
        ->where('places.0.id', $ids[0])->where('places.11.id', $ids[11])
        ->where('pagination.next_page_url', fn ($url) => str_contains($url, 'q=Alpha') && str_contains($url, 'page=2')));
    $this->get('/?q=Alpha&page=2')->assertInertia(fn (Assert $page) => $page->has('places', 1)->where('places.0.id', $ids[12])->where('pagination.from', 13));
});

it('searches literal wildcard characters and classification names while combining category and cuisine filters', function () {
    $place = discoveryFixture('literal-wildcards', '100%_Kitchen');
    discoveryFixture('other-kitchen', '100 Percent Kitchen');
    $category = RestaurantCategory::create(['name' => 'Test café', 'slug' => 'test-cafe', 'is_active' => true]);
    $cuisine = Cuisine::create(['name' => 'Test cuisine', 'slug' => 'test-cuisine', 'is_active' => true]);
    $detail = $place->restaurantDetail()->create(['restaurant_category_id' => $category->id]);
    $detail->cuisines()->attach($cuisine->id, ['created_at' => now()]);
    $this->get('/?q='.urlencode('%_'))->assertInertia(fn (Assert $page) => $page->has('places', 1)->where('places.0.id', (string) $place->id));
    $this->get('/?q=cuisine&category='.$category->id.'&cuisine='.$cuisine->id.'&halal=verified_certification')
        ->assertInertia(fn (Assert $page) => $page->has('places', 1)->where('places.0.halalStatus', 'verified_certification'));
    $this->get('/?halal=self_declared')->assertInertia(fn (Assert $page) => $page->has('places', 0));
});

it('rejects unsupported filters invalid localities and unbounded query parameters', function () {
    foreach (['halal=unknown', 'locality=9999999999', 'page=0', 'page=100001', 'q='.str_repeat('a', 101), 'category=9999999'] as $query) {
        $this->getJson('/?'.$query)->assertUnprocessable();
    }
});

it('serves only the eligible restaurant photo and rejects cross-place traversal and expiry', function () {
    Storage::fake('local');
    $place = discoveryFixture('public-photo');
    $path = UploadedFile::fake()->image('photo.jpg')->store('restaurant-photos/'.$place->id, 'local');
    $photo = $place->photos()->create(['path' => $path, 'position' => 1, 'is_cover' => true]);
    $url = route('restaurants.photos.show', [$place, $photo]);
    $this->get($url)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    $other = discoveryFixture('other-public-photo');
    $this->get(route('restaurants.photos.show', [$other, $photo]))->assertNotFound();
    $this->get('/restaurants/'.$place->slug)->assertInertia(fn (Assert $page) => $page
        ->has('place.photos', 1)->where('place.imageUrl', $url)->where('place.halalStatus', 'verified_certification')
        ->has('place.evidenceSummary')->missing('place.evidence')->missing('place.document_path')->missing('place.review_notes'));
    DB::table('place_photos')->where('id', $photo->id)->update(['path' => 'restaurant-photos/'.$place->id.'/../../private/secret.jpg']);
    $this->get($url)->assertNotFound();
    DB::table('place_photos')->where('id', $photo->id)->update(['path' => $path]);
    DB::table('restaurant_halal_decisions')->update(['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]);
    $this->get($url)->assertNotFound();
    $this->get('/restaurants/'.$place->slug)->assertNotFound();
    Storage::disk('local')->assertExists($path);
});

it('keeps unknown published records out of discovery and returns bounded empty results', function () {
    $place = Place::create(['name' => 'Unknown Restaurant', 'slug' => 'unknown-published', 'city' => 'City of Iligan', 'address' => 'Test Street', 'latitude' => 8.228, 'longitude' => 124.245]);
    $place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    $this->get('/?locality=all')->assertInertia(fn (Assert $page) => $page->has('places', 0)->where('pagination.total', 0)->where('pagination.from', null));
    $this->get('/restaurants/unknown-published')->assertNotFound();
});

it('rejects a symlink masquerading as an eligible restaurant photo', function () {
    Storage::fake('local');
    $place = discoveryFixture('symbolic-photo-fixture');
    $disk = Storage::disk('local');
    $disk->put('other-private.txt', 'Private unrelated fixture content');
    $disk->makeDirectory('restaurant-photos/'.$place->id);
    $path = 'restaurant-photos/'.$place->id.'/symbolic.jpg';
    symlink($disk->path('other-private.txt'), $disk->path($path));
    $photo = $place->photos()->create(['path' => $path, 'position' => 1, 'is_cover' => true]);
    $this->get(route('restaurants.photos.show', [$place, $photo]))->assertNotFound()->assertDontSee('Private unrelated fixture content');
});

<?php

use App\Models\Place;
use App\Services\Maps\DirectionsFailure;
use App\Services\Maps\DirectionsProvider;
use App\Services\Maps\DrivingRoute;
use App\Services\Maps\GoogleMapsDirections;
use App\Services\Maps\MapPresentation;
use App\Services\Maps\RouteOrigin;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->place = Place::create(['name' => 'Directions fixture', 'slug' => 'directions-fixture', 'city' => 'City of Iligan', 'address' => 'Synthetic Street', 'latitude' => 8.228, 'longitude' => 124.245]);
    EligibleRestaurant::prepare($this->place);
    $this->place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    $this->url = route('restaurants.directions.store', $this->place);
});

function drivingRouteFixture(): DrivingRoute
{
    return new DrivingRoute([[124.24, 8.22], [124.243, 8.225], [124.245, 8.228]], 1800, 300, 'Fictional starting location', 'Synthetic route fixture, not live provider data.');
}

function enableDirectionsFixture(): void
{
    config()->set(['maps.embedded_routing_enabled' => true, 'maps.routes_approved' => true, 'maps.daily_route_limit' => 100]);
}

it('keeps live directions closed without provider approval and budget', function () {
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldNotReceive('drivingRoute');
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertServiceUnavailable()->assertJsonPath('error', 'unavailable');
});

it('validates origins without storing them in session or accepting arbitrary destinations', function (array $input) {
    $this->post($this->url, $input)->assertUnprocessable()->assertSessionMissing('_old_input')->assertJsonPath('error', 'invalid_origin');
})->with([
    [[]],
    [['origin_latitude' => 91, 'origin_longitude' => 124]],
    [['origin_latitude' => 8.22]],
    [['origin_query' => 'Fictional Park', 'origin_latitude' => 8.22, 'origin_longitude' => 124.24]],
]);

it('returns validated provider road metrics for manual or permissioned origins with private caching', function (array $input) {
    enableDirectionsFixture();
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->withArgs(fn (RouteOrigin $origin, Place $place) => $place->id === $this->place->id && ($origin->query === 'Fictional Park' || $origin->latitude === 8.22))->andReturn(drivingRouteFixture());
    app()->instance(DirectionsProvider::class, $provider);
    $response = $this->postJson($this->url, $input)->assertOk()->assertJsonPath('route.distanceMeters', 1800)->assertJsonPath('route.durationSeconds', 300)->assertJsonCount(3, 'route.coordinates')->assertSessionMissing('_old_input');
    expect($response->headers->get('Cache-Control'))->toContain('no-store');
})->with([
    [['origin_query' => 'Fictional Park']],
    [['origin_latitude' => 8.22, 'origin_longitude' => 124.24]],
]);

it('handles no-route and provider timeout without fabricated success', function (string $reason, int $status) {
    enableDirectionsFixture();
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->andThrow(new DirectionsFailure($reason));
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertStatus($status)->assertJsonPath('error', $reason)->assertJsonMissingPath('route');
})->with([['no_route', 422], ['timeout', 503]]);

it('rejects malformed geometry metrics and a route ending at the wrong destination', function (string $invalid) {
    enableDirectionsFixture();
    $route = match ($invalid) {
        'geometry' => new DrivingRoute([[124.24, 91], [124.245, 8.228]], 1800, 300, 'Fixture', 'Fixture attribution'),
        'metrics' => new DrivingRoute([[124.24, 8.22], [124.245, 8.228]], -1, 300, 'Fixture', 'Fixture attribution'),
        'destination' => new DrivingRoute([[124.24, 8.22], [140, 35]], 1800, 300, 'Fixture', 'Fixture attribution'),
    };
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->andReturn($route);
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertStatus(502)->assertJsonPath('error', 'malformed_response')->assertJsonMissingPath('route');
})->with(['geometry', 'metrics', 'destination']);

it('rechecks destination eligibility after a pending provider call', function () {
    enableDirectionsFixture();
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->andReturnUsing(function () {
        DB::table('restaurant_halal_decisions')->update(['reassess_by' => now('Asia/Manila')->subDay()->toDateString()]);

        return drivingRouteFixture();
    });
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertNotFound()->assertJsonMissingPath('route');
    $this->postJson($this->url, [])->assertNotFound();
});

it('enforces the daily provider request budget before calling the provider again', function () {
    enableDirectionsFixture();
    config()->set('maps.daily_route_limit', 1);
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->andReturn(drivingRouteFixture());
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertOk();
    $this->postJson($this->url, ['origin_query' => 'Another starting address'])->assertServiceUnavailable()->assertJsonPath('error', 'quota_exhausted');
});

it('does not expose provider secrets or origins on unexpected failure', function () {
    enableDirectionsFixture();
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldReceive('drivingRoute')->once()->andThrow(new RuntimeException('private-provider-key=DO-NOT-LEAK&origin=Fictional Park'));
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertServiceUnavailable()->assertDontSee('DO-NOT-LEAK')->assertDontSee('Fictional Park');
});

it('does not enable unapproved tile hosts protocols or credential-bearing URLs', function () {
    config()->set(['maps.tiles_approved' => true, 'maps.tile_attribution' => 'Fixture provider', 'maps.allowed_tile_hosts' => ['approved.example.test']]);
    foreach (['http://approved.example.test/{z}/{x}/{y}.png', 'https://unknown.example.test/{z}/{x}/{y}.png', 'https://private:secret@approved.example.test/{z}/{x}/{y}.png'] as $url) {
        config()->set('maps.tile_url', $url);
        expect(app(MapPresentation::class)->configured())->toBeNull();
    }
    config()->set('maps.tile_url', 'https://approved.example.test/{z}/{x}/{y}.png');
    expect(app(MapPresentation::class)->configured())->toBe(['tileUrl' => 'https://approved.example.test/{z}/{x}/{y}.png', 'attribution' => 'Fixture provider']);
    config()->set('maps.tiles_approved', false);
    expect(app(MapPresentation::class)->configured())->toBeNull();
});

it('builds a public Google Maps handoff from actual eligible destination coordinates without an origin', function () {
    $expected = 'https://www.google.com/maps/dir/?api=1&destination=8.2280000%2C124.2450000&travelmode=driving';
    $this->get(route('restaurants.show', $this->place->slug).'?destination=evil&redirect=https://evil.example')
        ->assertOk()->assertInertia(fn (AssertableInertia $page) => $page
        ->where('place.externalDirectionsUrl', $expected)->missing('place.directionsAvailable'));
    $this->place->forceFill(['publication_status' => 'draft'])->save();
    $this->get(route('restaurants.show', $this->place->slug))->assertNotFound()->assertDontSee($expected);
});

it('handles explicit zero coordinates without truthiness and never builds arbitrary external targets', function () {
    $place = new Place;
    $place->latitude = 0;
    $place->longitude = 0;
    expect(app(GoogleMapsDirections::class)->forPlace($place))
        ->toBe('https://www.google.com/maps/dir/?api=1&destination=0.0000000%2C0.0000000&travelmode=driving');
    $place->longitude = null;
    expect(app(GoogleMapsDirections::class)->forPlace($place))->toBeNull();
});

it('keeps deferred embedded routing closed even if legacy provider approval and budget are configured', function () {
    config()->set(['maps.routes_approved' => true, 'maps.daily_route_limit' => 100]);
    $provider = Mockery::mock(DirectionsProvider::class);
    $provider->shouldNotReceive('drivingRoute');
    app()->instance(DirectionsProvider::class, $provider);
    $this->postJson($this->url, ['origin_query' => 'Fictional Park'])->assertServiceUnavailable()->assertJsonPath('error', 'unavailable');
});

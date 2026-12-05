<?php

namespace App\Http\Controllers;

use App\Http\Requests\Public\RestaurantSearchRequest;
use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use App\Models\RestaurantHalalEvidence;
use App\Services\Maps\DirectionsProvider;
use App\Services\Maps\MapPresentation;
use App\Services\Maps\UnavailableDirectionsProvider;
use App\Services\Places\PublicRestaurantEligibility;
use App\Services\Places\RestaurantDiscovery;
use App\Support\PhilippineLocalityDirectory;
use Inertia\Inertia;
use Inertia\Response;

class PublicPlaceController extends Controller
{
    public function index(RestaurantSearchRequest $request, RestaurantDiscovery $discovery, PhilippineLocalityDirectory $directory): Response
    {
        $validated = $request->validated();
        $locality = $validated['locality'] ?? $request->session()->get('discovery.locality', '1030900000');
        if ($locality !== 'all' && (! is_string($locality) || $directory->find($locality) === null)) {
            $locality = '1030900000';
        }
        if (isset($validated['locality'])) {
            $request->session()->put('discovery.locality', $locality);
        }
        $filters = [
            'q' => $validated['q'] ?? '', 'locality' => $locality,
            'category' => isset($validated['category']) ? (int) $validated['category'] : null,
            'cuisine' => isset($validated['cuisine']) ? (int) $validated['cuisine'] : null,
            'halal' => $validated['halal'] ?? null,
        ];
        $places = $discovery->query($filters)->with(['photos' => fn ($query) => $query->where('is_cover', true)])
            ->withExists(['halalEvidence as has_current_certification' => fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, 'certification')])
            ->paginate(12)->appends($filters);

        return Inertia::render('welcome', [
            'places' => $places->getCollection()->map(fn (Place $place): array => [
                'id' => (string) $place->id, 'name' => $place->name, 'slug' => $place->slug,
                'city' => $place->city, 'description' => $place->description ?? '',
                'halalStatus' => $place->getAttribute('has_current_certification') ? 'verified_certification' : 'self_declared',
                'imageUrl' => $place->photos->first() ? route('restaurants.photos.show', [$place, $place->photos->first()]) : null,
            ])->all(),
            'discoveryFilters' => $filters,
            'discoveryLocation' => $locality === 'all' ? null : $directory->find($locality),
            'pagination' => collect($places->toArray())->only(['current_page', 'last_page', 'per_page', 'from', 'to', 'total', 'prev_page_url', 'next_page_url'])->all(),
            'categories' => RestaurantCategory::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])->all(),
            'cuisines' => Cuisine::query()->where('is_active', true)->orderBy('name')->get(['id', 'name'])->all(),
        ]);
    }

    public function show(string $slug, DirectionsProvider $directions): Response
    {
        $place = Place::query()->publiclyEligible()->where('slug', $slug)
            ->with(['photos', 'restaurantDetail.category', 'restaurantDetail.cuisines'])
            ->withExists(['halalEvidence as has_current_certification' => fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, 'certification')])
            ->firstOrFail();
        $kind = $place->getAttribute('has_current_certification') ? 'certification' : 'declaration';
        $evidenceQuery = $place->halalEvidence()->with(['issuer', 'latestDecision']);
        app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidenceQuery->getQuery(), $kind, $place);
        $evidence = $evidenceQuery->reorder()->orderByDesc('id')->firstOrFail();

        return Inertia::render('restaurants/show', [
            'place' => [
                'id' => (string) $place->id, 'name' => $place->name, 'slug' => $place->slug,
                'description' => $place->description ?? '', 'address' => $place->address, 'city' => $place->city,
                'province' => $place->province, 'countryCode' => $place->country_code,
                'latitude' => $place->latitude, 'longitude' => $place->longitude,
                'imageUrl' => ($cover = $place->photos->firstWhere('is_cover', true)) ? route('restaurants.photos.show', [$place, $cover]) : null,
                'photos' => $place->photos->map(fn ($photo) => ['id' => $photo->id, 'url' => route('restaurants.photos.show', [$place, $photo])])->all(),
                'category' => $place->restaurantDetail?->category?->getAttribute('name'),
                'cuisines' => $place->restaurantDetail?->cuisines->pluck('name')->all() ?? [],
                'halalStatus' => $kind === 'certification' ? 'verified_certification' : 'self_declared',
                'evidenceSummary' => $this->summary($evidence),
                'reportsEnabled' => filled(config('halal.report_policy_version')),
                'map' => app(MapPresentation::class)->configured(),
                'directionsAvailable' => (bool) config('maps.routes_approved') && (int) config('maps.daily_route_limit') > 0
                    && ! ($directions instanceof UnavailableDirectionsProvider),
            ],
        ]);
    }

    /** @return array<string, mixed> */
    private function summary(RestaurantHalalEvidence $evidence): array
    {
        return [
            'issuer' => $evidence->kind === 'certification' ? $evidence->issuer?->name : null,
            'validUntil' => $evidence->kind === 'declaration'
                ? min($evidence->valid_until->toDateString(), $evidence->latestDecision->reassess_by ?? $evidence->valid_until->toDateString())
                : $evidence->valid_until->toDateString(),
            'reviewedOn' => $evidence->latestDecision?->decided_at->setTimezone('Asia/Manila')->toDateString(),
            'reassessBy' => $evidence->latestDecision?->reassess_by,
        ];
    }
}

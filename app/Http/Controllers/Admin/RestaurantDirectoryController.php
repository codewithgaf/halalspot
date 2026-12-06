<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Place;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RestaurantDirectoryController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless(
            $request->user()?->can('places.update') ?? false,
            403
        );

        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => [
                'nullable',
                'string',
                Rule::in(['draft', 'published', 'archived']),
            ],
        ]);

        $search = trim($validated['search'] ?? '');
        $status = $validated['status'] ?? null;

        $restaurants = Place::query()
            ->restaurants()
            ->select(['id', 'name', 'city', 'publication_status'])
            ->with(['photos' => fn ($query) => $query->where('is_cover', true)])
            ->withExists([
                'halalEvidence as has_current_evidence' => fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence),
                'halalEvidence as has_current_certification' => fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, 'certification'),
            ])
            ->when($search !== '', fn (Builder $query) => $this->applySearch($query, $search))
            ->when($status !== null, fn (Builder $query) => $query->where('publication_status', $status))
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(function (Place $place) use ($request): array {
                $cover = $place->photos->first();

                return [
                    'id' => $place->id,
                    'name' => $place->name,
                    'publication_url' => $request->user()->can('publish', $place) ? route('admin.restaurants.publication.show', $place) : null,
                    'city' => $place->city,
                    'publication_status' => $place->publication_status,
                    'effective_halal_status' => ! $place->getAttribute('has_current_evidence') ? 'unknown' : ($place->getAttribute('has_current_certification') ? 'verified_certification' : 'self_declared'),
                    'cover_photo_url' => $cover
                        ? route('admin.places.photos.show', [
                            'place' => $place->id,
                            'photo' => $cover->id,
                        ])
                        : null,
                ];
            });

        $stats = [
            'totalRestaurants' => Place::query()
                ->restaurants()
                ->count(),

            'draftRestaurants' => Place::query()
                ->restaurants()
                ->where('publication_status', 'draft')
                ->count(),

            'publishedRestaurants' => Place::query()
                ->restaurants()
                ->where('publication_status', 'published')
                ->count(),

            'archivedRestaurants' => Place::query()
                ->restaurants()
                ->where('publication_status', 'archived')
                ->count(),
        ];

        return Inertia::render('admin/restaurants/index', [
            'restaurants' => $restaurants,
            'canReviewReports' => $request->user()->can('reviewReports', Place::class),
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'stats' => $stats,
        ]);
    }

    /** @param Builder<Place> $query */
    private function applySearch(Builder $query, string $search): void
    {
        // Escape LIKE wildcards so searches match literal text.
        $escaped = str_replace(
            ['!', '%', '_'],
            ['!!', '!%', '!_'],
            mb_strtolower($search)
        );

        $term = '%'.$escaped.'%';

        $query->where(function (Builder $query) use ($term): void {
            $query->whereRaw(
                "LOWER(name) LIKE ? ESCAPE '!'",
                [$term]
            )->orWhereRaw(
                "LOWER(city) LIKE ? ESCAPE '!'",
                [$term]
            );
        });
    }
}

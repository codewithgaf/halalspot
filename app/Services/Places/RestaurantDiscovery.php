<?php

namespace App\Services\Places;

use App\Models\Place;
use Illuminate\Database\Eloquent\Builder;

class RestaurantDiscovery
{
    /** @param array<string, mixed> $filters
     * @return Builder<Place>
     */
    public function query(array $filters): Builder
    {
        $query = Place::query()->publiclyEligible();
        if ($filters['locality'] !== 'all') {
            $query->where('places.locality_code', $filters['locality']);
        }
        if (filled($filters['category'] ?? null)) {
            $query->whereHas('restaurantDetail', fn ($detail) => $detail->where('restaurant_category_id', $filters['category']));
        }
        if (filled($filters['cuisine'] ?? null)) {
            $query->whereHas('restaurantDetail.cuisines', fn ($cuisine) => $cuisine->where('cuisines.id', $filters['cuisine']));
        }
        if (filled($filters['halal'] ?? null)) {
            $kind = $filters['halal'] === 'verified_certification' ? 'certification' : 'declaration';
            $query->whereHas('halalEvidence', fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, $kind));
            if ($kind === 'declaration') {
                // Certified establishments are classified as certified even if a declaration also exists.
                $query->whereDoesntHave('halalEvidence', fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, 'certification'));
            }
        }
        $search = $filters['q'] ?? '';
        if ($search !== '') {
            $escaped = str_replace(['!', '%', '_'], ['!!', '!%', '!_'], mb_strtolower($search));
            $term = '%'.$escaped.'%';
            $query->where(function (Builder $query) use ($term): void {
                foreach (['name', 'city', 'province', 'address'] as $field) {
                    $query->orWhereRaw("LOWER(places.{$field}) LIKE ? ESCAPE '!'", [$term]);
                }
                $query->orWhereHas('restaurantDetail.category', fn ($category) => $category->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$term]))
                    ->orWhereHas('restaurantDetail.cuisines', fn ($cuisine) => $cuisine->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$term]));
            });
        }

        return $query->orderBy('places.name')->orderBy('places.id');
    }
}

<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Services\Halal\EffectiveHalalStatus;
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
            $kind = app(EffectiveHalalStatus::class)->evidenceKind($filters['halal']);
            $query->whereHas('halalEvidence', fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, $kind));
            // Filter by the effective classification, preserving stronger evidence precedence.
            $stronger = $kind === 'declaration' ? ['certification', 'certificate_provided']
                : ($kind === 'certificate_provided' ? ['certification'] : []);
            foreach ($stronger as $pathway) {
                $query->whereDoesntHave('halalEvidence', fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, $pathway));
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

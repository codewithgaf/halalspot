<?php

namespace App\Services\Halal;

use App\Models\Place;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Database\Eloquent\Builder;

class EffectiveHalalStatus
{
    public const UNKNOWN = 'unknown';

    public const VERIFIED = 'verified_certification';

    public const CERTIFICATE_PROVIDED = 'certificate_provided';

    public const SELF_DECLARED = 'self_declared';

    private const PATHWAYS = [
        'certification' => self::VERIFIED,
        'certificate_provided' => self::CERTIFICATE_PROVIDED,
        'declaration' => self::SELF_DECLARED,
    ];

    /** @param Builder<Place> $query
     * @return Builder<Place>
     */
    public function withStatus(Builder $query): Builder
    {
        foreach (self::PATHWAYS as $kind => $status) {
            $query->withExists(['halalEvidence as has_'.$status => fn ($evidence) => app(PublicRestaurantEligibility::class)->applyCurrentEvidence($evidence, $kind)]);
        }

        return $query;
    }

    public function fromLoaded(Place $place): string
    {
        foreach (self::PATHWAYS as $status) {
            if ($place->getAttribute('has_'.$status)) {
                return $status;
            }
        }

        return self::UNKNOWN;
    }

    public function forPlace(Place $place): string
    {
        $current = Place::query()->whereKey($place->id)->firstOrFail();
        if (! is_string($current->trust_scope_fingerprint)
            || ! hash_equals($current->trust_scope_fingerprint, app(EvidenceScope::class)->fingerprint($current))) {
            return self::UNKNOWN;
        }

        return $this->fromLoaded($this->withStatus(Place::query()->whereKey($current->id))->firstOrFail());
    }

    public function evidenceKind(string $status): string
    {
        return array_search($status, self::PATHWAYS, true) ?: '__unknown__';
    }
}

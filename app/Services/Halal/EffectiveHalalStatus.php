<?php

namespace App\Services\Halal;

use App\Models\Place;
use App\Services\Places\PublicRestaurantEligibility;

class EffectiveHalalStatus
{
    public const UNKNOWN = 'unknown';

    public const VERIFIED = 'verified_certification';

    public const SELF_DECLARED = 'self_declared';

    public function forPlace(Place $place): string
    {
        $current = Place::query()->whereKey($place->id)->firstOrFail();
        if (! is_string($current->trust_scope_fingerprint)
            || ! hash_equals($current->trust_scope_fingerprint, app(EvidenceScope::class)->fingerprint($current))) {
            return self::UNKNOWN;
        }
        $eligibility = app(PublicRestaurantEligibility::class);
        foreach (['certification' => self::VERIFIED, 'declaration' => self::SELF_DECLARED] as $kind => $status) {
            if (Place::query()->whereKey($current->id)->whereHas('halalEvidence', fn ($evidence) => $eligibility->applyCurrentEvidence($evidence, $kind))->exists()) {
                return $status;
            }
        }

        return self::UNKNOWN;
    }
}

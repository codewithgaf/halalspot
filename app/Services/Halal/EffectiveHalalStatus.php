<?php

namespace App\Services\Halal;

use App\Models\Place;
use App\Models\RestaurantHalalEvidence;

class EffectiveHalalStatus
{
    public const UNKNOWN = 'unknown';

    public const VERIFIED = 'verified_certification';

    public const SELF_DECLARED = 'self_declared';

    public function forPlace(Place $place): string
    {
        // Never trust a stale caller, cached relation or user-editable label.
        $current = Place::query()->whereKey($place->getKey())->firstOrFail();
        $fingerprint = app(EvidenceScope::class)->fingerprint($current);
        $policy = config('halal.review_policy_version');
        if (! is_string($policy) || $policy === '') {
            return self::UNKNOWN;
        }

        $today = now('Asia/Manila')->toDateString();
        $evidence = RestaurantHalalEvidence::query()
            ->with('issuer')
            ->where('place_id', $current->id)
            ->where('scope_fingerprint', $fingerprint)
            ->whereDate('valid_from', '<=', $today)
            ->whereDate('valid_until', '>=', $today)
            ->whereHas('latestDecision', fn ($query) => $query
                ->where('decision', 'approved')
                ->where('review_policy_version', $policy)
                ->where('reassess_by', '>=', $today))
            ->get();

        foreach ($evidence as $item) {
            if ($item->kind === 'certification' && $item->issuer?->isCurrentlyEligible()) {
                return self::VERIFIED;
            }
        }

        if (config('halal.declarations_enabled') && $evidence->contains('kind', 'declaration')) {
            return self::SELF_DECLARED;
        }

        return self::UNKNOWN;
    }
}

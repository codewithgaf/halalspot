<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Models\RestaurantHalalEvidence;
use App\Services\Geography\VerifyRestaurantGeography;
use Illuminate\Database\Eloquent\Builder;

class PublicRestaurantEligibility
{
    /** @param Builder<Place> $query */
    public function apply(Builder $query): void
    {
        $query->where('places.place_type', Place::TYPE_RESTAURANT)
            ->where('places.publication_status', 'published');
        $this->applyRequirements($query);
    }

    /** @param Builder<Place> $query */
    public function applyRequirements(Builder $query): void
    {
        $this->applyGeography($query);
        $query->whereHas('halalEvidence', fn (Builder $evidence) => $this->applyCurrentEvidence($evidence));
    }

    /** @param Builder<Place> $query */
    public function applyGeography(Builder $query): void
    {
        $sources = config('geography.approved_sources', []);
        // Synthetic fixtures can never be a production source, even if misconfigured.
        if (VerifyRestaurantGeography::syntheticAllowed()) {
            $sources[] = 'fixture-geography';
        }
        $query->where('places.country_code', 'PH')
            ->whereBetween('places.latitude', [-90, 90])->whereBetween('places.longitude', [-180, 180])
            ->whereRaw('length(trim(places.address)) > 0')
            ->whereNotNull('places.locality_code')
            ->whereExists(function ($geo) use ($sources): void {
                $geo->selectRaw('1')->from('place_geographic_verifications')
                    ->whereColumn('place_id', 'places.id')
                    ->whereColumn('scope_fingerprint', 'places.trust_scope_fingerprint')
                    ->whereColumn('locality_code', 'places.locality_code')
                    ->whereNull('invalidated_at')
                    ->whereIn('source_key', $sources)->where('expires_at', '>', now('UTC'));
                if (! VerifyRestaurantGeography::syntheticAllowed()) {
                    $geo->where('is_synthetic', false);
                }
            });
    }

    /** @param Builder<RestaurantHalalEvidence> $query */
    public function applyCurrentEvidence(Builder $query, ?string $kind = null, ?Place $place = null): void
    {
        $today = now('Asia/Manila')->toDateString();
        if ($place === null) {
            $query->whereColumn('scope_fingerprint', 'places.trust_scope_fingerprint');
        } else {
            $query->where('scope_fingerprint', $place->trust_scope_fingerprint);
        }
        $query->whereDate('valid_from', '<=', $today)->whereDate('valid_until', '>=', $today)
            ->whereHas('latestDecision', fn ($decision) => $decision->where('decision', 'approved')
                ->where('review_policy_version', config('halal.review_policy_version') ?: '__disabled__')
                ->where('reassess_by', '>=', $today)
                ->where(fn ($stamp) => $stamp->where('restaurant_halal_evidence.kind', 'declaration')
                    ->orWhereExists(fn ($issuer) => $issuer->selectRaw('1')->from('halal_issuers')
                        ->whereColumn('halal_issuers.key', 'restaurant_halal_evidence.issuer_key')
                        ->whereColumn('halal_issuers.verification_epoch', 'restaurant_halal_decisions.issuer_verification_epoch'))))
            ->where(function (Builder $evidence) use ($today, $kind): void {
                if ($kind !== 'declaration') {
                    $evidence->where(function (Builder $cert) use ($today): void {
                        $cert->where('kind', 'certification')->whereHas('issuer', fn ($issuer) => $issuer
                            ->where('status', 'active')->where('valid_from', '<=', $today)->where('valid_until', '>=', $today)->where('reassess_by', '>=', $today));
                    });
                }
                if ($kind !== 'certification' && config('halal.declarations_enabled')) {
                    $evidence->orWhere('kind', 'declaration');
                }
                if ($kind === 'declaration' && ! config('halal.declarations_enabled')) {
                    $evidence->whereRaw('1 = 0');
                }
            });
    }

    public function eligible(Place $place): bool
    {
        return Place::query()->publiclyEligible()->whereKey($place->id)->exists();
    }
}

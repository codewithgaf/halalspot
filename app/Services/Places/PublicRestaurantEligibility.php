<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\RestaurantHalalEvidence;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Support\PhilippineLocalityDirectory;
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
        $query->whereRaw('length(trim(places.name)) > 0')->whereRaw('length(trim(places.city)) > 0');
        $this->applyGeography($query);
        $query->whereHas('halalEvidence', fn (Builder $evidence) => $this->applyCurrentEvidence($evidence));
    }

    /** @param Builder<Place> $query */
    public function applyGeography(Builder $query, ?string $sourceKey = null): void
    {
        $sources = config('geography.approved_sources', []);
        // Synthetic fixtures can never be a production source, even if misconfigured.
        if (VerifyRestaurantGeography::syntheticAllowed()) {
            $sources[] = 'fixture-geography';
        }
        $query->where('places.country_code', 'PH')
            ->whereBetween('places.latitude', [-90, 90])->whereBetween('places.longitude', [-180, 180])
            ->whereRaw('length(trim(places.address)) > 0')
            ->whereIn('places.locality_code', app(PhilippineLocalityDirectory::class)->codes())
            ->whereExists(function ($geo) use ($sources, $sourceKey): void {
                $geo->selectRaw('1')->from('place_geographic_verifications')
                    ->whereColumn('place_id', 'places.id')
                    ->whereColumn('scope_fingerprint', 'places.trust_scope_fingerprint')
                    ->whereColumn('locality_code', 'places.locality_code')
                    ->whereNull('invalidated_at')->where('verified_at', '<=', VerifyRestaurantGeography::databaseTimestamp(now('UTC')))
                    ->where('expires_at', '>', VerifyRestaurantGeography::databaseTimestamp(now('UTC')))
                    ->where(function ($proof) use ($sources): void {
                        $proof->where(function ($provider) use ($sources): void {
                            $provider->whereIn('source_key', $sources)
                                ->where('source_key', '<>', VerifyRestaurantGeography::ADMINISTRATOR_SOURCE);
                        })->orWhere(function ($administrator): void {
                            $administrator->where('source_key', VerifyRestaurantGeography::ADMINISTRATOR_SOURCE)
                                ->where('source_version', config('geography.administrator_policy_version') ?: '__disabled__')
                                ->where('is_synthetic', false)->whereNotNull('confirmed_by')
                                ->whereIn('confirmation_method', VerifyRestaurantGeography::METHODS)
                                ->where('confirmation_decision', 'confirmed')->whereNotNull('location_snapshot')
                                ->whereRaw('length(trim(source_reference)) >= 20');
                        });
                    });
                if (! VerifyRestaurantGeography::syntheticAllowed()) {
                    $geo->where('is_synthetic', false);
                }
                if ($sourceKey !== null) {
                    $geo->where('source_key', $sourceKey);
                }
            });
    }

    /** @param Builder<RestaurantHalalEvidence> $query
     * $kind: certification (qualified), certificate_provided (administrative), declaration, or all.
     */
    public function applyCurrentEvidence(Builder $query, ?string $kind = null, ?Place $place = null): void
    {
        $today = now('Asia/Manila')->toDateString();
        if ($place === null) {
            $query->whereColumn('scope_fingerprint', 'places.trust_scope_fingerprint');
        } else {
            $query->where('scope_fingerprint', $place->trust_scope_fingerprint);
        }
        $query->whereDate('valid_from', '<=', $today)->whereDate('valid_until', '>=', $today)
            ->where(function (Builder $accepted) use ($kind, $today): void {
                // Start closed, then add only the requested, independently accepted pathways.
                $accepted->whereRaw('1 = 0');
                if ($kind === null || $kind === 'certification') {
                    $accepted->orWhere(function (Builder $cert) use ($today): void {
                        $cert->where('kind', 'certification')
                            ->whereHas('latestDecision', fn ($decision) => $decision->where('decision', 'approved')
                                ->where('review_policy_version', config('halal.review_policy_version') ?: '__disabled__')
                                ->where('reassess_by', '>=', $today)
                                ->whereExists(fn ($issuer) => $issuer->selectRaw('1')->from('halal_issuers')
                                    ->whereColumn('halal_issuers.key', 'restaurant_halal_evidence.issuer_key')
                                    ->whereColumn('halal_issuers.verification_epoch', 'restaurant_halal_decisions.issuer_verification_epoch')))
                            ->whereHas('issuer', fn ($issuer) => $issuer->where('status', 'active')
                                ->where('valid_from', '<=', $today)->where('valid_until', '>=', $today)->where('reassess_by', '>=', $today));
                    });
                }
                if ($kind === null || $kind === 'certificate_provided') {
                    $accepted->orWhere(function (Builder $document) use ($today): void {
                        $document->where('kind', 'certification')
                            ->whereHas('latestDecision', function ($decision) use ($today): void {
                                $decision->where('decision', 'document_accepted')
                                    ->where('review_policy_version', config('halal.document_review_policy_version') ?: '__disabled__')
                                    ->where('reassess_by', '>=', $today)
                                    ->whereColumn('reviewed_document_sha256', 'restaurant_halal_evidence.document_sha256');
                                foreach (RestaurantHalalDecision::DOCUMENT_CHECKS as $check) {
                                    $decision->where('review_checks->'.$check, true);
                                }
                                $decision->whereExists(fn ($issuer) => $issuer->selectRaw('1')->from('halal_issuers')
                                    ->whereColumn('halal_issuers.key', 'restaurant_halal_evidence.issuer_key')
                                    ->whereIn('halal_issuers.status', ['pending', 'active'])
                                    ->whereColumn('halal_issuers.verification_epoch', 'restaurant_halal_decisions.issuer_verification_epoch'));
                            });
                        $this->excludeRestrictedCertificates($document);
                    });
                }
                if (($kind === null || $kind === 'declaration') && config('halal.declarations_enabled')) {
                    $accepted->orWhere(fn (Builder $declaration) => $declaration->where('kind', 'declaration')
                        ->whereHas('latestDecision', fn ($decision) => $decision->where('decision', 'approved')
                            ->where('review_policy_version', config('halal.review_policy_version') ?: '__disabled__')
                            ->where('reassess_by', '>=', $today)));
                }
            });
    }

    /** @param Builder<RestaurantHalalEvidence> $query */
    public function excludeRestrictedCertificates(Builder $query): void
    {
        $query->whereNotExists(fn ($restriction) => $restriction->selectRaw('1')
            ->from('restaurant_halal_evidence as restricted_evidence')
            ->join('restaurant_halal_decisions as restriction', 'restriction.evidence_id', '=', 'restricted_evidence.id')
            ->whereColumn('restricted_evidence.issuer_key', 'restaurant_halal_evidence.issuer_key')
            ->whereRaw('LOWER(TRIM(restricted_evidence.certificate_reference)) = LOWER(TRIM(restaurant_halal_evidence.certificate_reference))')
            ->whereIn('restriction.decision', ['revoked', 'suspended']));
    }

    public function eligible(Place $place): bool
    {
        return Place::query()->publiclyEligible()->whereKey($place->id)->exists();
    }
}

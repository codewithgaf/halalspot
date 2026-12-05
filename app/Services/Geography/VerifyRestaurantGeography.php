<?php

namespace App\Services\Geography;

use App\Models\Place;
use App\Services\Halal\EvidenceScope;
use App\Support\PhilippineLocalityDirectory;
use Illuminate\Support\Facades\DB;

class VerifyRestaurantGeography
{
    public function __construct(private GeographicVerifier $verifier) {}

    public function verify(Place $place): bool
    {
        if ($place->country_code !== 'PH' || $place->latitude === null || $place->longitude === null
            || ! is_string($place->locality_code) || app(PhilippineLocalityDirectory::class)->find($place->locality_code) === null) {
            return false;
        }
        $result = $this->verifier->verify($place);
        if ($result === null || $result->localityCode !== $place->locality_code || $result->expiresAt->isPast()
            || ! in_array($result->sourceKey, config('geography.approved_sources', []), true)
            || ($result->synthetic && ! self::syntheticAllowed())) {
            return false;
        }
        DB::table('place_geographic_verifications')->insert([
            'place_id' => $place->id, 'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($place),
            'locality_code' => $result->localityCode, 'source_key' => $result->sourceKey,
            'source_version' => $result->sourceVersion, 'source_reference' => $result->sourceReference,
            'is_synthetic' => $result->synthetic, 'verified_at' => now('UTC'), 'expires_at' => $result->expiresAt,
        ]);

        return true;
    }

    public static function syntheticAllowed(): bool
    {
        return app()->environment('testing') && (bool) config('geography.allow_synthetic_fixtures');
    }
}

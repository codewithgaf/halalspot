<?php

namespace App\Services\Geography;

use App\Models\Place;
use App\Models\User;
use App\Services\Halal\EvidenceScope;
use App\Support\PhilippineLocalityDirectory;
use Illuminate\Support\Facades\DB;

class VerifyRestaurantGeography
{
    public function __construct(private GeographicVerifier $verifier) {}

    public function verify(Place $place): bool
    {
        // Share the draft editor/publication lock, including when called independently.
        return DB::transaction(function () use ($place): bool {
            $current = Place::query()->whereKey($place->id)->lockForUpdate()->firstOrFail();

            return $this->verifyLocked($current);
        });
    }

    public function invalidateSuperseded(Place $place, User $actor): void
    {
        // Called inside the draft editor's restaurant lock/transaction. Invalidate
        // every prior proof, including any matching a historical scope being restored.
        DB::table('place_geographic_verifications')->where('place_id', $place->id)
            ->whereNull('invalidated_at')->update([
                'invalidated_at' => now('UTC'), 'invalidated_by' => $actor->id,
            ]);
    }

    private function verifyLocked(Place $place): bool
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

<?php

namespace App\Services\Geography;

use App\Models\Place;
use App\Models\User;
use App\Services\Halal\EvidenceScope;
use App\Services\Places\PublicRestaurantEligibility;
use App\Support\PhilippineLocalityDirectory;
use Carbon\CarbonImmutable;
use DateTimeInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class VerifyRestaurantGeography
{
    public const ADMINISTRATOR_SOURCE = 'administrator-location';

    public const METHODS = ['physical_visit', 'business_listing', 'official_local_information', 'establishment_information'];

    public function __construct(private GeographicVerifier $verifier) {}

    /** @return array<string, array<int, mixed>> */
    public function confirmationRules(): array
    {
        return [
            'expected_revision' => ['required', 'integer', 'min:0'],
            'expected_scope' => ['required', 'string', 'size:64'],
            'confirmation_method' => ['required', 'string', Rule::in(self::METHODS)],
            'source_reference' => ['required', 'string', 'min:20', 'max:1000', 'regex:/\S(?:.*\S){18}/u'],
            'location_confirmed' => ['required', 'accepted'],
            'reassess_by' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.now('Asia/Manila')->toDateString()],
        ];
    }

    /** @param array<string, mixed> $data */
    public function confirm(User $actor, Place $place, array $data): void
    {
        Gate::forUser($actor)->authorize('confirmLocation', $place);
        if (is_string($data['source_reference'] ?? null)) {
            $data['source_reference'] = trim($data['source_reference']);
        }
        $data = Validator::make($data, $this->confirmationRules())->validate();
        DB::transaction(function () use ($actor, $place, $data): void {
            $current = Place::query()->restaurants()->whereKey($place->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('confirmLocation', $current);
            abort_unless($current->publication_status === 'draft', 409, 'Only private drafts can have location confirmed.');
            abort_unless($current->lifecycle_revision === (int) $data['expected_revision']
                && hash_equals((string) $current->trust_scope_fingerprint, $data['expected_scope'])
                && hash_equals(app(EvidenceScope::class)->fingerprint($current), $data['expected_scope']),
                409, 'Restaurant changed. Reload saved details before confirming location.');
            if ($current->country_code !== 'PH' || blank($current->name) || blank($current->address) || blank($current->city)
                || app(PhilippineLocalityDirectory::class)->find($current->locality_code ?? '') === null
                || $current->latitude === null || $current->longitude === null
                || abs((float) $current->latitude) > 90 || abs((float) $current->longitude) > 180) {
                throw ValidationException::withMessages(['location_confirmed' => 'Save a complete Philippine restaurant address, official locality and valid coordinates before confirming.']);
            }
            abort_unless(filled(config('geography.administrator_policy_version')), 409, 'Location confirmation policy is unavailable.');
            $this->invalidateSuperseded($current, $actor);
            DB::table('place_geographic_verifications')->insert([
                'place_id' => $current->id, 'scope_fingerprint' => $current->trust_scope_fingerprint,
                'locality_code' => $current->locality_code, 'source_key' => self::ADMINISTRATOR_SOURCE,
                'source_version' => config('geography.administrator_policy_version'),
                'source_reference' => trim($data['source_reference']), 'is_synthetic' => false,
                'verified_at' => self::databaseTimestamp(now('UTC')),
                // Exclusive next midnight preserves the entire chosen Manila
                // day, including its final second, at existing DB precision.
                'expires_at' => self::databaseTimestamp(CarbonImmutable::parse($data['reassess_by'], 'Asia/Manila')->addDay()->startOfDay()),
                'confirmed_by' => $actor->id, 'confirmation_method' => $data['confirmation_method'],
                'confirmation_decision' => 'confirmed',
                'location_snapshot' => json_encode($current->only(['name', 'country_code', 'address', 'city', 'province', 'locality_code', 'latitude', 'longitude']), JSON_THROW_ON_ERROR),
            ]);
            // The shared revision rejects stale confirmation/publication requests,
            // including A -> B -> A. Scope and halal decisions remain untouched.
            $current->lifecycle_revision++;
            $current->save();
        });
    }

    /** @return array{state: string, message: string} */
    public function state(Place $place): array
    {
        $query = Place::query()->whereKey($place->id);
        app(PublicRestaurantEligibility::class)->applyGeography($query);
        if ($query->exists()) {
            $administrator = Place::query()->whereKey($place->id);
            app(PublicRestaurantEligibility::class)->applyGeography($administrator, self::ADMINISTRATOR_SOURCE);
            $admin = $administrator->exists();

            return $admin
                ? ['state' => 'administrator_confirmed', 'message' => 'Location confirmed by administrator. This is not independent authoritative boundary verification.']
                : ['state' => 'provider_verified', 'message' => 'Current geographic provider proof recorded. Synthetic proof is allowed only in isolated tests.'];
        }
        $previous = DB::table('place_geographic_verifications')->where('place_id', $place->id)->orderByDesc('id')->first();
        if ($previous !== null && ($previous->invalidated_at !== null || $previous->scope_fingerprint !== $place->trust_scope_fingerprint)) {
            return ['state' => 'changed', 'message' => 'Location changed — confirmation required again. Previous confirmations remain invalidated.'];
        }

        return ['state' => 'required', 'message' => 'Location confirmation required. Check saved details and a reliable supporting reference; expired or superseded proofs cannot be reused.'];
    }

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
                'invalidated_at' => self::databaseTimestamp(now('UTC')), 'invalidated_by' => $actor->id,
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
            || $result->sourceKey === self::ADMINISTRATOR_SOURCE
            || ! in_array($result->sourceKey, config('geography.approved_sources', []), true)
            || ($result->synthetic && ! self::syntheticAllowed())) {
            return false;
        }
        DB::table('place_geographic_verifications')->insert([
            'place_id' => $place->id, 'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($place),
            'locality_code' => $result->localityCode, 'source_key' => $result->sourceKey,
            'source_version' => $result->sourceVersion, 'source_reference' => $result->sourceReference,
            'is_synthetic' => $result->synthetic, 'verified_at' => self::databaseTimestamp(now('UTC')), 'expires_at' => self::databaseTimestamp($result->expiresAt),
        ]);

        return true;
    }

    public static function syntheticAllowed(): bool
    {
        return app()->environment('testing') && (bool) config('geography.allow_synthetic_fixtures');
    }

    public static function databaseTimestamp(DateTimeInterface $time): string
    {
        // Laravel's default DateTime binding drops offsets. PostgreSQL must
        // receive an explicit instant even when its session timezone is Manila.
        // Match the existing columns' whole-second precision; fractional values
        // would be rounded up by PostgreSQL, creating future confirmation times.
        // SQLite keeps sortable UTC text without an offset.
        return CarbonImmutable::instance($time)->utc()->format(
            DB::getDriverName() === 'pgsql' ? 'Y-m-d H:i:sP' : 'Y-m-d H:i:s'
        );
    }
}

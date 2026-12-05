<?php

namespace Tests\Support;

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\User;
use App\Services\Halal\EvidenceScope;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Explicit synthetic eligibility for legacy public-surface tests, never real data. */
class EligibleRestaurant
{
    public static function prepare(Place $place): void
    {
        $database = DB::connection()->getDatabaseName();
        if (! app()->environment('testing') || ! (
            (DB::getDriverName() === 'sqlite' && ($database === ':memory:' || realpath($database) === realpath(base_path('playwright/.cache/database.sqlite'))))
            || (DB::getDriverName() === 'pgsql' && $database === 'halalspot_testing_clean' && config('database.connections.pgsql.username') === 'halalspot_testing_user')
        )) {
            throw new RuntimeException('Synthetic eligibility is restricted to isolated test databases.');
        }
        config()->set('geography.allow_synthetic_fixtures', true);
        config()->set('geography.approved_sources', ['fixture-geography']);
        config()->set('halal.review_policy_version', 'HS-HALAL-SOP-001-v1');
        $place->refresh();
        $place->locality_code ??= '1030900000'; // Synthetic verification, not a claim about real coordinates.
        $place->address ??= 'Synthetic test address';
        $place->latitude ??= 8.228;
        $place->longitude ??= 124.245;
        $place->save();
        $issuer = HalalIssuer::where('key', 'fixture-issuer')->first();
        if ($issuer === null) {
            $issuer = new HalalIssuer;
            $issuer->forceFill([
                'key' => 'fixture-issuer', 'name' => 'Synthetic test issuer', 'status' => 'active',
                'accreditation_reference' => 'FIXTURE-ONLY', 'accreditation_source' => 'https://ncmf.gov.ph/fixture-only',
                'verification_source' => 'Synthetic test source', 'certification_scope' => 'Synthetic whole establishment scope',
                'valid_from' => now('Asia/Manila')->subDay()->toDateString(), 'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
                'verified_on' => now('Asia/Manila')->toDateString(), 'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(),
            ])->save();
        }
        $reviewer = User::firstOrCreate(['email' => 'synthetic-verifier@example.test'], ['name' => 'Synthetic fixture reviewer', 'password' => 'fixture-only-password']);
        $hash = app(EvidenceScope::class)->fingerprint($place);
        $evidenceId = DB::table('restaurant_halal_evidence')->insertGetId([
            'place_id' => $place->id, 'submitted_by' => $reviewer->id, 'kind' => 'certification',
            'source' => 'Synthetic fixture source; not real verification.', 'issuer_key' => $issuer->key,
            'certificate_reference' => 'FIXTURE-ONLY', 'issued_on' => now('Asia/Manila')->subDay()->toDateString(),
            'branch_scope' => 'Synthetic branch scope for public regression tests.',
            'valid_from' => now('Asia/Manila')->subDay()->toDateString(), 'valid_until' => now('Asia/Manila')->addYear()->toDateString(),
            'scope_fingerprint' => $hash, 'document_path' => 'restaurant-evidence/'.$place->id.'/fixture.pdf',
            'document_mime' => 'application/pdf', 'document_size' => 100, 'document_sha256' => str_repeat('0', 64),
            'intake_policy_version' => 'HS-PRIVACY-001-v1', 'submitted_at' => now('UTC'),
        ]);
        DB::table('restaurant_halal_decisions')->insert([
            'evidence_id' => $evidenceId, 'reviewed_by' => $reviewer->id, 'decision' => 'approved',
            'reason' => 'Synthetic fixture approval, never a production verification.', 'source_reference' => 'Synthetic test-only verification source.',
            'review_policy_version' => 'HS-HALAL-SOP-001-v1', 'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(), 'decided_at' => now('UTC'),
        ]);
        DB::table('place_geographic_verifications')->insert([
            'place_id' => $place->id, 'scope_fingerprint' => $hash, 'locality_code' => $place->locality_code,
            'source_key' => 'fixture-geography', 'source_version' => 'fixture-v1', 'source_reference' => 'Synthetic geographic fixture, not a real administrative boundary.',
            'is_synthetic' => true, 'verified_at' => now('UTC'), 'expires_at' => now('UTC')->addYear(),
        ]);
    }
}

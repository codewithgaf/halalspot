<?php

namespace App\Console\Commands;

use App\Models\Place;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AuditRestaurantEligibility extends Command
{
    protected $signature = 'restaurants:audit-public-eligibility';

    protected $description = 'Read-only aggregate audit of published restaurant eligibility and schema readiness';

    public function handle(): int
    {
        $required = [
            'places' => ['publication_status', 'locality_code', 'trust_scope_fingerprint', 'lifecycle_revision'],
            'halal_issuers' => ['status', 'reassess_by', 'verification_epoch', 'abbreviation'],
            'restaurant_halal_evidence' => ['scope_fingerprint', 'valid_until'],
            'restaurant_halal_decisions' => ['decision', 'reassess_by', 'issuer_verification_epoch', 'review_checks', 'reviewed_document_sha256'],
            'place_geographic_verifications' => ['source_key', 'expires_at', 'invalidated_at', 'invalidated_by', 'confirmed_by', 'confirmation_method', 'confirmation_decision', 'location_snapshot'],
        ];
        $missing = [];
        foreach ($required as $table => $columns) {
            foreach ($columns as $column) {
                if (! Schema::hasColumn($table, $column)) {
                    $missing[] = $table.'.'.$column;
                }
            }
        }
        $published = Schema::hasColumn('places', 'publication_status')
            ? DB::table('places')->where('place_type', 'restaurant')->where('publication_status', 'published')->count() : null;
        $eligible = $missing === [] ? Place::query()->publiclyEligible()->count() : null;
        $this->line(json_encode([
            'read_only' => true,
            'schema_ready' => $missing === [],
            'missing_schema' => $missing,
            'published_restaurants' => $published,
            'eligibility_evaluated' => $missing === [],
            'eligible_restaurants' => $eligible,
            'published_ineligible' => $eligible === null || $published === null ? null : $published - $eligible,
        ], JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT));

        return self::SUCCESS;
    }
}

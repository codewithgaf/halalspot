<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const DECISIONS = ['approved', 'rejected', 'correction_requested', 'suspended', 'revoked', 'withdrawn', 'invalidated'];

    public function up(): void
    {
        foreach (['halal-evidence.review', 'halal-issuers.manage-reference'] as $permission) {
            DB::table('permissions')->insertOrIgnore(['name' => $permission, 'guard_name' => 'web', 'created_at' => now(), 'updated_at' => now()]);
        }
        Schema::table('halal_issuers', fn (Blueprint $table) => $table->string('abbreviation', 100)->nullable());
        Schema::table('restaurant_halal_decisions', function (Blueprint $table) {
            $table->json('review_checks')->nullable();
            $table->char('reviewed_document_sha256', 64)->nullable();
        });
        $this->decisions([...self::DECISIONS, 'document_accepted']);
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE restaurant_halal_decisions ADD CONSTRAINT halal_document_acceptance_check CHECK (
                decision <> 'document_accepted' OR (source_reference IS NOT NULL AND review_policy_version IS NOT NULL
                AND reassess_by IS NOT NULL AND issuer_verification_epoch IS NOT NULL
                AND reviewed_document_sha256 IS NOT NULL AND review_checks IS NOT NULL)
            )");
        }
    }

    public function down(): void
    {
        if (DB::table('restaurant_halal_decisions')->where('decision', 'document_accepted')->exists()
            || DB::table('restaurant_halal_decisions')->whereNotNull('review_checks')->exists()
            || DB::table('halal_issuers')->whereNotNull('abbreviation')->exists()) {
            throw new RuntimeException('Refusing to remove administrative review or issuer reference history.');
        }
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE restaurant_halal_decisions DROP CONSTRAINT halal_document_acceptance_check');
        }
        $this->decisions(self::DECISIONS);
        Schema::table('restaurant_halal_decisions', function (Blueprint $table) {
            $table->dropColumn(['review_checks', 'reviewed_document_sha256']);
        });
        Schema::table('halal_issuers', fn (Blueprint $table) => $table->dropColumn('abbreviation'));
    }

    /** @param list<string> $values */
    private function decisions(array $values): void
    {
        if (DB::getDriverName() === 'pgsql') {
            // Laravel enums use a varchar CHECK, not a native PostgreSQL enum.
            DB::statement('ALTER TABLE restaurant_halal_decisions DROP CONSTRAINT restaurant_halal_decisions_decision_check');
            $allowed = implode(', ', array_map(fn (string $value) => "'".$value."'", $values));
            DB::statement('ALTER TABLE restaurant_halal_decisions ADD CONSTRAINT restaurant_halal_decisions_decision_check CHECK (decision IN ('.$allowed.'))');
        } else {
            // SQLite rebuilds this table while preserving its data and indexes.
            Schema::table('restaurant_halal_decisions', fn (Blueprint $table) => $table->enum('decision', $values)->change());
        }
    }
};

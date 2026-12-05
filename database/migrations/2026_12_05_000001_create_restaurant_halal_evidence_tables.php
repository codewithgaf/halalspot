<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurant_halal_evidence', function (Blueprint $table) {
            $table->id();
            $table->foreignId('place_id')->constrained('places')->restrictOnDelete();
            $table->foreignId('submitted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('kind', ['certification', 'declaration']);
            $table->string('source', 1000);
            $table->string('issuer_key', 100)->nullable();
            $table->string('certificate_reference', 255)->nullable();
            $table->date('issued_on')->nullable();
            $table->json('declaration_details')->nullable();
            $table->string('branch_scope', 1000);
            $table->string('declarant_name', 255)->nullable();
            $table->string('declarant_capacity', 255)->nullable();
            $table->date('declared_on')->nullable();
            $table->date('valid_from');
            $table->date('valid_until');
            $table->char('scope_fingerprint', 64);
            $table->string('document_path');
            $table->string('document_mime', 50);
            $table->unsignedInteger('document_size');
            $table->char('document_sha256', 64);
            $table->string('intake_policy_version', 100);
            $table->timestampTz('submitted_at');
            $table->index(['place_id', 'submitted_at']);
        });

        Schema::create('restaurant_halal_decisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('evidence_id')->constrained('restaurant_halal_evidence')->restrictOnDelete();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('decision', ['approved', 'rejected', 'correction_requested', 'suspended', 'revoked', 'withdrawn', 'invalidated']);
            $table->text('reason');
            $table->string('source_reference', 1000)->nullable();
            $table->string('review_policy_version', 100)->nullable();
            $table->date('reassess_by')->nullable();
            $table->timestampTz('decided_at');
            $table->index(['evidence_id', 'id']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE restaurant_halal_evidence ADD CONSTRAINT halal_evidence_dates_check CHECK (valid_until >= valid_from)');
            DB::statement("ALTER TABLE restaurant_halal_evidence ADD CONSTRAINT halal_evidence_kind_fields_check CHECK (
                (kind = 'certification' AND issuer_key IS NOT NULL AND certificate_reference IS NOT NULL)
                OR (kind = 'declaration' AND declarant_name IS NOT NULL AND declarant_capacity IS NOT NULL AND declared_on IS NOT NULL)
            )");
            DB::statement("ALTER TABLE restaurant_halal_evidence ADD CONSTRAINT halal_evidence_document_check CHECK (
                document_size BETWEEN 1 AND 5242880 AND document_mime IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
            )");
            DB::statement("ALTER TABLE restaurant_halal_decisions ADD CONSTRAINT halal_decision_approval_check CHECK (
                decision <> 'approved' OR (source_reference IS NOT NULL AND review_policy_version IS NOT NULL AND reassess_by IS NOT NULL)
            )");
        }
    }

    public function down(): void
    {
        // Preserve private records and audit history; use an approved recovery plan.
        if (DB::table('restaurant_halal_evidence')->exists() || DB::table('restaurant_halal_decisions')->exists()) {
            throw new RuntimeException('Refusing to remove populated halal evidence or decision tables.');
        }

        Schema::dropIfExists('restaurant_halal_decisions');
        Schema::dropIfExists('restaurant_halal_evidence');
    }
};

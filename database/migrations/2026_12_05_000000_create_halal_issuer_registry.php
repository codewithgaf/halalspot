<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('halal_issuers', function (Blueprint $table) {
            $table->id();
            $table->string('key', 100)->unique();
            $table->string('name');
            $table->enum('status', ['pending', 'active', 'suspended', 'inactive'])->default('pending');
            $table->string('accreditation_reference')->nullable();
            $table->string('accreditation_source', 1000)->nullable();
            $table->string('verification_source', 1000)->nullable();
            $table->text('certification_scope')->nullable();
            $table->date('valid_from')->nullable();
            $table->date('valid_until')->nullable();
            $table->date('verified_on')->nullable();
            $table->date('reassess_by')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('revision')->default(0);
            $table->timestampsTz();
        });
        Schema::create('halal_issuer_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('issuer_id')->constrained('halal_issuers')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('previous_status', 20);
            $table->string('new_status', 20);
            $table->text('reason');
            $table->json('assessment');
            $table->timestampTz('created_at');
            $table->index(['issuer_id', 'id']);
        });
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE halal_issuers ADD CONSTRAINT halal_issuer_active_check CHECK (
                status <> 'active' OR (accreditation_reference IS NOT NULL AND accreditation_source IS NOT NULL
                AND verification_source IS NOT NULL AND certification_scope IS NOT NULL AND valid_from IS NOT NULL
                AND valid_until IS NOT NULL AND verified_on IS NOT NULL AND reassess_by IS NOT NULL
                AND valid_until >= valid_from AND reassess_by >= verified_on AND reassess_by <= verified_on + 179)
            )");
        }
    }

    public function down(): void
    {
        if (DB::table('halal_issuers')->exists() || DB::table('halal_issuer_audits')->exists()) {
            throw new RuntimeException('Refusing to remove populated issuer registry or audit tables.');
        }
        Schema::dropIfExists('halal_issuer_audits');
        Schema::dropIfExists('halal_issuers');
    }
};

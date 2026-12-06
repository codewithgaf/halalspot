<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('places', function (Blueprint $table) {
            $table->char('locality_code', 10)->nullable()->index();
            $table->char('trust_scope_fingerprint', 64)->nullable();
            $table->unsignedInteger('lifecycle_revision')->default(0);
        });
        Schema::create('place_geographic_verifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('place_id')->constrained('places')->restrictOnDelete();
            $table->char('scope_fingerprint', 64);
            $table->char('locality_code', 10);
            $table->string('source_key', 100);
            $table->string('source_version', 100);
            $table->string('source_reference', 1000);
            $table->boolean('is_synthetic')->default(false);
            $table->timestampTz('verified_at');
            $table->timestampTz('expires_at');
            $table->index(['place_id', 'scope_fingerprint']);
        });
        Schema::create('place_lifecycle_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('place_id')->constrained('places')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 20);
            $table->string('previous_status', 20);
            $table->string('new_status', 20);
            $table->string('reason', 1000);
            $table->unsignedInteger('revision');
            $table->timestampTz('created_at');
            $table->index(['place_id', 'id']);
        });
    }

    public function down(): void
    {
        if (DB::table('place_geographic_verifications')->exists() || DB::table('place_lifecycle_audits')->exists()
            || DB::table('places')->whereNotNull('locality_code')->orWhereNotNull('trust_scope_fingerprint')->orWhere('lifecycle_revision', '>', 0)->exists()) {
            throw new RuntimeException('Refusing to remove populated geographic verification or lifecycle history.');
        }
        Schema::dropIfExists('place_lifecycle_audits');
        Schema::dropIfExists('place_geographic_verifications');
        Schema::table('places', fn (Blueprint $table) => $table->dropColumn(['locality_code', 'trust_scope_fingerprint', 'lifecycle_revision']));
    }
};

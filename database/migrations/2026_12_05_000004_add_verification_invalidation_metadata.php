<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('place_geographic_verifications', function (Blueprint $table) {
            $table->timestampTz('invalidated_at')->nullable();
            $table->foreignId('invalidated_by')->nullable()->constrained('users')->nullOnDelete();
        });
        Schema::table('halal_issuers', function (Blueprint $table) {
            $table->unsignedInteger('verification_epoch')->default(0);
        });
        Schema::table('restaurant_halal_decisions', function (Blueprint $table) {
            // Zero pairs existing approvals with the pre-checkpoint issuer baseline.
            // Only current approved certification decisions use this comparison.
            $table->unsignedInteger('issuer_verification_epoch')->nullable()->default(0);
        });
    }

    public function down(): void
    {
        if (DB::table('place_geographic_verifications')->whereNotNull('invalidated_at')->exists()
            || DB::table('halal_issuers')->where('verification_epoch', '>', 0)->exists()
            || DB::table('restaurant_halal_decisions')->where('issuer_verification_epoch', '>', 0)->exists()) {
            throw new RuntimeException('Refusing to remove recorded verification invalidation history.');
        }
        Schema::table('restaurant_halal_decisions', fn (Blueprint $table) => $table->dropColumn('issuer_verification_epoch'));
        Schema::table('halal_issuers', fn (Blueprint $table) => $table->dropColumn('verification_epoch'));
        Schema::table('place_geographic_verifications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('invalidated_by');
            $table->dropColumn('invalidated_at');
        });
    }
};

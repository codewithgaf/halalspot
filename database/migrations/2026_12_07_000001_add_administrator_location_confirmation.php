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
            $table->foreignId('confirmed_by')->nullable()->constrained('users')->restrictOnDelete();
            $table->string('confirmation_method', 50)->nullable();
            $table->string('confirmation_decision', 20)->nullable();
            $table->json('location_snapshot')->nullable();
        });
        DB::table('permissions')->insertOrIgnore([
            'name' => 'places.confirm-location', 'guard_name' => 'web',
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        if (DB::table('place_geographic_verifications')->where('source_key', 'administrator-location')
            ->orWhereNotNull('confirmed_by')->orWhereNotNull('confirmation_method')
            ->orWhereNotNull('confirmation_decision')->orWhereNotNull('location_snapshot')->exists()) {
            throw new RuntimeException('Refusing to remove administrator location confirmation history.');
        }
        Schema::table('place_geographic_verifications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('confirmed_by');
            $table->dropColumn(['confirmation_method', 'confirmation_decision', 'location_snapshot']);
        });
        // Keep permission definitions: rollback must not remove possible assignments.
    }
};

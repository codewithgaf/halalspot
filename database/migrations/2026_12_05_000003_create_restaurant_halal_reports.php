<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurant_halal_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('place_id')->constrained('places')->restrictOnDelete();
            $table->enum('category', ['certificate_concern', 'declaration_concern', 'incorrect_information', 'other']);
            $table->text('description');
            $table->char('fingerprint', 64);
            $table->date('dedupe_day');
            $table->enum('status', ['open', 'reviewing', 'resolved', 'dismissed'])->default('open');
            $table->unsignedInteger('revision')->default(0);
            $table->string('policy_version', 100);
            $table->timestampTz('resolved_at')->nullable();
            $table->timestampsTz();
            $table->unique(['place_id', 'fingerprint', 'dedupe_day'], 'halal_reports_daily_duplicate_unique');
            $table->index(['status', 'created_at']);
        });
        Schema::create('restaurant_halal_report_decisions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('report_id')->constrained('restaurant_halal_reports')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('previous_status', 20);
            $table->string('new_status', 20);
            $table->text('reason');
            $table->timestampTz('created_at');
            $table->index(['report_id', 'id']);
        });
        Schema::table('restaurant_halal_decisions', fn (Blueprint $table) => $table->index(['decision', 'reassess_by'], 'halal_decisions_renewal_index'));
    }

    public function down(): void
    {
        if (DB::table('restaurant_halal_reports')->exists() || DB::table('restaurant_halal_report_decisions')->exists()) {
            throw new RuntimeException('Refusing to remove populated report or decision history.');
        }
        Schema::dropIfExists('restaurant_halal_report_decisions');
        Schema::dropIfExists('restaurant_halal_reports');
        Schema::table('restaurant_halal_decisions', fn (Blueprint $table) => $table->dropIndex('halal_decisions_renewal_index'));
    }
};

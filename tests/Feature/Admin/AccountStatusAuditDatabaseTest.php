<?php

use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

it('creates the account status audit table', function () {
    expect(Schema::hasTable('account_status_audits'))->toBeTrue();

    expect(Schema::hasColumns('account_status_audits', [
        'id',
        'target_user_id',
        'actor_user_id',
        'previous_status',
        'new_status',
        'reason',
        'created_at',
        'updated_at',
    ]))->toBeTrue();
});

it('rejects audit records referencing nonexistent accounts', function () {
    expect(fn () => DB::table(
        'account_status_audits'
    )->insert([
        'target_user_id' => 999999,
        'actor_user_id' => 999998,
        'previous_status' => 'active',
        'new_status' => 'suspended',
        'reason' => 'Repeated violations of community guidelines.',
        'created_at' => now(),
        'updated_at' => now(),
    ]))->toThrow(QueryException::class);
});

it('allows account deletion when status audit history exists', function () {
    $actor = User::factory()->create();
    $target = User::factory()->create();

    DB::table(
        'account_status_audits'
    )->insert([
        'target_user_id' => $target->id,
        'actor_user_id' => $actor->id,
        'previous_status' => 'active',
        'new_status' => 'suspended',
        'reason' => 'Repeated violations of community guidelines.',
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $target->delete();

    expect(
        User::query()->find($target->id)
    )->toBeNull();

    expect(
        DB::table(
            'account_status_audits'
        )->count()
    )->toBe(1);

    $audit = DB::table(
        'account_status_audits'
    )->first();

    expect($audit)->not->toBeNull();
    expect($audit->target_user_id)->toBeNull();
    expect($audit->previous_status)->toBe('active');
    expect($audit->new_status)->toBe('suspended');
});

<?php

use App\Models\User;
use App\Services\Admin\AccountStatusService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

function loginAccountStatusAdminWithMfa(User $admin): void
{
    $test = test();

    app(EnableTwoFactorAuthentication::class)($admin);

    $admin->forceFill([
        'two_factor_confirmed_at' => now(),
    ])->save();

    $test->post('/login', [
        'email' => $admin->email,
        'password' => 'password',
    ])->assertRedirect('/two-factor-challenge');

    $secret = Fortify::currentEncrypter()
        ->decrypt($admin->fresh()->two_factor_secret);

    $code = app(Google2FA::class)
        ->getCurrentOtp($secret);

    $test->post('/two-factor-challenge', [
        'code' => $code,
    ])->assertRedirect();

    $test->assertAuthenticatedAs($admin);
}

it('does not allow guests to suspend an account', function () {
    $target = User::factory()->create();

    $this->patch("/admin/users/{$target->id}/suspend", [
        'reason' => 'Violation of community guidelines.',
    ])->assertRedirect(route('login'));

    expect($target->fresh()->account_status)->toBe('active');
});

it('does not allow ordinary users to suspend accounts', function () {
    $actor = User::factory()->create();
    $actor->assignRole('user');

    $target = User::factory()->create();

    $this->actingAs($actor)
        ->patch("/admin/users/{$target->id}/suspend", [
            'reason' => 'Violation of community guidelines.',
        ])
        ->assertForbidden();

    expect($target->fresh()->account_status)->toBe('active');
});

it('does not allow administrators without MFA assurance to suspend accounts', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $target = User::factory()->create();

    $this->actingAs($admin)
        ->patch("/admin/users/{$target->id}/suspend", [
            'reason' => 'Violation of community guidelines.',
        ])
        ->assertForbidden();

    expect($target->fresh()->account_status)->toBe('active');
});

it('allows an MFA-authenticated administrator to suspend a member with an audit record', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    loginAccountStatusAdminWithMfa($admin);

    // Act: Suspend the member.
    $reason = 'Repeated violations of community guidelines.';

    $this->patch(route('admin.users.suspend', $member), [
        'reason' => $reason,
    ])->assertRedirect(route('admin.users.show', $member));

    // Assert: Account status changed.
    expect($member->fresh()->account_status)
        ->toBe('suspended');

    // Assert: An audit record was created.
    $this->assertDatabaseHas('account_status_audits', [
        'actor_user_id' => $admin->id,
        'target_user_id' => $member->id,
        'previous_status' => 'active',
        'new_status' => 'suspended',
        'reason' => $reason,
    ]);

    expect(DB::table('account_status_audits')->count())
        ->toBe(1);
});

it('rejects whitespace-only suspension reasons', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    loginAccountStatusAdminWithMfa($admin);

    $this->patch(route('admin.users.suspend', $member), [
        'reason' => str_repeat(' ', 20),
    ])->assertSessionHasErrors('reason');

    expect($member->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('prevents administrators from suspending themselves', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    loginAccountStatusAdminWithMfa($admin);

    $this->patch(route('admin.users.suspend', $admin), [
        'reason' => 'Attempted self-suspension should be rejected.',
    ])->assertForbidden();

    expect($admin->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('prevents administrators from suspending other administrators', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $targetAdmin = User::factory()->create();
    $targetAdmin->assignRole('administrator');

    loginAccountStatusAdminWithMfa($admin);

    $this->patch(route('admin.users.suspend', $targetAdmin), [
        'reason' => 'Attempted suspension of another administrator.',
    ])->assertForbidden();

    expect($targetAdmin->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('rejects duplicate suspension without creating another audit', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    loginAccountStatusAdminWithMfa($admin);

    $reason = 'Repeated violations of community guidelines.';

    // First request: success.
    $this->patch(route('admin.users.suspend', $member), [
        'reason' => $reason,
    ])->assertRedirect(route('admin.users.show', $member));

    // Second request: account is already suspended.
    $this->patch(route('admin.users.suspend', $member), [
        'reason' => $reason,
    ])->assertStatus(409);

    // Account stays suspended.
    expect($member->fresh()->account_status)
        ->toBe('suspended');

    // Exactly one successful status change was recorded.
    $this->assertDatabaseCount('account_status_audits', 1);

    $this->assertDatabaseHas('account_status_audits', [
        'target_user_id' => $member->id,
        'actor_user_id' => $admin->id,
        'previous_status' => 'active',
        'new_status' => 'suspended',
    ]);
});

it('rolls back suspension if the audit insert fails', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped('Requires PostgreSQL VARCHAR length enforcement.');
    }
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    $service = app(AccountStatusService::class);

    // The audit reason column is VARCHAR(500), but the
    // service itself does not perform HTTP validation.
    // PostgreSQL rejects this oversized value on INSERT.
    $reason = str_repeat('A', 501);

    expect(fn () => $service->suspend(
        actor: $admin,
        target: $member,
        reason: $reason
    ))->toThrow(QueryException::class);

    expect($member->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('allows an MFA-authenticated administrator to reactivate a suspended member with an audit record', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create([
        'account_status' => 'suspended',
    ]);
    $member->assignRole('user');

    loginAccountStatusAdminWithMfa($admin);

    $reason = 'Appeal reviewed and account access approved.';

    $this->patch("/admin/users/{$member->id}/reactivate", [
        'reason' => $reason,
    ])->assertRedirect(route('admin.users.show', $member));

    expect($member->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseHas('account_status_audits', [
        'actor_user_id' => $admin->id,
        'target_user_id' => $member->id,
        'previous_status' => 'suspended',
        'new_status' => 'active',
        'reason' => $reason,
    ]);

    $this->assertDatabaseCount('account_status_audits', 1);
});

it('rejects duplicate reactivation without creating another audit', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create([
        'account_status' => 'suspended',
    ]);
    $member->assignRole('user');

    loginAccountStatusAdminWithMfa($admin);

    $reason = 'Account appeal reviewed and approved.';

    // First reactivation succeeds.
    $this->patch(route('admin.users.reactivate', $member), [
        'reason' => $reason,
    ])->assertRedirect(route('admin.users.show', $member));

    // Repeated reactivation conflicts with the current state.
    $this->patch(route('admin.users.reactivate', $member), [
        'reason' => $reason,
    ])->assertStatus(409);

    expect($member->fresh()->account_status)
        ->toBe('active');

    $this->assertDatabaseCount('account_status_audits', 1);

    $this->assertDatabaseHas('account_status_audits', [
        'actor_user_id' => $admin->id,
        'target_user_id' => $member->id,
        'previous_status' => 'suspended',
        'new_status' => 'active',
        'reason' => $reason,
    ]);
});

it('does not allow ordinary users to reactivate accounts', function () {
    $actor = User::factory()->create();
    $actor->assignRole('user');

    $target = User::factory()->create([
        'account_status' => 'suspended',
    ]);
    $target->assignRole('user');

    $this->actingAs($actor)
        ->patch(route('admin.users.reactivate', $target), [
            'reason' => 'Attempted unauthorized account reactivation.',
        ])
        ->assertForbidden();

    expect($target->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('does not allow administrators without MFA assurance to reactivate accounts', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create([
        'account_status' => 'suspended',
    ]);
    $member->assignRole('user');

    // Authenticate without completing the Fortify MFA challenge.
    $this->actingAs($admin)
        ->patch(route('admin.users.reactivate', $member), [
            'reason' => 'Attempted reactivation without MFA assurance.',
        ])
        ->assertForbidden();

    expect($member->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('does not allow guests to reactivate accounts', function () {
    $member = User::factory()->create([
        'account_status' => 'suspended',
    ]);
    $member->assignRole('user');

    $this->patch(route('admin.users.reactivate', $member), [
        'reason' => 'Attempted guest account reactivation.',
    ])->assertRedirect(route('login'));

    expect($member->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('prevents administrators from reactivating other administrators', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $targetAdmin = User::factory()->create();
    $targetAdmin->assignRole('administrator');

    $targetAdmin->forceFill([
        'account_status' => 'suspended',
    ])->save();

    loginAccountStatusAdminWithMfa($admin);

    $this->patch(route('admin.users.reactivate', $targetAdmin), [
        'reason' => 'Attempted reactivation of another administrator.',
    ])->assertForbidden();

    expect($targetAdmin->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('rejects whitespace-only reactivation reasons', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    $member->forceFill([
        'account_status' => 'suspended',
    ])->save();

    loginAccountStatusAdminWithMfa($admin);

    $this->patch(route('admin.users.reactivate', $member), [
        'reason' => str_repeat(' ', 20),
    ])->assertSessionHasErrors('reason');

    expect($member->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('rolls back reactivation if the audit insert fails', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Requires PostgreSQL VARCHAR length enforcement.'
        );
    }

    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $member = User::factory()->create();
    $member->assignRole('user');

    $member->forceFill([
        'account_status' => 'suspended',
    ])->save();

    $service = app(AccountStatusService::class);

    // PostgreSQL rejects strings longer than VARCHAR(500).
    // This triggers an audit failure after the status update.
    $reason = str_repeat('A', 501);

    expect(fn () => $service->reactivate(
        actor: $admin,
        target: $member,
        reason: $reason
    ))->toThrow(QueryException::class);

    // Transaction rollback must preserve suspension.
    expect($member->fresh()->account_status)
        ->toBe('suspended');

    $this->assertDatabaseCount('account_status_audits', 0);
});

it('allows an MFA-authenticated administrator to suspend and reactivate a moderator', function () {
    $admin = User::factory()->create();
    $admin->assignRole('administrator');

    $moderator = User::factory()->create();
    $moderator->assignRole('moderator');

    loginAccountStatusAdminWithMfa($admin);

    // Suspend the moderator.
    $this->patch(route('admin.users.suspend', $moderator), [
        'reason' => 'Temporary suspension pending investigation.',
    ])->assertRedirect(route('admin.users.show', $moderator));

    expect($moderator->fresh()->account_status)
        ->toBe('suspended');

    // Reactivate the moderator.
    $this->patch(route('admin.users.reactivate', $moderator), [
        'reason' => 'Investigation completed and access restored.',
    ])->assertRedirect(route('admin.users.show', $moderator));

    expect($moderator->fresh()->account_status)
        ->toBe('active');

    // Both status transitions must be audited.
    $this->assertDatabaseCount('account_status_audits', 2);

    $this->assertDatabaseHas('account_status_audits', [
        'actor_user_id' => $admin->id,
        'target_user_id' => $moderator->id,
        'previous_status' => 'active',
        'new_status' => 'suspended',
    ]);

    $this->assertDatabaseHas('account_status_audits', [
        'actor_user_id' => $admin->id,
        'target_user_id' => $moderator->id,
        'previous_status' => 'suspended',
        'new_status' => 'active',
    ]);
});

<?php

namespace App\Services\Admin;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class AccountStatusService
{
    public function suspend(User $actor, User $target, string $reason): void
    {
        $this->changeStatus(
            actor: $actor,
            target: $target,
            reason: $reason,
            expectedStatus: 'active',
            newStatus: 'suspended',
        );
    }

    public function reactivate(User $actor, User $target, string $reason): void
    {
        $this->changeStatus(
            actor: $actor,
            target: $target,
            reason: $reason,
            expectedStatus: 'suspended',
            newStatus: 'active',
        );
    }

    private function changeStatus(User $actor, User $target, string $reason, string $expectedStatus, string $newStatus): void
    {
        DB::transaction(function () use (
            $actor,
            $target,
            $reason,
            $expectedStatus,
            $newStatus
        ): void {
            // Lock the current account state.
            $account = User::query()
                ->lockForUpdate()
                ->findOrFail($target->id);

            // Protect Administrator accounts.
            abort_if($actor->id === $account->id, 403);
            abort_if($account->hasRole('administrator'), 403);

            // Reject invalid or duplicate transitions.
            abort_unless(
                $account->account_status === $expectedStatus,
                409
            );

            // Update the account.
            $account->forceFill([
                'account_status' => $newStatus,
            ])->save();

            // Record the successful transition atomically.
            $timestamp = now();

            DB::table('account_status_audits')->insert([
                'actor_user_id' => $actor->id,
                'target_user_id' => $account->id,
                'previous_status' => $expectedStatus,
                'new_status' => $newStatus,
                'reason' => $reason,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ]);
        });
    }
}

<?php

namespace App\Policies;

use App\Models\User;

class HalalIssuerPolicy
{
    public function manageReference(User $user): bool
    {
        return $this->manage($user) || ($user->account_status === 'active'
            && $user->hasRole('administrator') && $user->can('halal-issuers.manage-reference'));
    }

    public function manage(User $user): bool
    {
        return $user->account_status === 'active'
            && $user->hasRole('administrator')
            && $user->can('certification-issuers.manage');
    }
}

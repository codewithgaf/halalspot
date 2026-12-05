<?php

namespace App\Policies;

use App\Models\User;

class HalalIssuerPolicy
{
    public function manage(User $user): bool
    {
        return $user->account_status === 'active'
            && $user->hasRole('administrator')
            && $user->can('certification-issuers.manage');
    }
}

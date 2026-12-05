<?php

namespace App\Policies;

use App\Models\Place;
use App\Models\User;
use App\Services\Places\PublicRestaurantEligibility;

class PlacePolicy
{
    public function viewAny(?User $user): bool
    {
        return true;
    }

    public function view(?User $user, Place $place): bool
    {
        if (app(PublicRestaurantEligibility::class)->eligible($place)) {
            return true;
        }

        return $user?->can('places.update') ?? false;
    }

    public function create(User $user): bool
    {
        return $user->can('places.create');
    }

    public function update(User $user, Place $place): bool
    {
        return $user->can('places.update');
    }

    public function publish(User $user, Place $place): bool
    {
        return $user->account_status === 'active' && $user->can('places.publish');
    }

    public function submitHalalEvidence(User $user, Place $place): bool
    {
        return $user->account_status === 'active'
            && $user->hasRole('administrator')
            && $user->can('places.update');
    }

    public function reviewHalalEvidence(User $user, Place $place): bool
    {
        return $user->account_status === 'active'
            && $user->hasRole('administrator')
            && $user->can('certifications.verify');
    }

    public function viewHalalEvidence(User $user, Place $place): bool
    {
        return $this->submitHalalEvidence($user, $place)
            || $this->reviewHalalEvidence($user, $place);
    }

    public function reviewReports(User $user): bool
    {
        return $user->account_status === 'active' && $user->hasRole('administrator') && $user->can('reports.moderate');
    }

    public function delete(User $user, Place $place): bool
    {
        return false;
    }
}

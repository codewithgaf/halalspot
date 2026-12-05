<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class RestaurantLifecycle
{
    public function transition(User $actor, Place $place, string $action, int $expectedRevision, string $reason): Place
    {
        Gate::forUser($actor)->authorize('publish', $place);

        return DB::transaction(function () use ($actor, $place, $action, $expectedRevision, $reason): Place {
            $current = Place::query()->restaurants()->whereKey($place->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('publish', $current);
            abort_unless($current->lifecycle_revision === $expectedRevision, 409, 'Restaurant changed. Reload before continuing.');
            if ($action === 'publish') {
                return app(PublishPlace::class)->publish($actor, $current, $reason);
            }
            $next = match ([$current->publication_status, $action]) {
                ['published', 'unpublish'] => 'draft',
                ['draft', 'archive'], ['published', 'archive'] => 'archived',
                ['archived', 'restore'] => 'draft',
                default => null,
            };
            abort_if($next === null, 409, 'This publication transition is no longer available.');
            $previous = $current->publication_status;
            $current->publication_status = $next;
            $current->lifecycle_revision++;
            // Keep publication history. A subsequent draft publication gets its own timestamp.
            $current->save();
            $this->audit($actor, $current, $action, $previous, $reason);

            return $current;
        });
    }

    public function audit(User $actor, Place $place, string $action, string $previous, string $reason): void
    {
        DB::table('place_lifecycle_audits')->insert([
            'place_id' => $place->id, 'actor_id' => $actor->id, 'action' => $action,
            'previous_status' => $previous, 'new_status' => $place->publication_status,
            'reason' => $reason, 'revision' => $place->lifecycle_revision, 'created_at' => now('UTC'),
        ]);
    }
}

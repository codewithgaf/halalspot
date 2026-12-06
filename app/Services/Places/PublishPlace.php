<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class PublishPlace
{
    public function publish(User $actor, Place $place, string $reason = 'Explicit authorized restaurant publication.'): Place
    {
        Gate::forUser($actor)->authorize('publish', $place);

        return DB::transaction(function () use ($place, $actor, $reason): Place {
            // Use the latest persisted state.
            $place = Place::query()
                ->whereKey($place->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            // This service publishes restaurants only.
            // Check the freshly locked database record.
            if ($place->place_type !== Place::TYPE_RESTAURANT) {
                throw ValidationException::withMessages([
                    'place_type' => 'Only restaurants can be published through this workflow.',
                ]);
            }

            // Archived places require a separate restoration workflow.
            if (! in_array($place->publication_status, ['draft', 'published'], true)) {
                throw ValidationException::withMessages([
                    'publication_status' => 'Only draft places can be published.',
                ]);
            }

            Gate::forUser($actor->fresh())->authorize('publish', $place);
            $errors = app(PublicationReadiness::class)->errors($place, true);
            if ($errors !== []) {
                throw ValidationException::withMessages($errors);
            }
            if ($place->publication_status === 'published') {
                return $place;
            }

            $place->publication_status = 'published';
            $place->published_at = now();
            $place->lifecycle_revision++;
            $place->save();
            app(RestaurantLifecycle::class)->audit($actor, $place, 'publish', 'draft', $reason);

            return $place->refresh();
        });
    }
}

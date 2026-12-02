<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreRestaurantPhotosRequest;
use App\Models\Place;
use App\Models\PlacePhoto;
use App\Services\RestaurantPhotoStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class RestaurantPhotoController extends Controller
{
    public function store(
        StoreRestaurantPhotosRequest $request,
        Place $place,
        RestaurantPhotoStorage $storage
    ): RedirectResponse {
        $photos = $request->file('photos');

        if (! is_array($photos)) {
            throw new RuntimeException(
                'Validated restaurant photos are missing.'
            );
        }

        $storedPaths = [];

        try {
            DB::transaction(function () use (
                $place,
                $photos,
                $storage,
                &$storedPaths
            ): void {
                // Lock the restaurant to serialize photo changes.
                $draft = Place::query()
                    ->restaurants()
                    ->whereKey($place->getKey())
                    ->lockForUpdate()
                    ->firstOrFail();

                abort_unless(
                    $draft->publication_status === 'draft',
                    409,
                    'Only restaurant drafts can be edited.'
                );

                $existingCount = $draft->photos()->count();

                $lastPosition = (int) (
                    $draft->photos()->max('position') ?? 0
                );

                $newCount = count($photos);

                // Protect the five-photo capacity limit.
                if (
                    $existingCount + $newCount > 5
                    || $lastPosition + $newCount > 5
                ) {
                    throw ValidationException::withMessages([
                        'photos' => 'A restaurant can have at most five photos.',
                    ]);
                }

                $hasCover = $draft->photos()
                    ->where('is_cover', true)
                    ->exists();

                foreach ($photos as $index => $photo) {

                    $path = $storage->store(
                        $photo,
                        (int) $draft->getKey()
                    );

                    // Track new files for failure cleanup.
                    $storedPaths[] = $path;

                    $draft->photos()->create([
                        'path' => $path,
                        'position' => $lastPosition + $index + 1,
                        'is_cover' => ! $hasCover && $index === 0,
                    ]);
                }
            });
        } catch (Throwable $exception) {
            // Database rollback cannot undo filesystem writes.
            if ($storedPaths !== []) {
                Storage::disk('local')->delete($storedPaths);
            }

            throw $exception;
        }

        return redirect()->route(
            'admin.restaurants.edit',
            $place
        );
    }

    public function destroy(
        Place $place,
        PlacePhoto $photo
    ): RedirectResponse {
        $path = DB::transaction(function () use ($place, $photo): string {
            $draft = Place::query()
                ->restaurants()
                ->whereKey($place->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            Gate::authorize('update', $draft);

            abort_unless(
                $draft->publication_status === 'draft',
                409
            );

            // Prevent deleting another restaurant's photo.
            $target = $draft->photos()
                ->whereKey($photo->getKey())
                ->firstOrFail();

            $path = (string) $target->path;
            $wasCover = $target->is_cover;

            $target->delete();

            // Reassign contiguous positions, starting at 1.
            $remaining = $draft->photos()
                ->orderBy('position')
                ->get();

            foreach ($remaining as $index => $remainingPhoto) {
                $changes = [];

                if ($remainingPhoto->position !== $index + 1) {
                    $changes['position'] = $index + 1;
                }

                // If the cover was removed, promote the first
                // remaining photo.
                if ($wasCover && $index === 0) {
                    $changes['is_cover'] = true;
                }

                if ($changes !== []) {
                    $remainingPhoto->update($changes);
                }
            }

            return $path;
        });

        // Database changes succeeded. Clean up the private file.
        $prefix = "restaurant-photos/{$place->getKey()}/";
        $filename = str_starts_with($path, $prefix)
            ? substr($path, strlen($prefix))
            : '';

        if (
            $filename === '' ||
            str_contains($filename, '/') ||
            str_contains($filename, '\\') ||
            str_contains($filename, '..')
        ) {
            Log::warning('Skipped unsafe restaurant photo cleanup path.', [
                'restaurant_id' => $place->getKey(),
                'photo_id' => $photo->getKey(),
            ]);

            return to_route('admin.restaurants.edit', $place);
        }

        try {
            if (! Storage::disk('local')->delete($path)) {
                Log::warning('Restaurant photo file cleanup failed.', [
                    'restaurant_id' => $place->getKey(),
                    'photo_id' => $photo->getKey(),
                ]);
            }
        } catch (Throwable $exception) {
            report($exception);
        }

        return to_route('admin.restaurants.edit', $place);
    }

    public function setCover(Request $request, Place $place, PlacePhoto $photo): RedirectResponse
    {
        // Only restaurants can use this endpoint.
        abort_unless(
            $place->place_type === Place::TYPE_RESTAURANT,
            404
        );

        // Enforce the existing Laravel authorization policy.
        abort_unless(
            $request->user()?->can('update', $place) ?? false,
            403
        );

        DB::transaction(function () use ($place, $photo): void {
            // Serialize photo changes for the same restaurant.
            $draft = Place::query()
                ->restaurants()
                ->whereKey($place->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless(
                $draft->publication_status === 'draft',
                409,
                'Only restaurant drafts can be edited.'
            );

            // Reject photo IDs belonging to another restaurant.
            $selectedPhoto = $draft->photos()
                ->whereKey($photo->getKey())
                ->firstOrFail();

            // Clear the current cover FIRST.
            PlacePhoto::query()
                ->where('place_id', $draft->id)
                ->where('is_cover', true)
                ->update(['is_cover' => false]);

            // Promote the selected photo.
            $selectedPhoto->update([
                'is_cover' => true,
            ]);
        });

        return redirect()->route(
            'admin.restaurants.edit',
            $place
        );
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreRestaurantPhotosRequest;
use App\Models\Place;
use App\Services\RestaurantPhotoStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class UploadRestaurantPhotosController extends Controller
{
    public function __invoke(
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
                // Serialize photo modifications for this restaurant.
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

                // Enforce the total capacity inside the transaction.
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
                    // Store the image on the private local disk.
                    $path = $storage->store(
                        $photo,
                        (int) $draft->getKey()
                    );

                    // Record paths for cleanup if any later step fails.
                    $storedPaths[] = $path;

                    $draft->photos()->create([
                        'path' => $path,
                        'position' => $lastPosition + $index + 1,
                        'is_cover' => ! $hasCover && $index === 0,
                    ]);
                }
            });
        } catch (Throwable $exception) {
            // A database rollback does not remove stored files.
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
}

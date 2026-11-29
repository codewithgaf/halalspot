<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreRestaurantDraftRequest;
use App\Http\Requests\Admin\UpdateRestaurantDraftRequest;
use App\Models\Place;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RestaurantDraftController extends Controller
{
    public function store(StoreRestaurantDraftRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $slug = Str::slug($validated['name']);

        if ($slug === '' || Place::query()->where('slug', $slug)->exists()) {
            throw ValidationException::withMessages([
                'name' => 'Please provide a restaurant name with a unique, valid slug.',
            ]);
        }

        $place = new Place;

        $place->name = $validated['name'];
        $place->city = $validated['city'];
        $place->slug = $slug;
        $place->country_code = 'PH';

        // Optional restaurant details.
        $place->description = $validated['description'] ?? null;
        $place->address = $validated['address'] ?? null;
        $place->province = $validated['province'] ?? null;

        // Coordinates must be supplied together.
        $place->latitude = $validated['latitude'] ?? null;
        $place->longitude = $validated['longitude'] ?? null;

        // Never trust request input for these fields.
        $place->place_type = Place::TYPE_RESTAURANT;
        $place->publication_status = 'draft';
        $place->published_at = null;

        try {
            DB::transaction(function () use ($place): void {
                $place->save();
            });
        } catch (UniqueConstraintViolationException $exception) {
            // PostgreSQL identifies unique violations using SQLSTATE 23505.
            $isPostgresSlugConflict =
                $exception->getConnectionName() === 'pgsql'
                && (string) $exception->getCode() === '23505'
                && str_contains(
                    $exception->getMessage(),
                    '"places_slug_unique"'
                );

            // SQLite identifies the violated unique column in its message.
            $isSqliteSlugConflict =
                $exception->getConnectionName() === 'sqlite'
                && str_contains(
                    $exception->getMessage(),
                    'UNIQUE constraint failed: places.slug'
                );

            if (! $isPostgresSlugConflict && ! $isSqliteSlugConflict) {
                throw $exception;
            }

            throw ValidationException::withMessages([
                'name' => 'A restaurant with this URL slug already exists.',
            ]);
        }

        return redirect()->route('admin.dashboard');
    }

    public function update(UpdateRestaurantDraftRequest $request, Place $place): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($place, $validated): void {
            // Reload and lock the current database record.
            $draft = Place::query()
                ->restaurants()
                ->whereKey($place->getKey())
                ->lockForUpdate()
                ->firstOrFail();

            // A previously opened draft may have been published
            // or archived by another administrator.
            abort_unless(
                $draft->publication_status === 'draft',
                409,
                'Only restaurant drafts can be edited.'
            );

            $draft->name = $validated['name'];
            $draft->city = $validated['city'];

            // Update optional fields only when submitted.
            foreach (['description', 'address', 'province'] as $field) {
                if (array_key_exists($field, $validated)) {
                    $draft->{$field} = $validated[$field];
                }
            }

            // Coordinate validation guarantees both fields
            // are provided together or both are omitted.
            if (
                array_key_exists('latitude', $validated)
                && array_key_exists('longitude', $validated)
            ) {
                $draft->latitude = $validated['latitude'];
                $draft->longitude = $validated['longitude'];
            }

            $draft->save();
        });

        return redirect()->route('admin.dashboard');
    }
}

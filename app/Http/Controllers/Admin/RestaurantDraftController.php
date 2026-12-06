<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ConfirmRestaurantLocationRequest;
use App\Http\Requests\Admin\StoreRestaurantDraftRequest;
use App\Http\Requests\Admin\UpdateRestaurantDraftRequest;
use App\Models\Place;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Services\Maps\MapPresentation;
use App\Services\RestaurantClassification;
use App\Services\RestaurantPhotoStorage;
use App\Support\PhilippineLocalityDirectory;
use App\Support\RestaurantWorkspaceNavigation;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;
use Throwable;

class RestaurantDraftController extends Controller
{
    public function store(StoreRestaurantDraftRequest $request, RestaurantPhotoStorage $storage): RedirectResponse
    {
        $validated = $request->validated();

        if (! empty($validated['locality_code'])) {
            $locality = app(PhilippineLocalityDirectory::class)
                ->find($validated['locality_code']);

            // The Form Request already validated this code.
            $validated['city'] = $locality['name'];
            $validated['province'] = $locality['province'];
        }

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
        $place->locality_code = $validated['locality_code'] ?? null;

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

        $storedPaths = [];

        try {
            DB::transaction(function () use (
                $place,
                $request,
                $validated,
                $storage,
                &$storedPaths
            ): void {
                $place->save();

                $this->storePhotos(
                    $place,
                    $request->file('photos', []),
                    (int) ($validated['cover_photo_index'] ?? 0),
                    $storedPaths,
                    $storage
                );

                app(RestaurantClassification::class)->apply($place, $validated);
            });
        } catch (Throwable $exception) {
            // Database rollback cannot undo filesystem writes.
            if ($storedPaths !== []) {
                Storage::disk('local')->delete($storedPaths);
            }

            if (! $exception instanceof UniqueConstraintViolationException) {
                throw $exception;
            }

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

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Restaurant draft created successfully.',
        ]);

        return redirect()->route('admin.restaurants.index');
    }

    public function create(Request $request, PhilippineLocalityDirectory $directory): Response
    {
        abort_unless(
            $request->user()?->can('create', Place::class) ?? false,
            403
        );

        return Inertia::render('admin/restaurants/create', [
            'map' => app(MapPresentation::class)->configured(),
            'provinces' => $directory->provinces(),
            ...app(RestaurantClassification::class)->options(),
        ]);
    }

    public function update(UpdateRestaurantDraftRequest $request, Place $place): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($place, $validated, $request): void {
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

            if (array_key_exists('locality_code', $validated)) {
                $locality = app(PhilippineLocalityDirectory::class)->find($validated['locality_code'] ?? '');
                $draft->locality_code = $locality['code'] ?? null;
                if ($locality !== null) {
                    $validated['city'] = $locality['name'];
                    $validated['province'] = $locality['province'];
                }
            } elseif (array_key_exists('city', $validated) && $validated['city'] !== $draft->city) {
                $draft->locality_code = null;
            }
            $draft->name = $validated['name'];

            if (array_key_exists('city', $validated)) {
                $draft->city = $validated['city'];
            }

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
            if ($draft->wasChanged('trust_scope_fingerprint')) {
                $draft->lifecycle_revision++;
                $draft->save();
                app(VerifyRestaurantGeography::class)->invalidateSuperseded($draft, $request->user());
            }
            app(RestaurantEvidenceWorkflow::class)->invalidateChangedScope($draft, $request->user());
            app(RestaurantClassification::class)->apply($draft, $validated);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Restaurant draft updated successfully.',
        ]);

        return redirect()->route('admin.restaurants.index');
    }

    public function edit(Request $request, Place $place): Response
    {
        // Only restaurant records may use this editor.
        abort_unless(
            $place->place_type === Place::TYPE_RESTAURANT,
            404
        );

        // Enforce Laravel Policy authorization.
        abort_unless(
            $request->user()?->can('update', $place) ?? false,
            403
        );

        // Published and archived restaurants cannot use the draft editor.
        abort_unless(
            $place->publication_status === 'draft',
            409,
            'Only restaurant drafts can be edited.'
        );

        $place->load(['restaurantDetail.category', 'restaurantDetail.cuisines']);
        $detail = $place->restaurantDetail;

        return Inertia::render('admin/restaurants/edit', [
            'canConfirmLocation' => $request->user()->can('confirmLocation', $place),
            'locationReadiness' => app(VerifyRestaurantGeography::class)->state($place),
            'locationHistory' => DB::table('place_geographic_verifications')->where('place_id', $place->id)
                ->orderByDesc('id')->paginate(5, ['id', 'confirmed_by', 'confirmation_method', 'confirmation_decision', 'source_key', 'source_version', 'source_reference', 'location_snapshot', 'scope_fingerprint', 'verified_at', 'expires_at', 'invalidated_at', 'invalidated_by'])
                ->through(fn ($proof): array => [...(array) $proof, 'location_snapshot' => $proof->location_snapshot === null ? null : json_decode($proof->location_snapshot, true, flags: JSON_THROW_ON_ERROR)]),
            'workspaceLinks' => RestaurantWorkspaceNavigation::links($place),
            'map' => app(MapPresentation::class)->configured(),
            'provinces' => app(PhilippineLocalityDirectory::class)->provinces(),
            ...app(RestaurantClassification::class)->options(),
            'restaurant' => [
                'id' => $place->id,
                'lifecycle_revision' => $place->lifecycle_revision,
                'trust_scope_fingerprint' => $place->trust_scope_fingerprint,
                'name' => $place->name,
                'city' => $place->city,
                'province' => $place->province,
                'locality_code' => $place->locality_code,
                'locality' => $place->locality_code ? app(PhilippineLocalityDirectory::class)->find($place->locality_code) : null,
                'latitude' => $place->latitude,
                'longitude' => $place->longitude,
                'description' => $place->description,
                'address' => $place->address,
                'restaurant_category_id' => $detail?->restaurant_category_id,
                'cuisine_ids' => $detail?->cuisines->modelKeys() ?? [],
                'classification' => [
                    'category' => $detail?->category?->only(['id', 'name', 'slug', 'is_active']),
                    'cuisines' => $detail?->cuisines->map(fn ($cuisine) => $cuisine->only(['id', 'name', 'slug', 'is_active']))->all() ?? [],
                ],
                'photos' => $place->photos()
                    ->orderBy('position')
                    ->get()
                    ->map(fn ($photo) => [
                        'id' => $photo->id,
                        'url' => route('admin.places.photos.show', [
                            $place,
                            $photo,
                        ]),
                        'position' => $photo->position,
                        'is_cover' => $photo->is_cover,
                    ])
                    ->all(),
            ],
        ]);
    }

    public function confirmLocation(ConfirmRestaurantLocationRequest $request, Place $place, VerifyRestaurantGeography $geography): RedirectResponse
    {
        $geography->confirm($request->user(), $place, $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Saved restaurant location confirmed. Halal documentation is unchanged.']);

        return to_route('admin.restaurants.edit', $place);
    }

    /**
     * Store validated restaurant photos on the private disk.
     *
     * @param  array<int, mixed>  $photos
     * @param  array<int, string>  $storedPaths
     */
    private function storePhotos(Place $place, array $photos, int $coverIndex, array &$storedPaths, RestaurantPhotoStorage $storage): void
    {
        foreach ($photos as $index => $photo) {
            if (! $photo instanceof UploadedFile) {
                throw new RuntimeException(
                    'Invalid restaurant photo upload.'
                );
            }

            $path = $storage->store($photo, (int) $place->id);

            $storedPaths[] = $path;

            $place->photos()->create([
                'path' => $path,
                'position' => $index + 1,
                'is_cover' => $index === $coverIndex,
            ]);
        }
    }
}

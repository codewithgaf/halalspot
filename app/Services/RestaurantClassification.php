<?php

namespace App\Services;

use App\Models\Cuisine;
use App\Models\Place;
use App\Models\RestaurantCategory;
use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use LogicException;

class RestaurantClassification
{
    /** @return array<string, array<int, mixed>> */
    public function rules(?Place $place = null): array
    {
        // Read current assignments, rather than a possibly stale loaded relation.
        $detail = $place === null ? null : $place->restaurantDetail()->first();
        $currentCuisines = $detail?->cuisines()->pluck('cuisines.id')->all() ?? [];
        $currentCategory = $detail?->restaurant_category_id;
        $identifierType = static function (string $attribute, mixed $value, Closure $fail): void {
            // Multipart IDs are strings; JSON booleans and floats must not be
            // coerced to integer IDs by Laravel's permissive integer rule.
            if (! is_int($value) && ! is_string($value)) {
                $fail('The :attribute field must be an integer identifier.');
            }
        };

        return [
            'restaurant_category_id' => [
                'sometimes', 'nullable', 'integer', $identifierType,
                Rule::exists('restaurant_categories', 'id')->where(fn (Builder $query) => $query->where(
                    fn (Builder $eligible) => $eligible->where('is_active', true)->orWhereIn('id', $currentCategory === null ? [] : [$currentCategory])
                )),
            ],
            'cuisine_ids' => ['sometimes', 'array', 'list', 'max:5'],
            'cuisine_ids.*' => [
                'required', 'integer', 'distinct', $identifierType,
                Rule::exists('cuisines', 'id')->where(fn (Builder $query) => $query->where(
                    fn (Builder $eligible) => $eligible->where('is_active', true)->orWhereIn('id', $currentCuisines)
                )),
            ],
            // Inertia FormData does not serialize an empty array. This explicit
            // marker allows multipart clients to clear it without treating omission as clearing.
            'cuisine_ids_present' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Apply classification inside the parent's draft transaction. The caller holds
     * the Place row lock (or has just inserted it). Supplied cuisines replace the
     * full set: the last successful explicit update wins, including stale forms.
     *
     * @param  array<string, mixed>  $data
     */
    public function apply(Place $place, array $data): void
    {
        if (DB::transactionLevel() === 0) {
            throw new LogicException('Classification requires a parent transaction.');
        }

        abort_unless($place->place_type === Place::TYPE_RESTAURANT, 404);
        abort_unless($place->publication_status === 'draft', 409, 'Only restaurant drafts can be edited.');

        $detail = $place->restaurantDetail()->first();
        $currentIds = $detail?->cuisines()->pluck('cuisines.id')->all() ?? [];
        $categoryId = array_key_exists('restaurant_category_id', $data)
            ? $data['restaurant_category_id'] : $detail?->restaurant_category_id;
        $cuisineIds = $data['cuisine_ids'] ?? $currentIds;

        // Serialize deactivation/deletion with classification persistence. Recheck
        // after locking; FormRequest validation alone leaves a race window.
        RestaurantCategory::query()->whereKey($categoryId)->lockForUpdate()->get(['id']);
        Cuisine::query()->whereIn('id', $cuisineIds)->orderBy('id')->lockForUpdate()->get(['id']);

        $classification = Validator::make([
            'restaurant_category_id' => $categoryId,
            'cuisine_ids' => $cuisineIds,
        ], $this->rules($place))->validate();

        if ($detail === null && $categoryId === null && $cuisineIds === []) {
            return;
        }

        $detail ??= $place->restaurantDetail()->make();
        $detail->restaurant_category_id = $classification['restaurant_category_id'];
        $detail->save();

        if (array_key_exists('cuisine_ids', $data)) {
            $detail->cuisines()->sync($classification['cuisine_ids']);
        }
    }

    /** @return array<string, mixed> */
    public function options(): array
    {
        return [
            'cuisines' => Cuisine::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'slug']),
            'restaurantCategories' => RestaurantCategory::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'slug']),
        ];
    }
}

<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\RestaurantClassification;
use App\Support\PhilippineLocalityDirectory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateRestaurantDraftRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place
            && ($this->user()?->can('update', $place) ?? false);
    }

    protected function prepareForValidation(): void
    {
        if ($this->boolean('cuisine_ids_present') && ! $this->exists('cuisine_ids')) {
            $this->merge(['cuisine_ids' => []]);
        }

        foreach (['name', 'city'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([
                    $field => trim($this->input($field)),
                ]);
            }
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $place = $this->route('place');

        return [
            ...app(RestaurantClassification::class)->rules($place instanceof Place ? $place : null),
            'locality_code' => ['sometimes', 'nullable', 'string', Rule::in(app(PhilippineLocalityDirectory::class)->codes())],
            'name' => ['required', 'string', 'max:255'],
            'city' => ['sometimes', 'required', 'string', 'max:150'],

            'description' => ['sometimes', 'nullable', 'string', 'max:5000'],
            'address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'province' => ['sometimes', 'nullable', 'string', 'max:150'],

            'latitude' => [
                'sometimes',
                'nullable',
                'numeric',
                'between:-90,90',
                'required_with:longitude',
            ],

            'longitude' => [
                'sometimes',
                'nullable',
                'numeric',
                'between:-180,180',
                'required_with:latitude',
            ],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $hasLatitude = $this->exists('latitude');
                $hasLongitude = $this->exists('longitude');

                if ($hasLatitude !== $hasLongitude) {
                    $missingField = $hasLatitude
                        ? 'longitude'
                        : 'latitude';

                    $validator->errors()->add(
                        $missingField,
                        'Latitude and longitude must be updated together.'
                    );
                }
            },
        ];
    }
}

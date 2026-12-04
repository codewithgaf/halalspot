<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\RestaurantClassification;
use App\Support\PhilippineLocalityDirectory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreRestaurantDraftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Place::class) ?? false;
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
        return [
            ...app(RestaurantClassification::class)->rules(),
            'name' => ['required', 'string', 'max:255'],
            'city' => ['required_without:locality_code', 'string', 'max:150'],

            'description' => ['nullable', 'string', 'max:5000'],
            'address' => ['nullable', 'string', 'max:1000'],
            'province' => ['nullable', 'string', 'max:150'],

            'latitude' => [
                'nullable',
                'numeric',
                'between:-90,90',
                'required_with:longitude',
            ],

            'longitude' => [
                'nullable',
                'numeric',
                'between:-180,180',
                'required_with:latitude',
            ],
            'locality_code' => [
                'nullable',
                'string',
                'regex:/^[0-9]{10}$/',
                Rule::in(
                    app(PhilippineLocalityDirectory::class)->codes()
                ),
            ],
            'photos' => ['sometimes', 'array', 'max:5'],

            'photos.*' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:5120',
            ],

            'cover_photo_index' => [
                'required_with:photos',
                'integer',
                'min:0',
                'max:4',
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
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $photos = $this->file('photos');

                if (! is_array($photos) || $photos === []) {
                    return;
                }

                if (! array_is_list($photos)) {
                    $validator->errors()->add(
                        'photos',
                        'Photos must be submitted as an ordered list.'
                    );

                    return;
                }

                $coverIndex = $this->input('cover_photo_index');

                if (! array_key_exists((int) $coverIndex, $photos)) {
                    $validator->errors()->add(
                        'cover_photo_index',
                        'The cover photo must be one of the uploaded photos.'
                    );
                }
            },
        ];
    }
}

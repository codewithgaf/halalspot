<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use Illuminate\Foundation\Http\FormRequest;

class StoreRestaurantDraftRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('create', Place::class) ?? false;
    }

    protected function prepareForValidation(): void
    {
        foreach (['name', 'city'] as $field) {
            if (is_string($this->input($field))) {
                $this->merge([
                    $field => trim($this->input($field)),
                ]);
            }
        }
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:150'],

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
        ];
    }
}

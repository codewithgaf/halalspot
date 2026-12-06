<?php

namespace App\Http\Requests\Public;

use App\Support\PhilippineLocalityDirectory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RestaurantSearchRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('q'))) {
            $this->merge(['q' => trim($this->input('q'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'q' => ['nullable', 'string', 'max:100'],
            'locality' => ['sometimes', 'required', 'string', Rule::in(['all', ...app(PhilippineLocalityDirectory::class)->codes()])],
            'category' => ['nullable', 'integer', Rule::exists('restaurant_categories', 'id')->where('is_active', true)],
            'cuisine' => ['nullable', 'integer', Rule::exists('cuisines', 'id')->where('is_active', true)],
            'halal' => ['nullable', Rule::in(['verified_certification', 'certificate_provided', 'self_declared'])],
            'page' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ];
    }
}

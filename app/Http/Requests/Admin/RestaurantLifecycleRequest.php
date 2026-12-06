<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RestaurantLifecycleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place && ($this->user()?->can('publish', $place) ?? false);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'action' => ['required', Rule::in(['publish', 'unpublish', 'archive', 'restore'])],
            'expected_revision' => ['required', 'integer', 'min:0'],
            'reason' => ['required', 'string', 'min:10', 'max:1000'],
        ];
    }
}

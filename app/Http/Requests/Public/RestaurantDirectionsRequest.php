<?php

namespace App\Http\Requests\Public;

use App\Models\Place;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class RestaurantDirectionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');
        abort_unless($place instanceof Place && app(PublicRestaurantEligibility::class)->eligible($place), 404);

        return true;
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->input('origin_query'))) {
            $this->merge(['origin_query' => trim($this->input('origin_query'))]);
        }
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'origin_query' => ['nullable', 'required_without_all:origin_latitude,origin_longitude', Rule::prohibitedIf(fn () => $this->filled('origin_latitude') || $this->filled('origin_longitude')), 'string', 'min:3', 'max:200'],
            'origin_latitude' => ['nullable', 'required_without:origin_query', 'required_with:origin_longitude', Rule::prohibitedIf(fn () => $this->filled('origin_query')), 'numeric', 'between:-90,90'],
            'origin_longitude' => ['nullable', 'required_without:origin_query', 'required_with:origin_latitude', Rule::prohibitedIf(fn () => $this->filled('origin_query')), 'numeric', 'between:-180,180'],
        ];
    }

    protected function failedValidation(Validator $validator): never
    {
        // Never flash precise origins into session input/history.
        throw new HttpResponseException(response()->json(['error' => 'invalid_origin', 'message' => 'Enter a valid starting location or share valid coordinates.'], 422)
            ->header('Cache-Control', 'private, no-store'));
    }
}

<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\Geography\VerifyRestaurantGeography;
use Illuminate\Foundation\Http\FormRequest;

class ConfirmRestaurantLocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place && ($this->user()?->can('confirmLocation', $place) ?? false);
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        return app(VerifyRestaurantGeography::class)->confirmationRules();
    }
}

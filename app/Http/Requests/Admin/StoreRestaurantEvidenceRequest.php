<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use Illuminate\Foundation\Http\FormRequest;

class StoreRestaurantEvidenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place && ($this->user()?->can('submitHalalEvidence', $place) ?? false);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return app(RestaurantEvidenceWorkflow::class)->submissionRules();
    }
}

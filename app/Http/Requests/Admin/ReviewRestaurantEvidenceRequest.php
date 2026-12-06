<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use Illuminate\Foundation\Http\FormRequest;

class ReviewRestaurantEvidenceRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');

        return $place instanceof Place && ($this->user()?->can(match ($this->input('decision')) {
            'approved' => 'reviewHalalEvidence',
            'document_accepted' => 'reviewHalalDocuments',
            default => 'decideHalalEvidence',
        }, $place) ?? false);
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return app(RestaurantEvidenceWorkflow::class)->decisionRules();
    }
}

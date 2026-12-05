<?php

namespace App\Http\Requests\Admin;

use App\Models\Place;
use App\Services\Halal\EvidenceReporting;
use Illuminate\Foundation\Http\FormRequest;

class ReviewEvidenceReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('reviewReports', Place::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return app(EvidenceReporting::class)->reviewRules();
    }
}

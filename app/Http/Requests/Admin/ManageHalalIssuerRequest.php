<?php

namespace App\Http\Requests\Admin;

use App\Models\HalalIssuer;
use App\Services\Halal\IssuerRegistry;
use Illuminate\Foundation\Http\FormRequest;

class ManageHalalIssuerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage', HalalIssuer::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $registry = app(IssuerRegistry::class);

        return $this->route('issuer') instanceof HalalIssuer ? $registry->assessmentRules() : $registry->candidateRules();
    }
}

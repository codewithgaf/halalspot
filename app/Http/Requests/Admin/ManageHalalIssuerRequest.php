<?php

namespace App\Http\Requests\Admin;

use App\Models\HalalIssuer;
use App\Services\Halal\IssuerRegistry;
use Illuminate\Foundation\Http\FormRequest;

class ManageHalalIssuerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can($this->routeIs('admin.halal-issuers.update') ? 'manage' : 'manageReference', HalalIssuer::class) ?? false;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $registry = app(IssuerRegistry::class);

        $issuer = $this->route('issuer');
        if ($this->routeIs('admin.halal-issuers.reference') && $issuer instanceof HalalIssuer) {
            return [...$registry->referenceRules($issuer),
                'expected_revision' => ['required', 'integer', 'min:0'],
                'reason' => ['required', 'string', 'min:20', 'max:5000'],
            ];
        }

        return $issuer instanceof HalalIssuer ? $registry->assessmentRules() : $registry->candidateRules();
    }
}

<?php

namespace App\Http\Requests\Public;

use App\Models\Place;
use App\Services\Halal\EvidenceReporting;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class StoreEvidenceReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        $place = $this->route('place');
        abort_unless($place instanceof Place && app(PublicRestaurantEligibility::class)->eligible($place), 404);
        abort_unless(filled(config('halal.report_policy_version')), 503, 'Reporting is temporarily unavailable.');

        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return app(EvidenceReporting::class)->rules();
    }

    protected function failedValidation(Validator $validator): never
    {
        // Do not flash sensitive free text to the session, even for a non-JSON caller.
        throw new HttpResponseException(response()->json(['message' => 'Check the report details.', 'errors' => $validator->errors()], 422)
            ->header('Cache-Control', 'private, no-store'));
    }
}

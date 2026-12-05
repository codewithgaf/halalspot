<?php

namespace App\Http\Controllers;

use App\Http\Requests\Public\StoreEvidenceReportRequest;
use App\Models\Place;
use App\Services\Halal\EvidenceReporting;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Log;

class PublicEvidenceReportController extends Controller
{
    public function store(StoreEvidenceReportRequest $request, Place $place, EvidenceReporting $reports): JsonResponse
    {
        try {
            $reports->submit($place, $request->validated());
        } catch (QueryException $exception) {
            // Query exceptions may embed private report text in SQL bindings.
            Log::warning('Unable to persist a private halal report.', ['exception_type' => $exception::class]);

            return response()->json(['message' => 'Reporting is temporarily unavailable.'], 503)
                ->header('Cache-Control', 'private, no-store');
        }

        return response()->json(['message' => 'Your report was received for private staff review.'], 201)
            ->header('Cache-Control', 'private, no-store');
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReviewEvidenceReportRequest;
use App\Models\Place;
use App\Models\RestaurantHalalReport;
use App\Services\Halal\EvidenceReporting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class EvidenceReportController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('reviewReports', Place::class);
        $validated = $request->validate(['status' => ['nullable', Rule::in(['open', 'reviewing', 'resolved', 'dismissed'])]]);
        $status = $validated['status'] ?? 'open';
        Inertia::encryptHistory();

        return Inertia::render('admin/halal-reports/index', [
            'status' => $status,
            'reports' => RestaurantHalalReport::query()->with('place:id,name')->where('status', $status)->orderByDesc('id')->paginate(15)
                ->appends(['status' => $status])->through(fn (RestaurantHalalReport $report): array => [
                    ...$report->only(['id', 'place_id', 'category', 'description', 'status', 'revision', 'created_at']),
                    'restaurant_name' => $report->place?->name,
                    'history' => DB::table('restaurant_halal_report_decisions')->where('report_id', $report->id)->orderByDesc('id')->limit(20)->get(['actor_id', 'previous_status', 'new_status', 'reason', 'created_at'])->all(),
                ]),
        ]);
    }

    public function update(ReviewEvidenceReportRequest $request, RestaurantHalalReport $report, EvidenceReporting $reports): RedirectResponse
    {
        $reports->review($request->user(), $report, $request->validated());

        return to_route('admin.halal-reports.index', ['status' => $report->fresh()->status]);
    }
}

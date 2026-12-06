<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Place;
use App\Models\RestaurantHalalEvidence;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EvidenceAttentionController extends Controller
{
    public function index(): Response
    {
        Gate::authorize('viewHalalEvidence', new Place);
        $today = now('Asia/Manila')->toDateString();
        $latestAccepted = RestaurantHalalEvidence::query()->selectRaw('MAX(id)')->whereHas('latestDecision', fn ($query) => $query->whereIn('decision', ['approved', 'document_accepted']))->groupBy('place_id', 'kind');
        $reminders = RestaurantHalalEvidence::query()->with(['place', 'latestDecision'])->whereIn('id', $latestAccepted)
            ->whereHas('latestDecision', fn ($query) => $query->whereIn('decision', ['approved', 'document_accepted'])->where('reassess_by', '<=', now('Asia/Manila')->addDays(30)->toDateString()))
            ->orderBy('id')->paginate(15, ['*'], 'renewal_page')->through(fn (RestaurantHalalEvidence $evidence): array => [
                'id' => $evidence->id, 'place_id' => $evidence->place_id, 'name' => $evidence->place?->name,
                'kind' => $evidence->kind, 'review_type' => $evidence->latestDecision?->decision === 'document_accepted' ? 'Certificate documentation review' : 'Qualified evidence review', 'due' => $evidence->latestDecision?->reassess_by,
                'window' => $evidence->latestDecision?->reassess_by < $today ? 'Overdue'
                    : ($evidence->latestDecision?->reassess_by <= now('Asia/Manila')->addDays(7)->toDateString() ? '7-day renewal reminder' : '30-day renewal reminder'),
            ]);

        return Inertia::render('admin/halal-reports/attention', [
            'renewals' => $reminders,
            'unavailable' => Place::query()->restaurants()->where('publication_status', 'published')
                ->whereNotIn('places.id', Place::query()->publiclyEligible()->select('places.id'))
                ->orderBy('id')->paginate(15, ['id', 'name'], 'unavailable_page'),
        ]);
    }
}

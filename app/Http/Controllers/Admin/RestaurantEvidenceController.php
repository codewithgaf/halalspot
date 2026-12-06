<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReviewRestaurantEvidenceRequest;
use App\Http\Requests\Admin\StoreRestaurantEvidenceRequest;
use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\RestaurantHalalEvidence;
use App\Services\Halal\EffectiveHalalStatus;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use App\Support\RestaurantWorkspaceNavigation;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RestaurantEvidenceController extends Controller
{
    public function index(Request $request, Place $place, EffectiveHalalStatus $status): Response
    {
        Gate::authorize('viewHalalEvidence', $place);
        abort_unless($place->place_type === Place::TYPE_RESTAURANT, 404);

        Inertia::encryptHistory();

        return Inertia::render('admin/restaurants/evidence', [
            'workspaceLinks' => RestaurantWorkspaceNavigation::links($place),
            'restaurant' => $place->only(['id', 'name', 'city', 'publication_status']),
            'effectiveStatus' => $status->forPlace($place),
            'canSubmit' => $request->user()->can('submitHalalEvidence', $place),
            'canReviewDocuments' => $request->user()->can('reviewHalalDocuments', $place),
            'documentReviewEnabled' => filled(config('halal.document_review_policy_version')),
            'issuers' => HalalIssuer::query()->orderBy('name')->get(['key', 'name', 'abbreviation', 'status']),
            'canRegisterIssuer' => $request->user()->can('manageReference', HalalIssuer::class),
            'canReview' => $request->user()->can('reviewHalalEvidence', $place),
            'intakeEnabled' => filled(config('halal.intake_policy_version')),
            'approvalEnabled' => filled(config('halal.review_policy_version')),
            'canManageIssuers' => $request->user()->can('manage', HalalIssuer::class),
            'declarationsEnabled' => (bool) config('halal.declarations_enabled'),
            'evidence' => $place->halalEvidence()
                ->with(['issuer', 'decisions' => fn ($query) => $query->reorder()->orderByDesc('id')])
                ->orderByDesc('id')->paginate(10)->through(fn (RestaurantHalalEvidence $item): array => [
                    'id' => $item->id,
                    'kind' => $item->kind,
                    'source' => $item->source,
                    'branch_scope' => $item->branch_scope,
                    'issuer_key' => $item->issuer_key,
                    'certificate_reference' => $item->certificate_reference,
                    'issued_on' => $item->issued_on,
                    'declaration_details' => $item->declaration_details,
                    'declarant_name' => $item->declarant_name,
                    'declarant_capacity' => $item->declarant_capacity,
                    'declared_on' => $item->declared_on?->toDateString(),
                    'valid_from' => $item->valid_from->toDateString(),
                    'valid_until' => $item->valid_until->toDateString(),
                    'submitted_at' => $item->submitted_at->toISOString(),
                    'issuer_name' => $item->issuer?->name,
                    'document_url' => route('admin.restaurants.evidence.document', [$place, $item]),
                    'latest_decision_id' => $item->decisions->first()?->id,
                    'decisions' => $item->decisions->map(fn ($decision): array => [
                        'id' => $decision->id,
                        'decision' => $decision->decision,
                        'reason' => $decision->reason,
                        'source_reference' => $decision->source_reference,
                        'review_policy_version' => $decision->review_policy_version,
                        'review_checks' => $decision->review_checks,
                        'reviewed_by' => $decision->reviewed_by,
                        'decided_at' => $decision->decided_at->toISOString(),
                        'reassess_by' => $decision->reassess_by,
                    ])->all(),
                ]),
        ]);
    }

    public function store(StoreRestaurantEvidenceRequest $request, Place $place, RestaurantEvidenceWorkflow $workflow): RedirectResponse
    {
        $workflow->submit($request->user(), $place, $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Private evidence submitted for review.']);

        return to_route('admin.restaurants.evidence.index', $place);
    }

    public function decide(ReviewRestaurantEvidenceRequest $request, Place $place, RestaurantHalalEvidence $evidence, RestaurantEvidenceWorkflow $workflow): RedirectResponse
    {
        $workflow->decide($request->user(), $place, $evidence, $request->validated());
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Evidence decision recorded.']);

        return to_route('admin.restaurants.evidence.index', $place);
    }

    public function document(Place $place, RestaurantHalalEvidence $evidence): StreamedResponse
    {
        Gate::authorize('viewHalalEvidence', $place);
        abort_unless($place->place_type === Place::TYPE_RESTAURANT && $evidence->place_id === $place->id, 404);
        $safePath = preg_match(
            '~\Arestaurant-evidence/'.preg_quote((string) $place->id, '~').'/[A-Za-z0-9_-]+\.(?:pdf|jpg|jpeg|png|webp)\z~iD',
            $evidence->document_path
        ) === 1;
        abort_unless($safePath, 404);
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');
        abort_unless($disk->exists($evidence->document_path), 404);
        $absolute = $disk->path($evidence->document_path);
        $resolved = realpath($absolute);
        $root = realpath($disk->path(''));
        abort_unless(is_string($resolved) && is_string($root) && ! is_link($absolute)
            && dirname($resolved) === $root.DIRECTORY_SEPARATOR.'restaurant-evidence'.DIRECTORY_SEPARATOR.$place->id, 404);

        $extensions = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $extension = $extensions[$evidence->document_mime] ?? null;
        abort_if($extension === null, 404);

        return $disk->download($evidence->document_path, 'evidence-'.$evidence->id.'.'.$extension, [
            'Content-Type' => $evidence->document_mime,
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ]);
    }
}

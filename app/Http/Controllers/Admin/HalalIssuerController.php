<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ManageHalalIssuerRequest;
use App\Models\HalalIssuer;
use App\Services\Halal\IssuerRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class HalalIssuerController extends Controller
{
    public function index(): Response
    {
        Gate::authorize('manageReference', HalalIssuer::class);
        Inertia::encryptHistory();

        $canAssess = Gate::allows('manage', HalalIssuer::class);

        return Inertia::render('admin/halal-issuers/index', [
            'canAssess' => $canAssess,
            'issuers' => HalalIssuer::query()->orderBy('name')->orderBy('id')->paginate(15)->through(function (HalalIssuer $issuer) use ($canAssess): array {
                $audits = DB::table('halal_issuer_audits')->where('issuer_id', $issuer->id)->orderByDesc('id')->limit(5);
                if (! $canAssess) {
                    $audits->where('assessment->operation', 'reference_update');
                }

                return [
                    ...$issuer->only(['id', 'key', 'name', 'abbreviation', 'status', 'revision']),
                    ...($canAssess ? [
                        ...$issuer->only(['accreditation_reference', 'accreditation_source', 'verification_source', 'certification_scope', 'valid_from', 'valid_until', 'verified_on', 'reassess_by', 'reviewed_by']),
                        'currently_eligible' => $issuer->isCurrentlyEligible(),
                    ] : []),
                    'audits' => $audits->get($canAssess
                        ? ['previous_status', 'new_status', 'actor_id', 'reason', 'assessment', 'created_at']
                        : ['previous_status', 'new_status', 'actor_id', 'reason', 'created_at'])->all(),
                ];
            }),
        ]);
    }

    public function store(ManageHalalIssuerRequest $request, IssuerRegistry $registry): RedirectResponse
    {
        $registry->create($request->user(), $request->validated());

        return to_route('admin.halal-issuers.index');
    }

    public function reference(ManageHalalIssuerRequest $request, HalalIssuer $issuer, IssuerRegistry $registry): RedirectResponse
    {
        $registry->updateReference($request->user(), $issuer, $request->validated());

        return to_route('admin.halal-issuers.index');
    }

    public function update(ManageHalalIssuerRequest $request, HalalIssuer $issuer, IssuerRegistry $registry): RedirectResponse
    {
        $registry->assess($request->user(), $issuer, $request->validated());

        return to_route('admin.halal-issuers.index');
    }
}

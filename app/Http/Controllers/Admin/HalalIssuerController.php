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
        Gate::authorize('manage', HalalIssuer::class);
        Inertia::encryptHistory();

        return Inertia::render('admin/halal-issuers/index', [
            'issuers' => HalalIssuer::query()->orderBy('name')->orderBy('id')->paginate(15)->through(fn (HalalIssuer $issuer): array => [
                ...$issuer->only(['id', 'key', 'name', 'status', 'accreditation_reference', 'accreditation_source', 'verification_source', 'certification_scope', 'valid_from', 'valid_until', 'verified_on', 'reassess_by', 'reviewed_by', 'revision']),
                'currently_eligible' => $issuer->isCurrentlyEligible(),
                'audits' => DB::table('halal_issuer_audits')->where('issuer_id', $issuer->id)->orderByDesc('id')->limit(5)
                    ->get(['previous_status', 'new_status', 'actor_id', 'reason', 'assessment', 'created_at'])->all(),
            ]),
        ]);
    }

    public function store(ManageHalalIssuerRequest $request, IssuerRegistry $registry): RedirectResponse
    {
        $registry->create($request->user(), $request->validated());

        return to_route('admin.halal-issuers.index');
    }

    public function update(ManageHalalIssuerRequest $request, HalalIssuer $issuer, IssuerRegistry $registry): RedirectResponse
    {
        $registry->assess($request->user(), $issuer, $request->validated());

        return to_route('admin.halal-issuers.index');
    }
}

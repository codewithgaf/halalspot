<?php

namespace App\Services\Halal;

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\RestaurantHalalEvidence;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class RestaurantEvidenceWorkflow
{
    /** @return array<string, mixed> */
    public function submissionRules(): array
    {
        return [
            'kind' => ['required', Rule::in(['certification', 'declaration'])],
            'source' => ['required', 'string', 'min:10', 'max:1000'],
            'branch_scope' => ['required', 'string', 'min:10', 'max:1000'],
            'issuer_key' => ['exclude_unless:kind,certification', 'required', 'string', 'max:100', 'regex:/\A[a-z0-9_-]+\z/D'],
            'issued_on' => ['exclude_unless:kind,certification', 'required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Manila')->toDateString()],
            'certificate_reference' => ['exclude_unless:kind,certification', 'required', 'string', 'max:255'],
            'declarant_name' => ['exclude_unless:kind,declaration', 'required', 'string', 'max:255'],
            'declarant_capacity' => ['exclude_unless:kind,declaration', 'required', 'string', 'max:255'],
            'declared_on' => ['exclude_unless:kind,declaration', 'required', 'date_format:Y-m-d', 'before_or_equal:'.now('Asia/Manila')->toDateString()],
            'meat_ingredient_sources' => ['exclude_unless:kind,declaration', 'required', 'string', 'min:10', 'max:2000'],
            'preparation_handling' => ['exclude_unless:kind,declaration', 'required', 'string', 'min:10', 'max:2000'],
            'pork_alcohol' => ['exclude_unless:kind,declaration', 'required', 'string', 'min:10', 'max:2000'],
            'cross_contamination' => ['exclude_unless:kind,declaration', 'required', 'string', 'min:10', 'max:2000'],
            'supporting_information' => ['exclude_unless:kind,declaration', 'required', 'string', 'min:10', 'max:2000'],
            'accuracy_attested' => ['exclude_unless:kind,declaration', 'required', 'accepted'],
            'changes_agreed' => ['exclude_unless:kind,declaration', 'required', 'accepted'],
            'valid_from' => ['required', 'date_format:Y-m-d'],
            'valid_until' => ['required', 'date_format:Y-m-d', 'after_or_equal:valid_from'],
            'document' => ['required', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'mimetypes:application/pdf,image/jpeg,image/png,image/webp', 'max:5120'],
        ];
    }

    /** @return array<string, mixed> */
    public function decisionRules(): array
    {
        return [
            'decision' => ['required', Rule::in(['approved', 'rejected', 'correction_requested', 'suspended', 'revoked', 'withdrawn', 'invalidated'])],
            'reason' => ['required', 'string', 'min:20', 'max:5000'],
            'reassess_by' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:'.now('Asia/Manila')->toDateString(), 'before_or_equal:'.now('Asia/Manila')->addDays(179)->toDateString()],
            'source_reference' => ['nullable', 'required_if:decision,approved', 'string', 'min:10', 'max:1000'],
            'expected_decision_id' => ['present', 'nullable', 'integer', 'min:1'],
            'scope_confirmed' => ['required_if:decision,approved', 'accepted_if:decision,approved'],
            'provenance_confirmed' => ['required_if:decision,approved', 'accepted_if:decision,approved'],
            'current_validity_confirmed' => ['required_if:decision,approved', 'accepted_if:decision,approved'],
        ];
    }

    /** @param array<string, mixed> $input */
    public function submit(User $actor, Place $place, array $input): RestaurantHalalEvidence
    {
        Gate::forUser($actor)->authorize('submitHalalEvidence', $place);
        $policy = config('halal.intake_policy_version');
        if (! is_string($policy) || $policy === '') {
            throw ValidationException::withMessages(['document' => 'Evidence intake awaits an approved privacy and retention policy.']);
        }

        $data = Validator::make($input, $this->submissionRules())->validate();
        $path = null;
        try {
            return DB::transaction(function () use ($actor, $place, $data, $policy, &$path): RestaurantHalalEvidence {
                $current = Place::query()->restaurants()->whereKey($place->id)->lockForUpdate()->firstOrFail();
                Gate::forUser($actor->fresh())->authorize('submitHalalEvidence', $current);
                abort_if($current->publication_status === 'archived', 409, 'Restore the restaurant to draft before submitting evidence.');

                if ($current->trust_scope_fingerprint !== app(EvidenceScope::class)->fingerprint($current)) {
                    $current->save();
                }

                /** @var UploadedFile $file */
                $file = $data['document'];
                $path = $file->store('restaurant-evidence/'.$current->id, 'local');
                if (! is_string($path)) {
                    throw new RuntimeException('Unable to store private restaurant evidence.');
                }

                $evidence = new RestaurantHalalEvidence;
                $evidence->forceFill([
                    ...collect($data)->except(['document', 'meat_ingredient_sources', 'preparation_handling', 'pork_alcohol', 'cross_contamination', 'supporting_information', 'accuracy_attested', 'changes_agreed'])->all(),
                    'declaration_details' => $data['kind'] === 'declaration' ? collect($data)->only(['meat_ingredient_sources', 'preparation_handling', 'pork_alcohol', 'cross_contamination', 'supporting_information', 'accuracy_attested', 'changes_agreed'])->all() : null,
                    'place_id' => $current->id,
                    'submitted_by' => $actor->id,
                    'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($current),
                    'document_path' => $path,
                    'document_mime' => $file->getMimeType(),
                    'document_size' => $file->getSize(),
                    'document_sha256' => hash_file('sha256', $file->getRealPath()),
                    'intake_policy_version' => $policy,
                    'submitted_at' => now('UTC'),
                ])->save();

                return $evidence;
            });
        } catch (Throwable $exception) {
            // Only the file created by this failed submission may be removed.
            if (is_string($path)) {
                Storage::disk('local')->delete($path);
            }
            throw $exception;
        }
    }

    /** @param array<string, mixed> $input */
    public function decide(User $actor, Place $place, RestaurantHalalEvidence $evidence, array $input): RestaurantHalalDecision
    {
        Gate::forUser($actor)->authorize('reviewHalalEvidence', $place);
        $data = Validator::make($input, $this->decisionRules())->validate();

        return DB::transaction(function () use ($actor, $place, $evidence, $data): RestaurantHalalDecision {
            // Consistent lock order with submission and draft editing.
            $current = Place::query()->restaurants()->whereKey($place->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('reviewHalalEvidence', $current);
            $submission = $current->halalEvidence()->whereKey($evidence->id)->lockForUpdate()->firstOrFail();
            $latest = $submission->decisions()->reorder()->orderByDesc('id')->first();
            $expected = $data['expected_decision_id'] === null ? null : (int) $data['expected_decision_id'];
            abort_unless($latest?->id === $expected, 409, 'Evidence changed. Reload before deciding.');
            $decision = $data['decision'];
            $allowed = $latest === null
                ? ['approved', 'rejected', 'correction_requested', 'withdrawn', 'invalidated']
                : ($latest->decision === 'approved' ? ['suspended', 'revoked', 'withdrawn', 'invalidated'] : []);
            abort_unless(in_array($decision, $allowed, true), 409, 'Submit new evidence for reassessment.');

            $policy = null;
            if ($decision === 'approved') {
                $policy = $this->approvalPolicy($submission, $current);
            }

            $record = new RestaurantHalalDecision;
            $record->forceFill([
                'evidence_id' => $submission->id,
                'reviewed_by' => $actor->id,
                'decision' => $decision,
                'reason' => $data['reason'],
                'source_reference' => $data['source_reference'] ?? null,
                'review_policy_version' => $policy['version'] ?? null,
                'issuer_verification_epoch' => $policy['issuer_epoch'] ?? null,
                'reassess_by' => $decision === 'approved' ? min($submission->valid_until->toDateString(), $data['reassess_by'] ?? now('Asia/Manila')->addDays(179)->toDateString()) : null,
                'decided_at' => now('UTC'),
            ])->save();

            return $record;
        });
    }

    public function invalidateChangedScope(Place $place, User $actor): void
    {
        // Called inside the draft editor's existing restaurant lock/transaction.
        $fingerprint = app(EvidenceScope::class)->fingerprint($place);
        foreach ($place->halalEvidence()->where('scope_fingerprint', '<>', $fingerprint)->lockForUpdate()->get() as $evidence) {
            $latest = $evidence->decisions()->reorder()->orderByDesc('id')->first();
            if ($latest !== null && $latest->decision !== 'approved') {
                continue;
            }
            $decision = new RestaurantHalalDecision;
            $decision->forceFill([
                'evidence_id' => $evidence->id,
                'reviewed_by' => $actor->id,
                'decision' => 'invalidated',
                'reason' => 'Restaurant identity or location changed; current branch evidence requires reassessment.',
                'decided_at' => now('UTC'),
            ])->save();
        }
    }

    /** @return array{version: string, issuer_epoch: ?int} */
    private function approvalPolicy(RestaurantHalalEvidence $submission, Place $place): array
    {
        $policy = config('halal.review_policy_version');
        if (! is_string($policy) || $policy === '') {
            throw ValidationException::withMessages(['decision' => 'Approval awaits an approved verification SOP.']);
        }
        $issuerEpoch = null;
        if ($submission->kind === 'certification') {
            $issuer = HalalIssuer::query()->where('key', $submission->issuer_key)->lockForUpdate()->first();
            if (! $issuer?->isCurrentlyEligible()) {
                throw ValidationException::withMessages(['decision' => 'The issuing organization is not approved under the current source policy.']);
            }
            $issuerEpoch = $issuer->verification_epoch;
        }
        if ($submission->kind === 'declaration' && ! config('halal.declarations_enabled')) {
            throw ValidationException::withMessages(['decision' => 'Declaration acceptance awaits an approved procedure.']);
        }
        if (! hash_equals($submission->scope_fingerprint, app(EvidenceScope::class)->fingerprint($place))) {
            throw ValidationException::withMessages(['decision' => 'Restaurant identity or location changed. Submit evidence for the current branch.']);
        }
        $today = now('Asia/Manila')->toDateString();
        if ($submission->valid_from->toDateString() > $today || $submission->valid_until->toDateString() < $today) {
            throw ValidationException::withMessages(['decision' => 'Evidence must be currently valid before approval.']);
        }

        return ['version' => $policy, 'issuer_epoch' => $issuerEpoch];
    }
}

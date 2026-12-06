<?php

namespace App\Services\Halal;

use App\Models\HalalIssuer;
use App\Models\User;
use App\Support\HalalIssuerCandidates;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class IssuerRegistry
{
    /** @param array<string, mixed> $input */
    public function create(User $actor, array $input): HalalIssuer
    {
        Gate::forUser($actor)->authorize('manageReference', HalalIssuer::class);
        $rules = $this->candidateRules();
        $data = Validator::make($input, $rules)->validate();
        $data['key'] ??= HalalIssuerCandidates::candidateKey($data['name'])
            ?? substr(Str::slug(($data['abbreviation'] ?? '') ?: $data['name']), 0, 100);
        Validator::make($data, ['key' => $rules['key']])->validate();

        return DB::transaction(function () use ($actor, $data): HalalIssuer {
            Gate::forUser($actor->fresh())->authorize('manageReference', HalalIssuer::class);
            $issuer = new HalalIssuer;
            $issuer->forceFill([...$data, 'status' => 'pending'])->save();
            $this->audit($actor, $issuer, 'pending', 'Issuer reference registered for document collection; no accreditation assessment.', []);

            return $issuer;
        });
    }

    /** @return array<string, mixed> */
    public function candidateRules(): array
    {
        return [
            'key' => ['sometimes', 'string', 'max:100', 'regex:/\A[a-z0-9_-]+\z/D', 'unique:halal_issuers,key'],
            ...$this->referenceRules(),
        ];
    }

    /** @return array<string, mixed> */
    public function referenceRules(?HalalIssuer $except = null): array
    {
        return [
            'name' => ['bail', 'required', 'string', 'max:255', function (string $attribute, mixed $value, \Closure $fail) use ($except): void {
                $identity = HalalIssuerCandidates::identity((string) $value);
                $candidate = HalalIssuerCandidates::candidateKey((string) $value);
                foreach (HalalIssuer::query()->when($except !== null, fn ($query) => $query->whereKeyNot($except->id))->get() as $existing) {
                    if (HalalIssuerCandidates::identity($existing->name) === $identity
                        || ($candidate !== null && (HalalIssuerCandidates::candidateKey($existing->name) === $candidate
                            || HalalIssuerCandidates::candidateKey($existing->key) === $candidate))) {
                        $fail('This organization already exists in the reference directory.');

                        return;
                    }
                }
            }],
            'abbreviation' => ['nullable', 'string', 'max:100'],
        ];
    }

    /** @param array<string, mixed> $input */
    public function updateReference(User $actor, HalalIssuer $issuer, array $input): HalalIssuer
    {
        Gate::forUser($actor)->authorize('manageReference', HalalIssuer::class);
        $data = Validator::make($input, [
            ...$this->referenceRules($issuer),
            'expected_revision' => ['required', 'integer', 'min:0'],
            'reason' => ['required', 'string', 'min:20', 'max:5000'],
        ])->validate();

        return DB::transaction(function () use ($actor, $issuer, $data): HalalIssuer {
            $current = HalalIssuer::query()->whereKey($issuer->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('manageReference', HalalIssuer::class);
            abort_unless($current->revision === (int) $data['expected_revision'], 409, 'Issuer changed. Reload before updating.');
            $previous = $current->only(['name', 'abbreviation']);
            $current->forceFill([
                'name' => $data['name'], 'abbreviation' => $data['abbreviation'] ?? null,
                'revision' => $current->revision + 1,
            ])->save();
            $this->audit($actor, $current, $current->status, $data['reason'], [
                'operation' => 'reference_update', 'previous_reference' => $previous,
                'reference' => $current->only(['name', 'abbreviation']),
            ]);

            return $current;
        });
    }

    /** @return array<string, mixed> */
    public function assessmentRules(): array
    {
        $today = now('Asia/Manila')->toDateString();

        return [
            'status' => ['required', Rule::in(['active', 'suspended', 'inactive'])],
            'expected_revision' => ['required', 'integer', 'min:0'],
            'reason' => ['required', 'string', 'min:20', 'max:5000'],
            'accreditation_reference' => ['exclude_unless:status,active', 'required', 'string', 'max:255'],
            'accreditation_source' => ['exclude_unless:status,active', 'required', 'url:https', 'max:1000', function (string $attribute, mixed $value, \Closure $fail): void {
                $host = parse_url((string) $value, PHP_URL_HOST);
                if (! is_string($host) || ! in_array(strtolower($host), ['ncmf.gov.ph', 'www.ncmf.gov.ph', 'pabaccreditation.dti.gov.ph'], true)) {
                    $fail('Use the approved NCMF or DTI/PAB authoritative accreditation source.');
                }
            }],
            'verification_source' => ['exclude_unless:status,active', 'required', 'string', 'min:10', 'max:1000'],
            'certification_scope' => ['exclude_unless:status,active', 'required', 'string', 'min:20', 'max:5000'],
            'valid_from' => ['exclude_unless:status,active', 'required', 'date_format:Y-m-d', 'before_or_equal:'.$today],
            'valid_until' => ['exclude_unless:status,active', 'required', 'date_format:Y-m-d', 'after_or_equal:'.$today],
            'reassess_by' => ['exclude_unless:status,active', 'required', 'date_format:Y-m-d', 'after_or_equal:'.$today, 'before_or_equal:'.now('Asia/Manila')->addDays(179)->toDateString()],
            'scope_confirmed' => ['required_if:status,active', 'accepted_if:status,active'],
            'material_scope_change' => ['sometimes', 'boolean'],
        ];
    }

    /** @param array<string, mixed> $input */
    public function assess(User $actor, HalalIssuer $issuer, array $input): HalalIssuer
    {
        Gate::forUser($actor)->authorize('manage', HalalIssuer::class);
        $data = Validator::make($input, $this->assessmentRules())->validate();

        return DB::transaction(function () use ($actor, $issuer, $data): HalalIssuer {
            $current = HalalIssuer::query()->whereKey($issuer->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('manage', HalalIssuer::class);
            abort_unless($current->revision === (int) $data['expected_revision'], 409, 'Issuer changed. Reload before reassessment.');
            $previous = $current->status;
            $previousEpoch = $current->verification_epoch;
            // Routine date/reference renewal preserves approvals. A suspension,
            // deactivation or changed scope permanently separates earlier approvals.
            // Reactivation also protects legacy suspended/inactive baseline records.
            $invalidates = $data['status'] !== 'active'
                || in_array($previous, ['suspended', 'inactive'], true)
                || ($data['material_scope_change'] ?? false)
                || (isset($data['certification_scope']) && trim($data['certification_scope']) !== trim($current->certification_scope ?? ''));
            $assessment = collect($data)->except(['reason', 'expected_revision', 'scope_confirmed', 'material_scope_change'])->all();
            $current->forceFill([
                ...$assessment,
                'verified_on' => $data['status'] === 'active' ? now('Asia/Manila')->toDateString() : $current->verified_on,
                'reviewed_by' => $actor->id,
                'revision' => $current->revision + 1,
                'verification_epoch' => $previousEpoch + ($invalidates ? 1 : 0),
            ])->save();
            $this->audit($actor, $current, $previous, $data['reason'], [
                ...$assessment, 'material_scope_change' => (bool) ($data['material_scope_change'] ?? false),
                'previous_verification_epoch' => $previousEpoch, 'verification_epoch' => $current->verification_epoch,
            ]);

            return $current;
        });
    }

    /** @param array<string, mixed> $assessment */
    private function audit(User $actor, HalalIssuer $issuer, string $previous, string $reason, array $assessment): void
    {
        DB::table('halal_issuer_audits')->insert([
            'issuer_id' => $issuer->id, 'actor_id' => $actor->id,
            'previous_status' => $previous, 'new_status' => $issuer->status,
            'reason' => $reason, 'assessment' => json_encode($assessment, JSON_THROW_ON_ERROR),
            'created_at' => now('UTC'),
        ]);
    }
}

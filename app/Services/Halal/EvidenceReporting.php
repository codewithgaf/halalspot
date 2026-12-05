<?php

namespace App\Services\Halal;

use App\Models\Place;
use App\Models\RestaurantHalalReport;
use App\Models\User;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class EvidenceReporting
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'category' => ['required', Rule::in(['certificate_concern', 'declaration_concern', 'incorrect_information', 'other'])],
            'description' => ['required', 'string', 'min:20', 'max:2000'],
            'website' => ['nullable', 'string', 'max:0'],
        ];
    }

    /** @param array<string, mixed> $input */
    public function submit(Place $place, array $input): void
    {
        abort_unless(filled(config('halal.report_policy_version')), 503, 'Reporting is temporarily unavailable.');
        $data = Validator::make($input, $this->rules())->validate();
        DB::transaction(function () use ($place, $data): void {
            $current = Place::query()->whereKey($place->id)->lockForUpdate()->firstOrFail();
            abort_unless(app(PublicRestaurantEligibility::class)->eligible($current), 404);
            $description = trim($data['description']);
            $normalized = mb_strtolower(preg_replace('/\s+/u', ' ', $description) ?? $description);
            // No reporter identity, IP, contact details or attachment is collected.
            DB::table('restaurant_halal_reports')->insertOrIgnore([
                'place_id' => $current->id, 'category' => $data['category'], 'description' => $description,
                'fingerprint' => hash('sha256', $data['category'].'|'.$normalized),
                'dedupe_day' => now('Asia/Manila')->toDateString(), 'status' => 'open', 'revision' => 0,
                'policy_version' => config('halal.report_policy_version'), 'created_at' => now('UTC'), 'updated_at' => now('UTC'),
            ]);
        });
    }

    /** @return array<string, mixed> */
    public function reviewRules(): array
    {
        return [
            'status' => ['required', Rule::in(['reviewing', 'resolved', 'dismissed'])],
            'expected_revision' => ['required', 'integer', 'min:0'],
            'reason' => ['required', 'string', 'min:20', 'max:5000'],
        ];
    }

    /** @param array<string, mixed> $input */
    public function review(User $actor, RestaurantHalalReport $report, array $input): void
    {
        Gate::forUser($actor)->authorize('reviewReports', Place::class);
        $data = Validator::make($input, $this->reviewRules())->validate();
        DB::transaction(function () use ($actor, $report, $data): void {
            $current = RestaurantHalalReport::query()->whereKey($report->id)->lockForUpdate()->firstOrFail();
            Gate::forUser($actor->fresh())->authorize('reviewReports', Place::class);
            abort_unless($current->revision === (int) $data['expected_revision'], 409, 'Report changed. Reload before reviewing.');
            abort_if($current->status === $data['status'], 409, 'That report decision is already recorded.');
            $previous = $current->status;
            $current->forceFill([
                'status' => $data['status'], 'revision' => $current->revision + 1,
                'resolved_at' => in_array($data['status'], ['resolved', 'dismissed'], true) ? now('UTC') : null,
            ])->save();
            DB::table('restaurant_halal_report_decisions')->insert([
                'report_id' => $current->id, 'actor_id' => $actor->id, 'previous_status' => $previous,
                'new_status' => $current->status, 'reason' => $data['reason'], 'created_at' => now('UTC'),
            ]);
            // A report review does not itself verify, revoke or suspend evidence.
        });
    }
}

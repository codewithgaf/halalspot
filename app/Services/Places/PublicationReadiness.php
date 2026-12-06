<?php

namespace App\Services\Places;

use App\Models\Place;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Services\Halal\EffectiveHalalStatus;
use App\Support\PhilippineLocalityDirectory;

class PublicationReadiness
{
    /** @return array<string, string> */
    public function errors(Place $place, bool $verifyGeography = false): array
    {
        $errors = [];
        if ($place->place_type !== Place::TYPE_RESTAURANT) {
            $errors['place_type'] = 'Only restaurants can be published.';
        }
        if (blank($place->name) || blank($place->address) || blank($place->city)) {
            $errors['place'] = 'A restaurant requires a name, street address and locality before publication.';
        }
        if ($place->country_code !== 'PH') {
            $errors['country_code'] = 'Publication supports the Philippines only.';
        }
        if (! is_string($place->locality_code) || app(PhilippineLocalityDirectory::class)->find($place->locality_code) === null) {
            $errors['locality_code'] = 'Select a recognized Philippine city or municipality.';
        }
        if ($place->latitude === null || $place->longitude === null || abs((float) $place->latitude) > 90 || abs((float) $place->longitude) > 180) {
            $errors['coordinates'] = 'Valid latitude and longitude are required.';
        }
        $geographic = Place::query()->whereKey($place->id);
        app(PublicRestaurantEligibility::class)->applyGeography($geographic);
        if (! $geographic->exists() && ! ($verifyGeography && $errors === [] && app(VerifyRestaurantGeography::class)->verify($place))) {
            $errors['geography'] = 'Location confirmation required. An authorized administrator must confirm the saved location from a reliable reference, or current approved provider proof must exist.';
        }
        if (app(EffectiveHalalStatus::class)->forPlace($place) === EffectiveHalalStatus::UNKNOWN) {
            $errors['halal_evidence'] = 'Acceptable current halal evidence and required reassessment are mandatory.';
        }

        return $errors;
    }

    /** @return array{state: string, message: string} */
    public function evidenceState(Place $place): array
    {
        $effective = app(EffectiveHalalStatus::class)->forPlace($place);
        if ($effective !== EffectiveHalalStatus::UNKNOWN) {
            return ['state' => $effective, 'message' => match ($effective) {
                EffectiveHalalStatus::VERIFIED => 'Current qualified certification approval satisfies the original verification policy.',
                EffectiveHalalStatus::CERTIFICATE_PROVIDED => 'Current certificate documentation is administratively accepted. Authenticity and issuer accreditation have not been independently verified.',
                default => 'A separately accepted, policy-enabled declaration is current.',
            }];
        }
        $evidence = $place->halalEvidence()->with(['latestDecision', 'issuer'])->orderByDesc('id')->first();
        if ($evidence === null) {
            return ['state' => 'missing', 'message' => 'No evidence submitted. Submit documentation for the current restaurant and branch.'];
        }
        $decision = $evidence->latestDecision?->decision;
        if (in_array($decision, ['invalidated', 'withdrawn', 'rejected', 'correction_requested', 'revoked', 'suspended'], true)) {
            return ['state' => $decision, 'message' => 'Latest submission: '.str_replace('_', ' ', $decision).'. A separate permitted current submission is required; existing restrictions cannot be overridden.'];
        }
        if ($evidence->scope_fingerprint !== $place->trust_scope_fingerprint) {
            return ['state' => 'invalidated', 'message' => 'The submission does not match the current restaurant identity or location. Submit new evidence.'];
        }
        if ($evidence->kind === 'certification') {
            $permitted = $place->halalEvidence()->whereKey($evidence->id);
            app(PublicRestaurantEligibility::class)->excludeRestrictedCertificates($permitted->getQuery());
            if (! $permitted->exists() || in_array($evidence->issuer?->status, ['suspended', 'inactive'], true)) {
                return ['state' => 'restricted', 'message' => 'An explicit issuer or certificate restriction prevents administrative acceptance. Reference changes cannot clear it.'];
            }
        }
        $today = now('Asia/Manila')->toDateString();
        if ($evidence->valid_until->toDateString() < $today || ($evidence->latestDecision?->reassess_by !== null && $evidence->latestDecision->reassess_by < $today)) {
            return ['state' => 'expired', 'message' => 'Printed validity or the required reassessment deadline has expired. Submit current documentation.'];
        }
        if ($decision === null) {
            return ['state' => 'pending', 'message' => 'Documentation is pending an authorized decision. Upload alone does not satisfy publication requirements.'];
        }

        return ['state' => 'unavailable', 'message' => 'Current evidence requirements are not satisfied. Check dates, issuer restrictions, scope, review policy and reassessment history. Administrative acceptance is separate from qualified verification.'];
    }
}

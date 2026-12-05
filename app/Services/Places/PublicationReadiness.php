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
            $errors['geography'] = 'Coordinate-to-locality verification is missing or unavailable. Publication remains closed.';
        }
        if (app(EffectiveHalalStatus::class)->forPlace($place) === EffectiveHalalStatus::UNKNOWN) {
            $errors['halal_evidence'] = 'Acceptable current halal evidence and required reassessment are mandatory.';
        }

        return $errors;
    }
}

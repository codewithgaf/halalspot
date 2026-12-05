<?php

namespace App\Services\Halal;

use App\Models\Place;

class EvidenceScope
{
    public function fingerprint(Place $place): string
    {
        // Description, photos and classifications do not change branch coverage.
        $scope = [];
        foreach (['name', 'address', 'city', 'province', 'country_code', 'locality_code', 'latitude', 'longitude'] as $field) {
            $scope[$field] = $place->getAttribute($field);
        }

        return hash('sha256', json_encode($scope, JSON_THROW_ON_ERROR));
    }
}

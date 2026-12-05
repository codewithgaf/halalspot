<?php

namespace App\Services\Maps;

use App\Models\Place;

class GoogleMapsDirections
{
    public function forPlace(Place $place): ?string
    {
        if ($place->latitude === null || $place->longitude === null
            || ! is_finite((float) $place->latitude) || ! is_finite((float) $place->longitude)
            || abs((float) $place->latitude) > 90 || abs((float) $place->longitude) > 180) {
            return null;
        }

        return 'https://www.google.com/maps/dir/?'.http_build_query([
            'api' => 1, 'destination' => $place->latitude.','.$place->longitude, 'travelmode' => 'driving',
        ], '', '&', PHP_QUERY_RFC3986);
    }
}

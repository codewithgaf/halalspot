<?php

namespace App\Services\Maps;

use App\Models\Place;

class UnavailableDirectionsProvider implements DirectionsProvider
{
    public function drivingRoute(RouteOrigin $origin, Place $destination): DrivingRoute
    {
        throw new DirectionsFailure('unavailable');
    }
}

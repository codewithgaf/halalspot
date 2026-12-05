<?php

namespace App\Services\Maps;

use App\Models\Place;

interface DirectionsProvider
{
    // Resolve manual origins unambiguously or return invalid/ambiguous_origin.
    // Use approved fixed endpoints, private keys and bounded HTTP timeouts.
    public function drivingRoute(RouteOrigin $origin, Place $destination): DrivingRoute;
}

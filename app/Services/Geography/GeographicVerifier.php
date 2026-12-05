<?php

namespace App\Services\Geography;

use App\Models\Place;

interface GeographicVerifier
{
    // Return a result only after coordinate containment/locality has been established.
    public function verify(Place $place): ?GeographicVerification;
}

<?php

namespace App\Services\Geography;

use App\Models\Place;

class UnavailableGeographicVerifier implements GeographicVerifier
{
    public function verify(Place $place): ?GeographicVerification
    {
        return null;
    }
}

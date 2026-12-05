<?php

namespace App\Http\Controllers;

use App\Models\Place;
use App\Models\PlacePhoto;
use App\Services\Places\PublicRestaurantEligibility;
use App\Services\RestaurantPhotoResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicRestaurantPhotoController extends Controller
{
    public function show(Place $place, PlacePhoto $photo, PublicRestaurantEligibility $eligibility, RestaurantPhotoResponse $photos): StreamedResponse
    {
        abort_unless($eligibility->eligible($place), 404);

        return $photos->forPhoto($place, $photo);
    }
}

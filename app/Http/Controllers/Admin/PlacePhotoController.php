<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Place;
use App\Models\PlacePhoto;
use App\Services\RestaurantPhotoResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PlacePhotoController extends Controller
{
    /**
     * Return a privately stored place photo to an authorized administrator.
     */
    public function show(Request $request, Place $place, PlacePhoto $photo): StreamedResponse
    {
        abort_unless(
            $request->user()?->can('update', $place) ?? false,
            403
        );

        return app(RestaurantPhotoResponse::class)->forPhoto($place, $photo);
    }
}

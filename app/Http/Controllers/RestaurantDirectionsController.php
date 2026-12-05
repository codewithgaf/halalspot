<?php

namespace App\Http\Controllers;

use App\Http\Requests\Public\RestaurantDirectionsRequest;
use App\Models\Place;
use App\Services\Maps\DirectionsFailure;
use App\Services\Maps\DirectionsProvider;
use App\Services\Maps\RouteOrigin;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\RateLimiter;
use Throwable;

class RestaurantDirectionsController extends Controller
{
    public function store(RestaurantDirectionsRequest $request, Place $place, DirectionsProvider $provider): JsonResponse
    {
        $destination = Place::query()->publiclyEligible()->whereKey($place->id)->firstOrFail();
        $data = $request->validated();
        $origin = new RouteOrigin($data['origin_query'] ?? null,
            isset($data['origin_latitude']) ? (float) $data['origin_latitude'] : null,
            isset($data['origin_longitude']) ? (float) $data['origin_longitude'] : null);
        try {
            if (! config('maps.embedded_routing_enabled') || ! config('maps.routes_approved') || (int) config('maps.daily_route_limit') <= 0) {
                throw new DirectionsFailure('unavailable');
            }
            $key = 'directions:daily:'.now('Asia/Manila')->toDateString();
            $attempts = RateLimiter::hit($key, max(1, (int) ceil(now('Asia/Manila')->diffInSeconds(now('Asia/Manila')->addDay()->startOfDay()))));
            if ($attempts > (int) config('maps.daily_route_limit')) {
                throw new DirectionsFailure('quota_exhausted');
            }
            $route = $provider->drivingRoute($origin, $destination)->validatedFor($destination);
            if (! Place::query()->publiclyEligible()->whereKey($destination->id)
                ->where('trust_scope_fingerprint', $destination->trust_scope_fingerprint)->exists()) {
                return response()->json(['error' => 'unavailable_destination', 'message' => 'This restaurant is no longer publicly available.'], 404)
                    ->header('Cache-Control', 'private, no-store');
            }

            return response()->json(['route' => $route])->header('Cache-Control', 'private, no-store');
        } catch (DirectionsFailure $failure) {
            $code = in_array($failure->reason, ['invalid_origin', 'ambiguous_origin', 'no_route', 'timeout', 'rate_limited', 'quota_exhausted', 'malformed_response'], true) ? $failure->reason : 'unavailable';
            $status = in_array($code, ['invalid_origin', 'ambiguous_origin', 'no_route'], true) ? 422 : ($code === 'malformed_response' ? 502 : 503);

            return response()->json(['error' => $code, 'message' => match ($code) {
                'invalid_origin', 'ambiguous_origin' => 'Use a more specific starting address or share your current location.',
                'no_route' => 'No driving route was found for this starting location.',
                default => 'Driving directions are temporarily unavailable. Please try again later.',
            }], $status)->header('Cache-Control', 'private, no-store');
        } catch (Throwable) {
            // Do not log provider exception messages/URLs; they may contain origins or private keys.
            return response()->json(['error' => 'unavailable', 'message' => 'Driving directions are temporarily unavailable.'], 503)
                ->header('Cache-Control', 'private, no-store');
        }
    }
}

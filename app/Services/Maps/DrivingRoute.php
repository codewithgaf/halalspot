<?php

namespace App\Services\Maps;

use App\Models\Place;

final readonly class DrivingRoute
{
    /** @param array<array-key, mixed> $coordinates */
    public function __construct(
        public array $coordinates,
        public float $distanceMeters,
        public float $durationSeconds,
        public string $originLabel,
        public string $attribution,
    ) {}

    /** @return array{coordinates: list<array{float, float}>, distanceMeters: float, durationSeconds: float, originLabel: string, attribution: string} */
    public function validatedFor(Place $destination): array
    {
        if (! array_is_list($this->coordinates) || count($this->coordinates) < 2 || count($this->coordinates) > 20000
            || ! is_finite($this->distanceMeters) || $this->distanceMeters < 0 || $this->distanceMeters > 20000000
            || ! is_finite($this->durationSeconds) || $this->durationSeconds < 0 || $this->durationSeconds > 604800
            || blank($this->originLabel) || mb_strlen($this->originLabel) > 255 || blank($this->attribution) || mb_strlen($this->attribution) > 500) {
            throw new DirectionsFailure('malformed_response');
        }
        $points = [];
        foreach ($this->coordinates as $point) {
            if (! is_array($point) || ! array_is_list($point) || count($point) !== 2 || ! is_numeric($point[0]) || ! is_numeric($point[1])) {
                throw new DirectionsFailure('malformed_response');
            }
            $longitude = (float) $point[0];
            $latitude = (float) $point[1];
            if (! is_finite($longitude) || ! is_finite($latitude) || abs($longitude) > 180 || abs($latitude) > 90) {
                throw new DirectionsFailure('malformed_response');
            }
            $points[] = [$longitude, $latitude];
        }
        $last = $points[array_key_last($points)];
        $destinationPoint = [(float) $destination->longitude, (float) $destination->latitude];
        // Sanity checks for routing/snap errors, never administrative containment proof.
        if ($this->metersBetween($last, $destinationPoint) > 2000
            || $this->distanceMeters + 50 < $this->metersBetween($points[0], $last)
            || ($this->durationSeconds === 0.0 && $this->distanceMeters > 50)) {
            throw new DirectionsFailure('malformed_response');
        }

        return ['coordinates' => $points, 'distanceMeters' => $this->distanceMeters, 'durationSeconds' => $this->durationSeconds,
            'originLabel' => $this->originLabel, 'attribution' => $this->attribution];
    }

    /** @param array{float, float} $a
     * @param  array{float, float}  $b
     */
    private function metersBetween(array $a, array $b): float
    {
        $h = sin(deg2rad($b[1] - $a[1]) / 2) ** 2
            + cos(deg2rad($a[1])) * cos(deg2rad($b[1])) * sin(deg2rad($b[0] - $a[0]) / 2) ** 2;

        return 6371000 * 2 * asin(min(1, sqrt($h)));
    }
}

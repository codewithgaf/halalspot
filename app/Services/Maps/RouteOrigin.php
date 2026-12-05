<?php

namespace App\Services\Maps;

final readonly class RouteOrigin
{
    public function __construct(public ?string $query, public ?float $latitude, public ?float $longitude) {}
}

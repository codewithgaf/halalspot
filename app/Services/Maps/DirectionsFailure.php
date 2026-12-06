<?php

namespace App\Services\Maps;

use RuntimeException;

class DirectionsFailure extends RuntimeException
{
    public function __construct(public readonly string $reason)
    {
        parent::__construct('Directions could not be provided.');
    }
}

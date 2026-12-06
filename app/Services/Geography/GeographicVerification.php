<?php

namespace App\Services\Geography;

use Carbon\CarbonImmutable;

final readonly class GeographicVerification
{
    public function __construct(
        public string $localityCode,
        public string $sourceKey,
        public string $sourceVersion,
        public string $sourceReference,
        public CarbonImmutable $expiresAt,
        public bool $synthetic = false,
    ) {}
}

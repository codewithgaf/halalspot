<?php

return [
    // No source/provider has been approved. Source approval is separate from PSGC lookup.
    'approved_sources' => [],
    'allow_synthetic_fixtures' => env('GEOGRAPHY_TEST_FIXTURES', false),
];

<?php

return [
    // Independent authoritative providers remain deferred. Manual confirmation
    // uses its own policy/source, never an authoritative provider identifier.
    'administrator_policy_version' => 'GEO-CR-001-v1',
    'approved_sources' => [],
    'allow_synthetic_fixtures' => env('GEOGRAPHY_TEST_FIXTURES', false),
];

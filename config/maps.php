<?php

return [
    // Founder budget is zero. No live provider has been approved or configured.
    'routes_approved' => env('MAPS_ROUTES_APPROVED', false),
    'daily_route_limit' => (int) env('MAPS_DAILY_ROUTE_LIMIT', 0),
    'tiles_approved' => env('MAPS_TILES_APPROVED', false),
    'tile_url' => env('MAPS_TILE_URL'),
    'tile_attribution' => env('MAPS_TILE_ATTRIBUTION'),
    'allowed_tile_hosts' => array_values(array_filter(array_map('trim', explode(',', (string) env('MAPS_ALLOWED_TILE_HOSTS', ''))))),
];

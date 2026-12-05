<?php

namespace App\Services\Maps;

class MapPresentation
{
    /** @return array{tileUrl: string, attribution: string}|null */
    public function configured(): ?array
    {
        $url = config('maps.tile_url');
        $attribution = config('maps.tile_attribution');
        if (! config('maps.tiles_approved') || ! is_string($url) || ! is_string($attribution) || trim($attribution) === '') {
            return null;
        }
        $host = parse_url($url, PHP_URL_HOST);
        if (parse_url($url, PHP_URL_SCHEME) !== 'https' || ! is_string($host)
            || parse_url($url, PHP_URL_USER) !== null || parse_url($url, PHP_URL_PASS) !== null
            || strlen($url) > 4096 || mb_strlen($attribution) > 500
            || ! in_array(strtolower($host), config('maps.allowed_tile_hosts', []), true)) {
            return null;
        }

        return ['tileUrl' => $url, 'attribution' => $attribution];
    }
}

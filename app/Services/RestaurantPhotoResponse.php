<?php

namespace App\Services;

use App\Models\Place;
use App\Models\PlacePhoto;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RestaurantPhotoResponse
{
    public function forPhoto(Place $place, PlacePhoto $photo): StreamedResponse
    {
        abort_unless($photo->place_id === $place->id, 404);
        $safe = preg_match('~\Arestaurant-photos/'.preg_quote((string) $place->id, '~').'/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)\z~iD', $photo->path) === 1;
        abort_unless($safe, 404);
        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');
        abort_unless($disk->exists($photo->path), 404);
        $absolute = $disk->path($photo->path);
        $resolved = realpath($absolute);
        $root = realpath($disk->path(''));
        abort_unless(is_string($resolved) && is_string($root) && ! is_link($absolute)
            && dirname($resolved) === $root.DIRECTORY_SEPARATOR.'restaurant-photos'.DIRECTORY_SEPARATOR.$place->id, 404);

        return $disk->response($photo->path, null, [
            'Cache-Control' => 'private, no-store, max-age=0',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; sandbox",
        ]);
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Place;
use App\Models\PlacePhoto;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PlacePhotoController extends Controller
{
    /**
     * Return a privately stored place photo to an authorized administrator.
     */
    public function show(Request $request, Place $place, PlacePhoto $photo): StreamedResponse
    {
        abort_unless(
            $request->user()?->can('update', $place) ?? false,
            403
        );

        // Protect against accessing a photo through another place ID.
        abort_unless(
            $photo->place_id === $place->id,
            404
        );

        $expectedDirectory = "restaurant-photos/{$place->id}/";

        $safePath = preg_match(
            '~\A'.preg_quote($expectedDirectory, '~').'[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)\z~iD',
            $photo->path
        ) === 1;

        abort_unless($safePath, 404);

        /** @var FilesystemAdapter $disk */
        $disk = Storage::disk('local');

        abort_unless(
            $disk->exists($photo->path),
            404
        );

        return $disk->response(
            $photo->path,
            null,
            [
                'Cache-Control' => 'private, no-store, max-age=0',
                'X-Content-Type-Options' => 'nosniff',
                'Content-Security-Policy' => "default-src 'none'; sandbox",
            ]
        );
    }
}

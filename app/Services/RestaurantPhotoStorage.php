<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use RuntimeException;

class RestaurantPhotoStorage
{
    public function store(UploadedFile $photo, int $placeId): string
    {
        $path = $photo->store(
            "restaurant-photos/{$placeId}",
            'local'
        );

        if ($path === false) {
            throw new RuntimeException(
                'Unable to store restaurant photo.'
            );
        }

        return $path;
    }
}

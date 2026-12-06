<?php

namespace App\Support;

use App\Models\Place;
use Illuminate\Support\Facades\Gate;

class RestaurantWorkspaceNavigation
{
    /** @return array{details: ?string, evidence: ?string, publication: ?string} */
    public static function links(Place $place): array
    {
        return [
            'details' => $place->publication_status === 'draft' && Gate::allows('update', $place)
                ? route('admin.restaurants.edit', $place) : null,
            'evidence' => Gate::allows('viewHalalEvidence', $place)
                ? route('admin.restaurants.evidence.index', $place) : null,
            'publication' => Gate::allows('publish', $place)
                ? route('admin.restaurants.publication.show', $place) : null,
        ];
    }
}

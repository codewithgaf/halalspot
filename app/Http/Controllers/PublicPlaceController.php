<?php

namespace App\Http\Controllers;

use App\Models\Place;
use Inertia\Inertia;
use Inertia\Response;

class PublicPlaceController extends Controller
{
    public function index(): Response
    {
        $places = Place::query()
            ->restaurants()
            ->select([
                'id',
                'name',
                'slug',
                'city',
                'description',
            ])
            ->where('publication_status', 'published')
            ->orderBy('name')
            ->get()
            ->map(fn (Place $place): array => [
                'id' => (string) $place->id,
                'name' => $place->name,
                'slug' => $place->slug,
                'city' => $place->city,
                'description' => $place->description ?? '',
                'imageUrl' => null,
            ])
            ->values()
            ->all();

        return Inertia::render('welcome', [
            'places' => $places,
        ]);
    }

    public function show(string $slug): Response
    {
        $place = Place::query()
            ->restaurants()
            ->where('slug', $slug)
            ->where('publication_status', 'published')
            ->firstOrFail();

        return Inertia::render('restaurants/show', [
            'place' => [
                'id' => (string) $place->id,
                'name' => $place->name,
                'slug' => $place->slug,
                'description' => $place->description ?? '',
                'address' => $place->address,
                'city' => $place->city,
                'province' => $place->province,
                'countryCode' => $place->country_code,
                'latitude' => $place->latitude,
                'longitude' => $place->longitude,
                'imageUrl' => null,
            ],
        ]);
    }
}

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Place;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/dashboard', [
            'metrics' => [
                'totalRestaurants' => Place::query()
                    ->restaurants()
                    ->count(),

                'publishedRestaurants' => Place::query()
                    ->restaurants()
                    ->where('publication_status', 'published')
                    ->count(),

                'draftRestaurants' => Place::query()
                    ->restaurants()
                    ->where('publication_status', 'draft')
                    ->count(),

                'archivedRestaurants' => Place::query()
                    ->restaurants()
                    ->where('publication_status', 'archived')
                    ->count(),
            ],
        ]);
    }
}

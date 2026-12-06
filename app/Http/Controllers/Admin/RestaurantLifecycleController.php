<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RestaurantLifecycleRequest;
use App\Models\Place;
use App\Services\Geography\VerifyRestaurantGeography;
use App\Services\Places\PublicationReadiness;
use App\Services\Places\RestaurantLifecycle;
use App\Support\RestaurantWorkspaceNavigation;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class RestaurantLifecycleController extends Controller
{
    public function show(Place $place, PublicationReadiness $readiness): Response
    {
        Gate::authorize('publish', $place);
        abort_unless($place->place_type === Place::TYPE_RESTAURANT, 404);

        return Inertia::render('admin/restaurants/publication', [
            'workspaceLinks' => RestaurantWorkspaceNavigation::links($place),
            'restaurant' => $place->only(['id', 'name', 'slug', 'publication_status', 'lifecycle_revision']),
            'evidenceReadiness' => $readiness->evidenceState($place),
            'locationReadiness' => app(VerifyRestaurantGeography::class)->state($place),
            'readinessErrors' => $readiness->errors($place),
            'history' => DB::table('place_lifecycle_audits')->where('place_id', $place->id)->orderByDesc('id')
                ->paginate(15, ['action', 'previous_status', 'new_status', 'reason', 'actor_id', 'created_at']),
        ]);
    }

    public function update(RestaurantLifecycleRequest $request, Place $place, RestaurantLifecycle $lifecycle): RedirectResponse
    {
        $data = $request->validated();
        $lifecycle->transition($request->user(), $place, $data['action'], (int) $data['expected_revision'], $data['reason']);
        Inertia::flash('toast', ['type' => 'success', 'message' => 'Restaurant publication status updated.']);

        return to_route('admin.restaurants.publication.show', $place);
    }
}

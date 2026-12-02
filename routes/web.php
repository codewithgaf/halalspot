<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\PlacePhotoController;
use App\Http\Controllers\Admin\RestaurantDirectoryController;
use App\Http\Controllers\Admin\RestaurantDraftController;
use App\Http\Controllers\Admin\RestaurantPhotoController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PublicPlaceController;
use App\Http\Controllers\SavedPlaceController;
use App\Http\Controllers\SavedPlacesPageController;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsurePrivilegedMfa;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/

Route::get('/', [PublicPlaceController::class, 'index'])
    ->name('home');

Route::inertia('/about', 'about')
    ->name('about');

Route::get('/restaurants/{slug}', [PublicPlaceController::class, 'show'])
    ->name('restaurants.show');

/*
|--------------------------------------------------------------------------
| Authenticated User Routes
|--------------------------------------------------------------------------
*/

Route::middleware([
    'auth',
    EnsureAccountIsActive::class,
])->group(function (): void {
    Route::get('/dashboard', [DashboardController::class, 'index'])
        ->name('dashboard');

    Route::get('/account/saved-places', [SavedPlacesPageController::class, 'index'])
        ->name('account.saved-places');

    Route::get('/saved-places', [SavedPlaceController::class, 'index'])
        ->name('saved-places.index');

    Route::post('/saved-places/{place}', [SavedPlaceController::class, 'store'])
        ->name('saved-places.store');

    Route::delete('/saved-places/{place}', [SavedPlaceController::class, 'destroy'])
        ->name('saved-places.destroy');
});

/*
|--------------------------------------------------------------------------
| Administrator Routes
|--------------------------------------------------------------------------
|
| All administrator routes require:
| - Authentication
| - An active account
| - Privileged MFA assurance
| - The administrator role
|
*/

Route::middleware([
    'auth',
    EnsureAccountIsActive::class,
    EnsurePrivilegedMfa::class,
    'role:administrator',
])
    ->prefix('admin')
    ->name('admin.')
    ->group(function (): void {

        // Administrator dashboard: GET /admin
        Route::get('/', [AdminDashboardController::class, 'index'])
            ->name('dashboard');

        // Shared private place photo retrieval.
        Route::get('/places/{place}/photos/{photo}', [PlacePhotoController::class, 'show'])
            ->whereNumber('place')
            ->whereNumber('photo')
            ->name('places.photos.show');

        // Restaurant draft management.
        Route::prefix('restaurants')->name('restaurants.')->group(function (): void {

            // GET /admin/restaurants
            Route::get('/', [RestaurantDirectoryController::class, 'index'])
                ->name('index');

            // GET /admin/restaurants/create
            Route::get('/create', [RestaurantDraftController::class, 'create'])
                ->name('create');

            // GET /admin/restaurants/{place}/edit
            Route::get('/{place}/edit', [RestaurantDraftController::class, 'edit'])
                ->whereNumber('place')
                ->name('edit');

            // PATCH /admin/restaurants/{place}/photos/{photo}/cover
            Route::patch('/{place}/photos/{photo}/cover', [RestaurantPhotoController::class, 'setCover'])
                ->whereNumber('place')
                ->whereNumber('photo')
                ->name('photos.cover');

            // POST /admin/restaurants/{place}/photos
            Route::post('/{place}/photos', [RestaurantPhotoController::class, 'store'])
                ->whereNumber('place')
                ->name('photos.store');

            // POST /admin/restaurants
            Route::post('/', [RestaurantDraftController::class, 'store'])
                ->name('store');

            // PATCH /admin/restaurants/{place}
            Route::patch('/{place}', [RestaurantDraftController::class, 'update'])
                ->whereNumber('place')
                ->name('update');

            Route::delete('/{place}/photos/{photo}', [RestaurantPhotoController::class, 'destroy'])
                ->whereNumber('place')
                ->whereNumber('photo')
                ->name('photos.destroy');
        });

        // Account management.
        Route::prefix('users')
            ->name('users.')
            ->group(function (): void {

                // GET /admin/users
                Route::get('/', [AdminUserController::class, 'index'])
                    ->name('index');

                // GET /admin/users/{user}
                Route::get('/{user}', [AdminUserController::class, 'show'])
                    ->whereNumber('user')
                    ->name('show');

                // PATCH /admin/users/{user}/suspend
                Route::patch('/{user}/suspend', [AdminUserController::class, 'suspend'])
                    ->whereNumber('user')
                    ->name('suspend');

                // PATCH /admin/users/{user}/reactivate
                Route::patch('/{user}/reactivate', [AdminUserController::class, 'reactivate'])
                    ->whereNumber('user')
                    ->name('reactivate');
            });
    });

/*
|--------------------------------------------------------------------------
| Account Settings Routes
|--------------------------------------------------------------------------
*/

require __DIR__.'/settings.php';

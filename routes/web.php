<?php

use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\EvidenceAttentionController;
use App\Http\Controllers\Admin\EvidenceReportController;
use App\Http\Controllers\Admin\HalalIssuerController;
use App\Http\Controllers\Admin\PlacePhotoController;
use App\Http\Controllers\Admin\RestaurantDirectoryController;
use App\Http\Controllers\Admin\RestaurantDraftController;
use App\Http\Controllers\Admin\RestaurantEvidenceController;
use App\Http\Controllers\Admin\RestaurantLifecycleController;
use App\Http\Controllers\Admin\RestaurantPhotoController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PublicEvidenceReportController;
use App\Http\Controllers\PublicPlaceController;
use App\Http\Controllers\PublicRestaurantPhotoController;
use App\Http\Controllers\RestaurantDirectionsController;
use App\Http\Controllers\SavedPlaceController;
use App\Http\Controllers\SavedPlacesPageController;
use App\Http\Controllers\Settings\LocalitySearchController;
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

Route::get('/localities/search', [LocalitySearchController::class, 'index'])
    ->middleware('throttle:60,1')->name('public.localities.search');
Route::get('/restaurants/{place}/photos/{photo}', [PublicRestaurantPhotoController::class, 'show'])
    ->whereNumber('place')->whereNumber('photo')->name('restaurants.photos.show');

Route::post('/restaurants/{place}/halal-reports', [PublicEvidenceReportController::class, 'store'])
    ->whereNumber('place')->middleware('throttle:halal-reports')->name('restaurants.halal-reports.store');

Route::post('/restaurants/{place}/directions', [RestaurantDirectionsController::class, 'store'])
    ->whereNumber('place')->middleware('throttle:20,1')->name('restaurants.directions.store');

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

        Route::get('/halal-issuers', [HalalIssuerController::class, 'index'])->name('halal-issuers.index');
        Route::post('/halal-issuers', [HalalIssuerController::class, 'store'])->middleware('throttle:10,1')->name('halal-issuers.store');
        Route::patch('/halal-issuers/{issuer}/reference', [HalalIssuerController::class, 'reference'])->whereNumber('issuer')->middleware('throttle:20,1')->name('halal-issuers.reference');
        Route::patch('/halal-issuers/{issuer}', [HalalIssuerController::class, 'update'])
            ->whereNumber('issuer')->middleware('throttle:20,1')->name('halal-issuers.update');

        Route::get('/halal-reports', [EvidenceReportController::class, 'index'])->name('halal-reports.index');
        Route::patch('/halal-reports/{report}', [EvidenceReportController::class, 'update'])
            ->whereNumber('report')->middleware('throttle:20,1')->name('halal-reports.update');
        Route::get('/halal-attention', [EvidenceAttentionController::class, 'index'])->name('halal-attention.index');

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

            Route::get('/{place}/publication', [RestaurantLifecycleController::class, 'show'])
                ->whereNumber('place')->name('publication.show');
            Route::patch('/{place}/publication', [RestaurantLifecycleController::class, 'update'])
                ->whereNumber('place')->middleware('throttle:20,1')->name('publication.update');

            Route::get('/{place}/evidence', [RestaurantEvidenceController::class, 'index'])
                ->whereNumber('place')->name('evidence.index');

            Route::post('/{place}/evidence', [RestaurantEvidenceController::class, 'store'])
                ->whereNumber('place')->middleware('throttle:10,1')->name('evidence.store');

            Route::post('/{place}/evidence/{evidence}/decisions', [RestaurantEvidenceController::class, 'decide'])
                ->whereNumber('place')->whereNumber('evidence')
                ->middleware('throttle:20,1')->name('evidence.decide');

            Route::get('/{place}/evidence/{evidence}/document', [RestaurantEvidenceController::class, 'document'])
                ->whereNumber('place')->whereNumber('evidence')->name('evidence.document');

            // GET /admin/restaurants/{place}/edit
            Route::post('/{place}/location-confirmation', [RestaurantDraftController::class, 'confirmLocation'])
                ->whereNumber('place')->middleware('throttle:10,1')->name('location.confirm');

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

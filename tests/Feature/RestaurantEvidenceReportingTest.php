<?php

use App\Models\Place;
use App\Models\RestaurantHalalReport;
use App\Models\User;
use App\Services\Halal\EvidenceReporting;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use PragmaRX\Google2FA\Google2FA;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\EligibleRestaurant;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->place = Place::create(['name' => 'Reporting fixture', 'slug' => 'reporting-fixture', 'city' => 'City of Iligan', 'address' => 'Synthetic Street', 'latitude' => 8.228, 'longitude' => 124.245]);
    EligibleRestaurant::prepare($this->place);
    $this->place->forceFill(['publication_status' => 'published', 'published_at' => now()])->save();
    $this->admin = User::factory()->create();
    $this->admin->assignRole('administrator');
    $this->url = route('restaurants.halal-reports.store', $this->place);
});

function claimReport(): array
{
    return ['category' => 'certificate_concern', 'description' => 'A fictional source appears inconsistent and needs an authorized investigation.', 'website' => ''];
}

it('keeps report collection closed when its approved policy gate is explicitly disabled', function () {
    config()->set('halal.report_policy_version', null);
    $this->postJson($this->url, claimReport())->assertServiceUnavailable();
    expect(RestaurantHalalReport::count())->toBe(0);
});

it('accepts private guest reports with duplicate protection and no automatic loss of trust', function () {
    config()->set('halal.report_policy_version', 'fixture-reports-v1');
    $payload = [...claimReport(), 'reporter_user_id' => $this->admin->id, 'status' => 'resolved', 'reviewed_by' => $this->admin->id];
    $this->postJson($this->url, $payload)->assertCreated()->assertExactJson(['message' => 'Your report was received for private staff review.']);
    $this->postJson($this->url, $payload)->assertCreated();
    expect(RestaurantHalalReport::count())->toBe(1)->and(RestaurantHalalReport::first()->status)->toBe('open')
        ->and(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeTrue()
        ->and(DB::table('restaurant_halal_decisions')->count())->toBe(1);
    $this->get('/restaurants/'.$this->place->slug)->assertInertia(fn (Assert $page) => $page->missing('reports')->missing('place.reports')->missing('place.reporters'));
});

it('validates report data without flashing private descriptions into the session', function (string $invalid) {
    config()->set('halal.report_policy_version', 'fixture-reports-v1');
    $payload = claimReport();
    match ($invalid) {
        'category' => $payload['category'] = 'unapproved-category',
        'length' => $payload['description'] = str_repeat('x', 2001),
        'spam' => $payload['website'] = 'https://spam.example.test',
    };
    $this->post($this->url, $payload)->assertUnprocessable()->assertSessionMissing('_old_input');
    expect(RestaurantHalalReport::count())->toBe(0);
})->with(['category', 'length', 'spam']);

it('limits guest report frequency and rejects private or newly ineligible destinations', function () {
    config()->set('halal.report_policy_version', 'fixture-reports-v1');
    for ($i = 0; $i < 3; $i++) {
        $this->postJson($this->url, claimReport())->assertCreated();
    }
    $this->postJson($this->url, claimReport())->assertTooManyRequests();
    $this->travel(61)->seconds();
    $this->place->forceFill(['publication_status' => 'draft'])->save();
    $this->postJson($this->url, claimReport())->assertNotFound();
    expect(RestaurantHalalReport::count())->toBe(1);
});

it('requires report permission and real MFA and audits concurrent-sensitive report decisions', function () {
    config()->set('halal.report_policy_version', 'fixture-reports-v1');
    $this->postJson($this->url, claimReport())->assertCreated();
    $report = RestaurantHalalReport::firstOrFail();
    $url = route('admin.halal-reports.update', $report);
    $data = ['status' => 'reviewing', 'expected_revision' => 0, 'reason' => 'Investigating authoritative certificate and source records.'];
    $this->actingAs($this->admin)->patch($url, $data)->assertForbidden();
    auth()->logout();
    app(EnableTwoFactorAuthentication::class)($this->admin);
    $this->admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    $this->post('/login', ['email' => $this->admin->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($this->admin->fresh()->two_factor_secret);
    $this->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
    $this->patch($url, $data)->assertRedirect();
    $this->get(route('admin.halal-reports.index', ['status' => 'reviewing']))->assertInertia(fn (Assert $page) => $page->has('reports.data', 1)->where('reports.data.0.description', claimReport()['description']));
    expect(fn () => app(EvidenceReporting::class)->review($this->admin, $report, [...$data, 'status' => 'resolved']))->toThrow(HttpException::class);
    app(EvidenceReporting::class)->review($this->admin, $report, [...$data, 'status' => 'resolved', 'expected_revision' => 1]);
    expect($report->fresh()->status)->toBe('resolved')->and(DB::table('restaurant_halal_report_decisions')->count())->toBe(2)
        ->and(Place::publiclyEligible()->whereKey($this->place->id)->exists())->toBeTrue();
    $this->admin->roles->each(fn ($role) => $role->revokePermissionTo('reports.moderate'));
    $this->actingAs($this->admin->fresh())->get(route('admin.halal-reports.index'))->assertForbidden();
});

it('surfaces 30-day 7-day and overdue declaration reminders without a scheduler', function () {
    config()->set('halal.declarations_enabled', true);
    DB::table('restaurant_halal_evidence')->where('place_id', $this->place->id)->update([
        'kind' => 'declaration', 'declarant_name' => 'Fictional owner', 'declarant_capacity' => 'Owner', 'declared_on' => now('Asia/Manila')->toDateString(),
    ]);
    app(EnableTwoFactorAuthentication::class)($this->admin);
    $this->admin->forceFill(['two_factor_confirmed_at' => now()])->save();
    $this->post('/login', ['email' => $this->admin->email, 'password' => 'password'])->assertRedirect('/two-factor-challenge');
    $secret = Fortify::currentEncrypter()->decrypt($this->admin->fresh()->two_factor_secret);
    $this->post('/two-factor-challenge', ['code' => app(Google2FA::class)->getCurrentOtp($secret)])->assertRedirect();
    $this->travel(149)->days();
    $this->get(route('admin.halal-attention.index'))->assertInertia(fn (Assert $page) => $page->has('renewals.data', 1)->where('renewals.data.0.window', '30-day renewal reminder'));
    $this->travel(23)->days();
    $this->get(route('admin.halal-attention.index'))->assertInertia(fn (Assert $page) => $page->where('renewals.data.0.window', '7-day renewal reminder'));
    $this->travel(8)->days();
    $this->get(route('admin.halal-attention.index'))->assertInertia(fn (Assert $page) => $page->where('renewals.data.0.window', 'Overdue')->has('unavailable.data', 1));
    $this->get('/restaurants/'.$this->place->slug)->assertNotFound();
});

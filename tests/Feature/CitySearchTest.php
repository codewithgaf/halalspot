<?php

use App\Models\User;

test('authenticated user can search Philippine localities', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson('/settings/localities/search?q=Iligan')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.code', '1030900000')
        ->assertJsonPath('data.0.name', 'City of Iligan');
});

test('guest cannot search localities through the settings endpoint', function () {
    $this->getJson(route('localities.search', [
        'q' => 'Iligan',
    ]))->assertUnauthorized();
});

test('suspended user cannot search localities', function () {
    $user = User::factory()->create();

    $user->forceFill([
        'account_status' => 'suspended',
    ])->save();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'Iligan',
        ]))
        ->assertForbidden();
});

test('city search is case insensitive', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'iligan',
        ]))
        ->assertOk()
        ->assertJsonPath('data.0.code', '1030900000');
});

test('city search returns at most 10 suggestions', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'City',
        ]))
        ->assertOk();

    $response->assertJsonCount(10, 'data');
});

test('city search rejects queries shorter than 2 characters', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'I',
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('q');
});

test('location search includes municipalities', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'Adams',
        ]))
        ->assertOk()
        ->assertJsonFragment([
            'code' => '0102801000',
            'name' => 'Adams',
            'province' => 'Ilocos Norte',
        ]);
});

test('location search returns Tubod municipalities in different provinces', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'Tubod',
        ]))
        ->assertOk()
        ->assertJsonFragment([
            'code' => '1003522000',
            'name' => 'Tubod',
            'province' => 'Lanao del Norte',
        ])
        ->assertJsonFragment([
            'code' => '1606727000',
            'name' => 'Tubod',
            'province' => 'Surigao del Norte',
        ]);
});

test('province filtering limits case insensitive search results to Sorsogon', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'SA',
            'province' => 'Sorsogon',
        ]))
        ->assertOk()
        ->assertExactJson(['data' => [
            [
                'code' => '0506204000',
                'name' => 'Bulusan',
                'region' => 'Region V (Bicol Region)',
                'province' => 'Sorsogon',
            ],
            [
                'code' => '0506215000',
                'name' => 'Santa Magdalena',
                'region' => 'Region V (Bicol Region)',
                'province' => 'Sorsogon',
            ],
        ]]);
});

test('Cebu filtering includes Moalboal when searching mo', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'mo',
            'province' => 'Cebu',
        ]))
        ->assertOk()
        ->assertJsonFragment([
            'code' => '0702233000',
            'name' => 'Moalboal',
            'province' => 'Cebu',
        ]);

    expect(array_unique(array_column($response->json('data'), 'province')))
        ->toBe(['Cebu']);
});

test('independent city filtering returns only cities without a province and preserves the limit', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'City',
            'province' => '__independent__',
        ]))
        ->assertOk()
        ->assertJsonCount(10, 'data');

    foreach ($response->json('data') as $city) {
        expect($city['province'])->toBeNull();
    }
});

test('an empty province preserves unfiltered profile searches', function () {
    $user = User::factory()->create();

    $unfiltered = $this->actingAs($user)
        ->getJson(route('localities.search', ['q' => 'Tubod']))
        ->assertOk();

    $this->getJson(route('localities.search', [
        'q' => 'Tubod',
        'province' => '',
    ]))
        ->assertOk()
        ->assertExactJson($unfiltered->json());
});

test('locality search rejects invalid province parameters', function (mixed $province) {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->getJson(route('localities.search', [
            'q' => 'sa',
            'province' => $province,
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('province');
})->with([
    'unknown province' => 'Not a province',
    'province must match dataset case' => 'sorsogon',
    'invalid independent sentinel' => '__INDEPENDENT__',
    'array parameter' => [['Sorsogon']],
]);

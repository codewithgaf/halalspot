import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });

const createUrl = '/admin/restaurants/create';
const santaMagdalena = {
    code: '0506215000',
    name: 'Santa Magdalena',
    region: 'Region V (Bicol Region)',
    province: 'Sorsogon',
};
const moalboal = {
    code: '0702233000',
    name: 'Moalboal',
    region: 'Region VII (Central Visayas)',
    province: 'Cebu',
};
const cebuCity = {
    code: '0730600000',
    name: 'City of Cebu',
    region: 'Region VII (Central Visayas)',
    province: null,
};

// Use the real form with controlled Inertia/search responses and no database writes.
async function mockCreatePage(page: Page) {
    let errors: Record<string, string> = {};
    const submissions: Record<string, FormDataEntryValue>[] = [];

    function payload() {
        return {
            component: 'admin/restaurants/create',
            props: {
                provinces: ['Cebu', 'Sorsogon'],
                cuisines: [],
                restaurantCategories: [],
                errors,
                auth: { user: null, canSavePlaces: false },
                name: 'HalalSpot',
            },
            url: createUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    await page.route(/\/admin\/restaurants(?:\/create)?$/, async (route) => {
        if (route.request().method() === 'POST') {
            const request = route.request();
            const formData = await new Request(request.url(), {
                method: 'POST',
                headers: {
                    'Content-Type': request.headers()['content-type'],
                },
                body: request.postDataBuffer(),
            }).formData();
            submissions.push(Object.fromEntries(formData));
            errors = { locality_code: 'Please choose a valid locality.' };
            await route.fulfill({
                json: payload(),
                headers: { 'X-Inertia': 'true' },
            });
            return;
        }

        const shell = await page.request.get('/login');
        expect(shell.ok()).toBe(true);
        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload()).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );
        await route.fulfill({ contentType: 'text/html', body: html });
    });

    await page.goto(createUrl);
    await expect(
        page.getByRole('heading', { name: 'Create restaurant', exact: true }),
    ).toBeVisible();

    return submissions;
}

async function respondToSearch(route: Route) {
    const url = new URL(route.request().url());
    const province = url.searchParams.get('province');
    const query = url.searchParams.get('q')!.toLowerCase();
    const data = [santaMagdalena, moalboal, cebuCity].filter(
        (city) =>
            city.name.toLowerCase().includes(query) &&
            (!province ||
                city.province ===
                    (province === '__independent__' ? null : province)),
    );
    await route.fulfill({ json: { data } });
}

test('province changes clear the city, submitted code and stale validation errors', async ({
    page,
}) => {
    await page.route('**/settings/localities/search?*', respondToSearch);
    const submissions = await mockCreatePage(page);
    const province = page.getByRole('combobox', {
        name: 'Province or independent city group',
        exact: true,
    });
    const city = page.getByRole('combobox', {
        name: 'Restaurant city or municipality',
    });
    const code = page.locator('input[name="locality_code"]');

    await expect(province).toHaveValue('');
    await province.selectOption('Sorsogon');
    await city.fill('sa');
    await expect(
        page.getByRole('option', { name: /Santa Magdalena/ }),
    ).toBeVisible();
    await city.press('ArrowDown');
    await city.press('Enter');
    await expect(code).toHaveValue(santaMagdalena.code);
    await page.getByLabel('Restaurant name').fill('Locality filter restaurant');
    await page.getByRole('button', { name: 'Save private draft' }).click();
    await expect(
        page.getByText('Please choose a valid locality.'),
    ).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).toEqual({
        restaurant_category_id: '',
        cuisine_ids_present: '1',
        name: 'Locality filter restaurant',
        description: '',
        locality_code: santaMagdalena.code,
        address: '',
        latitude: '',
        longitude: '',
    });
    expect(submissions[0]).not.toHaveProperty('cover_photo_index');

    await province.selectOption('Cebu');
    await expect(city).toHaveValue('');
    await expect(code).toHaveValue('');
    await expect(page.getByText('Please choose a valid locality.')).toHaveCount(
        0,
    );
    await expect(
        page.getByRole('button', { name: 'Remove selected city' }),
    ).toHaveCount(0);

    // A typed name cannot resubmit the code selected under the previous province.
    await city.fill('unselected');
    await page.getByRole('button', { name: 'Save private draft' }).click();
    await expect(
        page.getByText(
            'Please select a city or municipality from the suggestions.',
        ),
    ).toBeVisible();
    expect(submissions).toHaveLength(1);
    await province.selectOption('__independent__');
    await expect(
        page.getByText(
            'Please select a city or municipality from the suggestions.',
        ),
    ).toHaveCount(0);

    await province.selectOption('Cebu');
    const request = page.waitForRequest('**/settings/localities/search?*');
    await city.fill('mo');
    expect(new URL((await request).url()).searchParams.get('province')).toBe(
        'Cebu',
    );
    await expect(page.getByRole('option', { name: /Moalboal/ })).toBeVisible();
    await city.press('ArrowUp');
    await city.press('Enter');
    await expect(code).toHaveValue(moalboal.code);
});

test('independent and unfiltered requests preserve keyboard selection and dismissal', async ({
    page,
}) => {
    await page.route('**/settings/localities/search?*', respondToSearch);
    await mockCreatePage(page);
    const province = page.getByRole('combobox', {
        name: 'Province or independent city group',
        exact: true,
    });
    const city = page.getByRole('combobox', {
        name: 'Restaurant city or municipality',
    });

    const unfiltered = page.waitForRequest('**/settings/localities/search?*');
    await city.fill('sa');
    expect(new URL((await unfiltered).url()).searchParams.has('province')).toBe(
        false,
    );
    await expect(
        page.getByRole('option', { name: /Santa Magdalena/ }),
    ).toBeVisible();
    await city.press('Escape');
    await expect(page.getByRole('listbox')).toHaveCount(0);

    await province.selectOption('__independent__');
    const independent = page.waitForRequest('**/settings/localities/search?*');
    await city.fill('ce');
    expect(
        new URL((await independent).url()).searchParams.get('province'),
    ).toBe('__independent__');
    await expect(page.getByRole('option', { name: /Cebu City/ })).toBeVisible();
    await city.press('ArrowDown');
    await city.press('Enter');
    await expect(page.locator('input[name="locality_code"]')).toHaveValue(
        cebuCity.code,
    );
    await province.selectOption('');
    await expect(city).toHaveValue('');
    await expect(page.locator('input[name="locality_code"]')).toHaveValue('');
});

test('a response from the previous province cannot restore stale suggestions', async ({
    page,
}) => {
    let release: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/settings/localities/search?*', async (route) => {
        if (
            new URL(route.request().url()).searchParams.get('province') ===
            'Sorsogon'
        ) {
            await pending;
        }
        await respondToSearch(route);
    });
    await mockCreatePage(page);
    const province = page.getByRole('combobox', {
        name: 'Province or independent city group',
        exact: true,
    });
    const city = page.getByRole('combobox', {
        name: 'Restaurant city or municipality',
    });

    await province.selectOption('Sorsogon');
    const oldRequest = page.waitForRequest('**/settings/localities/search?*');
    await city.fill('sa');
    await oldRequest;
    await province.selectOption('Cebu');
    await city.fill('mo');
    await expect(page.getByRole('option', { name: /Moalboal/ })).toBeVisible();
    release();
    await expect(
        page.getByRole('option', { name: /Santa Magdalena/ }),
    ).toHaveCount(0);
    await city.press('ArrowDown');
    await city.press('Enter');
    await expect(page.locator('input[name="locality_code"]')).toHaveValue(
        moalboal.code,
    );
});

test('submits restaurant details and selected cover photo', async ({
    page,
}) => {
    await page.route('**/settings/localities/search?*', respondToSearch);

    const submissions = await mockCreatePage(page);

    // Enter restaurant information.
    await page.getByLabel('Restaurant name').fill('Al Barakah Restaurant');

    await page.getByLabel('Description').fill('Family-friendly restaurant.');

    await page.getByLabel('Street address').fill('123 Sample Street');

    // Select a valid locality.
    await page
        .getByRole('combobox', {
            name: 'Province or independent city group',
            exact: true,
        })
        .selectOption('Sorsogon');

    const city = page.getByRole('combobox', {
        name: 'Restaurant city or municipality',
    });

    await city.fill('Santa Magdalena');

    await expect(
        page.getByRole('option', { name: /Santa Magdalena/ }),
    ).toBeVisible();

    await city.press('ArrowDown');
    await city.press('Enter');

    // Use a tiny PNG fixture.
    const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ' +
            'AAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==',
        'base64',
    );

    await page.locator('#restaurant-photos').setInputFiles([
        {
            name: 'front.png',
            mimeType: 'image/png',
            buffer: imageBuffer,
        },
        {
            name: 'interior.png',
            mimeType: 'image/png',
            buffer: imageBuffer,
        },
    ]);

    await expect(page.getByText('2 of 5 photos selected')).toBeVisible();

    // Choose the second photo as cover.
    await page.getByRole('radio', { name: 'Cover photo' }).nth(1).check();

    await page.getByRole('button', { name: 'Save private draft' }).click();

    await expect.poll(() => submissions.length).toBe(1);

    const data = submissions[0];

    expect(data.name).toBe('Al Barakah Restaurant');
    expect(data.description).toBe('Family-friendly restaurant.');
    expect(data.address).toBe('123 Sample Street');
    expect(data.locality_code).toBe(santaMagdalena.code);

    // Array indexes use multipart form-data notation.
    expect(data['photos[0]']).toHaveProperty('name', 'front.png');
    expect(data['photos[1]']).toHaveProperty('name', 'interior.png');
    expect(data.cover_photo_index).toBe('1');
});

test('reassigns cover photo when the selected cover is removed', async ({
    page,
}) => {
    await page.route('**/settings/localities/search?*', respondToSearch);

    const submissions = await mockCreatePage(page);

    await page.getByLabel('Restaurant name').fill('Photo Removal Restaurant');

    const city = page.getByRole('combobox', {
        name: 'Restaurant city or municipality',
    });

    await city.fill('Santa Magdalena');

    await expect(
        page.getByRole('option', { name: /Santa Magdalena/ }),
    ).toBeVisible();

    await city.press('ArrowDown');
    await city.press('Enter');

    const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ' +
            'AAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==',
        'base64',
    );

    await page.locator('#restaurant-photos').setInputFiles(
        ['first.png', 'second.png', 'third.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(page.getByText('3 of 5 photos selected')).toBeVisible();

    // Select the second photo as the cover.
    const coverRadios = page.getByRole('radio', {
        name: 'Cover photo',
    });

    await coverRadios.nth(1).check();
    await expect(coverRadios.nth(1)).toBeChecked();

    // Remove the selected cover.
    await page.getByRole('button', { name: 'Remove second.png' }).click();

    await expect(page.getByText('2 of 5 photos selected')).toBeVisible();

    // The first remaining photo becomes the cover.
    await expect(coverRadios.first()).toBeChecked();

    await page.getByRole('button', { name: 'Save private draft' }).click();

    await expect.poll(() => submissions.length).toBe(1);

    const data = submissions[0];

    expect(data['photos[0]']).toHaveProperty('name', 'first.png');
    expect(data['photos[1]']).toHaveProperty('name', 'third.png');

    expect(data['photos[2]']).toBeUndefined();
    expect(data.cover_photo_index).toBe('0');
});

test('enforces the five-photo limit without losing selected photos', async ({
    page,
}) => {
    await page.route('**/settings/localities/search?*', respondToSearch);

    await mockCreatePage(page);

    const imageBuffer = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ' +
            'AAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==',
        'base64',
    );

    const photo = (name: string) => ({
        name,
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    const photoInput = page.locator('#restaurant-photos');

    // Select four valid photos.
    await photoInput.setInputFiles([
        photo('first.png'),
        photo('second.png'),
        photo('third.png'),
        photo('fourth.png'),
    ]);

    await expect(page.getByText('4 of 5 photos selected')).toBeVisible();

    // Adding two more would exceed the limit.
    await photoInput.setInputFiles([photo('fifth.png'), photo('sixth.png')]);

    await expect(
        page.getByRole('alert').filter({
            hasText: 'You can select up to 5 photos.',
        }),
    ).toBeVisible();

    // The original four photos must remain selected.
    await expect(page.getByText('4 of 5 photos selected')).toBeVisible();

    await expect(
        page.getByRole('button', { name: 'Remove first.png' }),
    ).toBeVisible();

    // Adding only one more photo should succeed.
    await photoInput.setInputFiles([photo('fifth.png')]);

    await expect(page.getByText('5 of 5 photos selected')).toBeVisible();

    await expect(page.getByText('You can select up to 5 photos.')).toHaveCount(
        0,
    );
});

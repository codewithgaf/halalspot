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
        name: 'Locality filter restaurant',
        description: '',
        locality_code: santaMagdalena.code,
        address: '',
        cover_photo_index: '',
    });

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

import { expect, test } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });

const editUrl = '/admin/restaurants/42/edit';
const updateUrl = '/admin/restaurants/42';

const restaurant = {
    id: 42,
    name: 'Al Barakah Restaurant',
    city: 'Iligan City',
    province: 'Lanao del Norte',
    description: 'Family-friendly restaurant.',
    address: '123 Sample Street',
};

test('prefills restaurant details and submits edited values', async ({
    page,
}) => {
    let submittedData: Record<string, unknown> | null = null;

    function payload() {
        return {
            component: 'admin/restaurants/edit',
            props: {
                restaurant,
                errors: {},
                auth: {
                    user: null,
                    canSavePlaces: false,
                },
                name: 'HalalSpot',
            },
            url: editUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    // Mock the edit page while loading the real React application.
    await page.route(`**${editUrl}`, async (route) => {
        if (route.request().headers()['x-inertia']) {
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

        await route.fulfill({
            contentType: 'text/html',
            body: html,
        });
    });

    // Capture the PATCH request without changing the database.
    await page.route(`**${updateUrl}`, async (route) => {
        if (route.request().method() !== 'PATCH') {
            await route.fallback();
            return;
        }

        submittedData = route.request().postDataJSON();

        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    });

    await page.goto(editUrl);

    // Verify saved restaurant values.
    await expect(page.getByLabel(/Restaurant name/)).toHaveValue(
        restaurant.name,
    );
    await expect(page.getByLabel('Description')).toHaveValue(
        restaurant.description,
    );
    await expect(page.getByLabel('Street address')).toHaveValue(
        restaurant.address,
    );

    // Edit restaurant information.
    await page.getByLabel(/Restaurant name/).fill('Updated Al Barakah');
    await page.getByLabel('Description').fill('Updated description.');
    await page.getByLabel('Street address').fill('456 New Street');

    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect
        .poll(() => submittedData)
        .toEqual({
            name: 'Updated Al Barakah',
            description: 'Updated description.',
            address: '456 New Street',
        });
});

test('displays server validation errors without losing form values', async ({
    page,
}) => {
    const editUrl = '/admin/restaurants/42/edit';
    let errors: Record<string, string> = {};
    let patchCount = 0;

    const restaurant = {
        id: 42,
        name: 'Al Barakah Restaurant',
        city: 'Iligan City',
        province: 'Lanao del Norte',
        description: 'Family-friendly restaurant.',
        address: '123 Sample Street',
    };

    function payload() {
        return {
            component: 'admin/restaurants/edit',
            props: {
                restaurant,
                errors,
                auth: { user: null, canSavePlaces: false },
                name: 'HalalSpot',
            },
            url: editUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    await page.route(`**${editUrl}`, async (route) => {
        if (route.request().headers()['x-inertia']) {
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

        await route.fulfill({
            contentType: 'text/html',
            body: html,
        });
    });

    await page.route('**/admin/restaurants/42', async (route) => {
        if (route.request().method() !== 'PATCH') {
            await route.fallback();
            return;
        }

        patchCount++;

        errors = {
            name: 'The restaurant name is required.',
        };

        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    });

    await page.goto(editUrl);

    const nameInput = page.getByLabel(/Restaurant name/);
    const addressInput = page.getByLabel('Street address');

    await nameInput.fill('   ');
    await addressInput.fill('456 Updated Street');

    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(
        page.getByRole('alert').filter({
            hasText: 'The restaurant name is required.',
        }),
    ).toBeVisible();

    await expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    await expect(addressInput).toHaveValue('456 Updated Street');

    expect(patchCount).toBe(1);
});

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });

const createUrl = '/admin/restaurants/create';
const cuisines = [
    'Filipino',
    'Maranao',
    'Tausug',
    'Maguindanaon',
    'Indonesian',
    'Malaysian',
].map((name, index) => ({ id: index + 1, name, slug: name.toLowerCase() }));
const categories = [
    { id: 10, name: 'Casual dining', slug: 'casual-dining' },
    { id: 11, name: 'Fast food', slug: 'fast-food' },
];

// These tests exercise the real React page with mocked Inertia responses.
// Authorization, persistence, redirects and transactions are tested by Pest.
function payload(errors: Record<string, string> = {}) {
    return {
        component: 'admin/restaurants/create',
        props: {
            provinces: ['Lanao del Norte'],
            cuisines,
            restaurantCategories: categories,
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

async function mockCreate(page: Page) {
    await page.route(`**${createUrl}`, async (route) => {
        const shell = await page.request.get('/login');
        expect(shell.ok()).toBe(true);
        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload()).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );
        await route.fulfill({ contentType: 'text/html', body: html });
    });
    await page.route('**/settings/localities/search?*', async (route) => {
        const url = new URL(route.request().url());
        await route.fulfill({
            json: {
                data:
                    url.searchParams.get('province') === 'Lanao del Norte'
                        ? [
                              {
                                  code: '1035040000',
                                  name: 'City of Iligan',
                                  province: 'Lanao del Norte',
                                  region: 'Northern Mindanao',
                              },
                          ]
                        : [
                              {
                                  code: '1035040000',
                                  name: 'City of Iligan',
                                  province: null,
                                  region: 'Northern Mindanao',
                              },
                          ],
            },
        });
    });
    await page.goto(createUrl);
}

async function fillRequired(page: Page) {
    await page.getByLabel('Restaurant name').fill('Crescent Kitchen');
    await page
        .getByRole('combobox', { name: 'Restaurant city or municipality' })
        .fill('Iligan');
    await page.getByRole('option', { name: /Iligan City/ }).click();
}

const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
    'base64',
);

test('classification supports clear search limits removal and keyboard selection without defaults', async ({
    page,
}) => {
    await mockCreate(page);
    const category = page.getByLabel('Primary restaurant category (optional)');
    await expect(category).toHaveValue('');
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(0);
    await category.selectOption('10');
    await expect(category).toHaveValue('10');
    await category.selectOption('');
    await expect(category).toHaveValue('');

    const search = page.getByRole('searchbox', { name: 'Search cuisines' });
    await search.fill('no cuisine');
    await expect(
        page.getByText('No cuisines match your search.'),
    ).toBeVisible();
    await search.fill('fil');
    await expect(page.getByRole('checkbox')).toHaveCount(1);
    await search.press('Tab');
    await expect(
        page.getByRole('checkbox', { name: 'Filipino', exact: true }),
    ).toBeFocused();
    await page.keyboard.press('Space');
    await expect(
        page.getByRole('button', { name: 'Remove Filipino cuisine' }),
    ).toBeVisible();
    await search.fill('');
    for (const cuisine of cuisines.slice(1, 5))
        await page
            .getByRole('checkbox', { name: cuisine.name, exact: true })
            .check();
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(5);
    await expect(
        page.getByRole('checkbox', { name: 'Malaysian', exact: true }),
    ).toBeDisabled();
    await expect(
        page.getByText('5 of 5 cuisines selected.', { exact: false }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Remove Filipino cuisine' }).click();
    await expect(search).toBeFocused();
    await expect(
        page.getByRole('checkbox', { name: 'Malaysian', exact: true }),
    ).toBeEnabled();
    await page
        .getByRole('checkbox', { name: 'Malaysian', exact: true })
        .check();
    await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(5);
    await expect(
        page
            .getByRole('list', { name: 'Selected cuisines' })
            .getByRole('button'),
    ).toHaveCount(5);
});

test('form preserves location photos and classification across server errors and prevents repeated submissions', async ({
    page,
}) => {
    await mockCreate(page);
    const submit = page.getByRole('button', { name: 'Save private draft' });
    await submit.click();
    await expect(page.getByLabel('Restaurant name')).toBeFocused();
    await expect(page.getByLabel('Description (optional)')).toHaveAttribute(
        'maxlength',
        '5000',
    );
    await page
        .getByLabel('Province or independent city group')
        .selectOption('__independent__');
    await fillRequired(page);
    await page.getByLabel('Street address (optional)').fill('Sample Street');
    await page
        .getByLabel('Primary restaurant category (optional)')
        .selectOption('10');
    await page.getByRole('checkbox', { name: 'Filipino', exact: true }).check();
    await page.getByLabel('Choose restaurant photos').setInputFiles([
        { name: 'front.png', mimeType: 'image/png', buffer: png },
        { name: 'inside.png', mimeType: 'image/png', buffer: png },
    ]);
    await expect(page.getByText('2 of 5 photos selected')).toBeVisible();
    await page.getByRole('radio', { name: 'Cover photo' }).nth(1).check();
    await page.getByRole('button', { name: 'Remove front.png' }).click();
    await expect(
        page.getByRole('radio', { name: 'Cover photo' }),
    ).toBeChecked();

    let requests = 0;
    let submitted = '';
    let releaseResponse: (() => void) | undefined;
    const responseReady = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });
    await page.route('**/admin/restaurants', async (route) => {
        requests++;
        submitted = route.request().postData() ?? '';
        await responseReady;
        await route.fulfill({
            json: payload({
                'cuisine_ids.0': 'This cuisine is no longer active.',
                'photos.0': 'Choose another restaurant photo.',
                name: 'Choose a unique restaurant name.',
            }),
            headers: { 'X-Inertia': 'true' },
        });
    });
    await submit.click();
    await expect(
        page.getByRole('button', { name: 'Saving...' }),
    ).toBeDisabled();
    await expect(page.getByLabel('Restaurant name')).toBeDisabled();
    await page.locator('form').evaluate((form: HTMLFormElement) => {
        form.dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
        );
    });
    expect(requests).toBe(1);
    expect(submitted).toContain('name="restaurant_category_id"');
    expect(submitted).toContain('name="cuisine_ids[0]"');
    expect(submitted).toContain('name="cuisine_ids_present"');
    expect(submitted).toContain('inside.png');
    expect(submitted).toContain('name="cover_photo_index"\r\n\r\n0');
    releaseResponse?.();
    await expect(
        page
            .getByRole('alert')
            .filter({ hasText: 'Choose a unique restaurant name.' }),
    ).toBeVisible();
    await expect(page.getByLabel('Restaurant name')).toBeFocused();
    await expect(page.getByLabel('Street address (optional)')).toHaveValue(
        'Sample Street',
    );
    await expect(
        page.getByLabel('Primary restaurant category (optional)'),
    ).toHaveValue('10');
    await expect(
        page.getByRole('checkbox', { name: 'Filipino', exact: true }),
    ).toBeChecked();
    await expect(
        page.getByRole('img', { name: 'Preview of inside.png' }),
    ).toBeVisible();
    await expect(
        page.getByText('This cuisine is no longer active.'),
    ).toBeVisible();
    await expect(
        page.getByText('Choose another restaurant photo.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Remove inside.png' }).click();
    await expect(
        page.getByText('Choose another restaurant photo.'),
    ).toHaveCount(0);
    expect(requests).toBe(1);
});

test('handles network and server failures safely and can retry successfully', async ({
    page,
}) => {
    await mockCreate(page);
    await fillRequired(page);
    let attempts = 0;
    await page.route('**/admin/restaurants', async (route) => {
        const directoryPage = {
            ...payload(),
            component: 'admin/restaurants/index',
            url: '/admin/restaurants',
            props: {
                errors: {},
                auth: { user: null, canSavePlaces: false },
                name: 'HalalSpot',
                restaurants: {
                    data: [],
                    total: 0,
                    current_page: 1,
                    last_page: 1,
                    per_page: 15,
                    from: null,
                    to: null,
                    prev_page_url: null,
                    next_page_url: null,
                },
                filters: { search: '', status: null },
                stats: {
                    totalRestaurants: 0,
                    draftRestaurants: 0,
                    publishedRestaurants: 0,
                    archivedRestaurants: 0,
                },
            },
        };
        attempts++;
        if (attempts === 1) await route.abort('failed');
        else if (attempts === 2)
            await route.fulfill({
                status: 500,
                body: 'Private exception detail',
            });
        else
            await route.fulfill({
                json: directoryPage,
                headers: { 'X-Inertia': 'true' },
            });
    });
    const submit = page.getByRole('button', { name: 'Save private draft' });
    await submit.click();
    await expect(page.getByRole('alert')).toContainText(
        'Connection interrupted.',
    );
    await expect(submit).toBeEnabled();
    await submit.click();
    await expect(page.getByRole('alert')).toContainText(
        'Unable to save the draft.',
    );
    await expect(page.getByText('Private exception detail')).toHaveCount(0);
    await submit.click();
    await expect(page).toHaveURL(/\/admin\/restaurants$/);
    await expect(
        page.getByRole('heading', { name: 'Restaurant directory' }),
    ).toBeVisible();
    expect(attempts).toBe(3);
});

test('photo guidance rejects excess files and locality filters preserve selection behavior', async ({
    page,
}) => {
    await mockCreate(page);
    await page
        .getByLabel('Province or independent city group')
        .selectOption('Lanao del Norte');
    await fillRequired(page);
    await expect(
        page.getByText('Your selected locality is private by default.', {
            exact: false,
        }),
    ).toHaveCount(0);
    await page
        .getByLabel('Province or independent city group')
        .selectOption('__independent__');
    await expect(
        page.getByRole('combobox', { name: 'Restaurant city or municipality' }),
    ).toHaveValue('');
    await page.getByLabel('Choose restaurant photos').setInputFiles(
        Array.from({ length: 6 }, (_, index) => ({
            name: `photo-${index}.png`,
            mimeType: 'image/png',
            buffer: png,
        })),
    );
    await expect(page.getByRole('alert')).toContainText(
        'You can select up to 5 photos.',
    );
    await expect(page.getByRole('img', { name: /Preview of/ })).toHaveCount(0);
});

for (const theme of ['light', 'dark']) {
    for (const width of [
        320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920,
    ]) {
        test(`create form fits ${width}px in ${theme} mode with preserved navigation`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (appearance) => localStorage.setItem('appearance', appearance),
                theme,
            );
            await mockCreate(page);
            await expect(
                page.getByRole('heading', { name: 'Create restaurant' }),
            ).toBeVisible();
            await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
            await expect(page.getByLabel('Restaurant name')).toHaveCount(1);
            await expect(
                page.getByLabel('Primary restaurant category (optional)'),
            ).toHaveCount(1);
            await expect(
                page.getByRole('navigation', {
                    name: 'Admin navigation',
                    exact: true,
                }),
            ).toBeVisible({ visible: width >= 1024 });
            await expect(
                page.getByRole('navigation', {
                    name: 'Admin mobile navigation',
                    exact: true,
                }),
            ).toBeVisible({ visible: width < 1024 });
            await page
                .getByRole('button', { name: 'Save private draft' })
                .scrollIntoViewIfNeeded();
            const box = await page
                .getByRole('button', { name: 'Save private draft' })
                .boundingBox();
            expect(box?.height).toBeGreaterThanOrEqual(44);
            expect(
                await page
                    .getByRole('button', { name: 'Save private draft' })
                    .evaluate((button) => {
                        const rect = button.getBoundingClientRect();
                        return (
                            document.elementFromPoint(
                                rect.x + rect.width / 2,
                                rect.y + rect.height / 2,
                            ) === button
                        );
                    }),
            ).toBe(true);
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
            const details = await page
                .getByRole('region', { name: 'Restaurant details' })
                .boundingBox();
            const classification = await page
                .getByRole('region', { name: 'Classification' })
                .boundingBox();
            expect(
                details !== null &&
                    classification !== null &&
                    Math.abs(details.y - classification.y) < 2,
            ).toBe(width >= 1280);
            if (width === 390 || width === 1280) {
                await page.evaluate(() => window.scrollTo(0, 0));
                await page.screenshot({
                    path: testInfo.outputPath(`create-${width}-${theme}.png`),
                    fullPage: true,
                });
            }
        });
    }
}

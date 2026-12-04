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

async function mockCreate(page: Page, cuisineOptions = cuisines) {
    await page.route(`**${createUrl}`, async (route) => {
        const shell = await page.request.get('/login');
        expect(shell.ok()).toBe(true);
        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify({ ...payload(), props: { ...payload().props, cuisines: cuisineOptions } }).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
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

async function syntheticPhotos(page: Page) {
    const data = await page.evaluate(() =>
        [
            {
                width: 720,
                height: 240,
                color: '#167a53',
                name: 'restaurant-front.png',
            },
            {
                width: 240,
                height: 720,
                color: '#b77925',
                name: 'restaurant-interior.png',
            },
            {
                width: 480,
                height: 480,
                color: '#24618a',
                name: `restaurant-${'long-filename-'.repeat(10)}.png`,
            },
            {
                width: 640,
                height: 360,
                color: '#724899',
                name: 'restaurant-dining.png',
            },
            {
                width: 360,
                height: 640,
                color: '#af4b45',
                name: 'restaurant-entrance.png',
            },
        ].map(({ width, height, color, name }) => {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context)
                throw new Error('Synthetic fixture canvas is unavailable.');
            context.fillStyle = color;
            context.fillRect(0, 0, width, height);
            context.fillStyle = '#ffffff';
            context.fillRect(width / 4, height / 4, width / 2, height / 2);
            return { name, data: canvas.toDataURL('image/png').split(',')[1] };
        }),
    );
    return data.map(({ name, data }) => ({
        name,
        mimeType: 'image/png',
        buffer: Buffer.from(data, 'base64'),
    }));
}

for (const theme of ['light', 'dark']) {
    for (const width of [
        320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920,
    ]) {
        test(`polished photo cards at ${width}px in ${theme} mode`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (appearance) => localStorage.setItem('appearance', appearance),
                theme,
            );
            await mockCreate(page);
            const files = await syntheticPhotos(page);
            const gallery = page.getByRole('region', {
                name: 'Restaurant photos',
            });
            const picker = page.getByLabel('Choose restaurant photos');
            await picker.setInputFiles(files.slice(0, 1));
            await expect(
                gallery.getByRole('radio', { checked: true }),
            ).toHaveCount(1);
            await expect(
                gallery.getByText('Cover', { exact: true }),
            ).toHaveCount(1);
            await expect(
                gallery.getByText('Cover photo', { exact: true }),
            ).toHaveCount(1);
            expect(
                await gallery
                    .getByText('Cover photo', { exact: true })
                    .evaluate(
                        (control) => control.scrollWidth <= control.clientWidth,
                    ),
            ).toBe(true);
            await picker.setInputFiles(files.slice(1, 2));
            await expect(
                gallery.getByText('2 of 5 photos selected'),
            ).toBeVisible();
            await expect(
                gallery.getByText('Set as cover', { exact: true }),
            ).toHaveCount(1);
            expect(
                await gallery
                    .getByText('Set as cover', { exact: true })
                    .evaluate(
                        (control) => control.scrollWidth <= control.clientWidth,
                    ),
            ).toBe(true);
            for (const file of files.slice(0, 2)) {
                const image = gallery.getByRole('img', {
                    name: `Preview of ${file.name}`,
                });
                const remove = gallery.getByRole('button', {
                    name: `Remove ${file.name}`,
                    exact: true,
                });
                await remove.scrollIntoViewIfNeeded();
                const imageBox = await image.boundingBox();
                const removeBox = await remove.boundingBox();
                expect(imageBox).not.toBeNull();
                expect(removeBox).not.toBeNull();
                if (imageBox && removeBox) {
                    expect(removeBox.width).toBeGreaterThanOrEqual(44);
                    expect(removeBox.height).toBeGreaterThanOrEqual(44);
                    expect(removeBox.x).toBeGreaterThanOrEqual(imageBox.x);
                    expect(removeBox.y).toBeGreaterThanOrEqual(imageBox.y);
                    expect(
                        imageBox.x +
                            imageBox.width -
                            removeBox.x -
                            removeBox.width,
                    ).toBeLessThanOrEqual(12);
                    expect(removeBox.y - imageBox.y).toBeLessThanOrEqual(12);
                    expect(removeBox.y + removeBox.height).toBeLessThanOrEqual(
                        imageBox.y + imageBox.height,
                    );
                    expect(
                        Math.abs(imageBox.width - imageBox.height),
                    ).toBeLessThan(2);
                }
            }
            const badgeBox = await gallery
                .getByText('Cover', { exact: true })
                .boundingBox();
            const firstRemoveBox = await gallery
                .getByRole('button', { name: `Remove ${files[0].name}` })
                .boundingBox();
            if (badgeBox && firstRemoveBox)
                expect(badgeBox.x + badgeBox.width).toBeLessThanOrEqual(
                    firstRemoveBox.x,
                );
            const cover = gallery.getByRole('radio');
            const order = await gallery
                .getByRole('img')
                .evaluateAll((images) =>
                    images.map((image) => image.getAttribute('alt')),
                );
            const beforeCoverChange = await gallery
                .getByRole('img')
                .evaluateAll((images) =>
                    images.map((image) => {
                        const box = image.getBoundingClientRect();
                        return [
                            box.x + window.scrollX,
                            box.y + window.scrollY,
                            box.width,
                            box.height,
                        ];
                    }),
                );
            await cover.nth(1).check();
            await expect(cover.nth(1)).toBeChecked();
            await expect(
                gallery.getByText('Cover', { exact: true }),
            ).toHaveCount(1);
            expect(
                await gallery
                    .getByRole('img')
                    .evaluateAll((images) =>
                        images.map((image) => image.getAttribute('alt')),
                    ),
            ).toEqual(order);
            expect(
                await gallery.getByRole('img').evaluateAll((images) =>
                    images.map((image) => {
                        const box = image.getBoundingClientRect();
                        return [
                            box.x + window.scrollX,
                            box.y + window.scrollY,
                            box.width,
                            box.height,
                        ];
                    }),
                ),
            ).toEqual(beforeCoverChange);
            if (width === 390 || width === 1280) {
                await gallery.scrollIntoViewIfNeeded();
                await page.screenshot({
                    path: testInfo.outputPath(
                        `two-photos-${width}-${theme}-cover-changed.png`,
                    ),
                });
            }
            await picker.setInputFiles(files.slice(2));
            await expect(gallery.getByRole('img')).toHaveCount(5);
            await expect(
                gallery.getByRole('radio', { checked: true }),
            ).toHaveCount(1);
            const fivePhotoGeometry = await gallery
                .getByRole('img')
                .evaluateAll((images) =>
                    images.map((image) => {
                        const box = image.getBoundingClientRect();
                        return [
                            box.x + window.scrollX,
                            box.y + window.scrollY,
                            box.width,
                            box.height,
                        ];
                    }),
                );
            await gallery.getByRole('radio').nth(4).check();
            expect(
                await gallery.getByRole('img').evaluateAll((images) =>
                    images.map((image) => {
                        const box = image.getBoundingClientRect();
                        return [
                            box.x + window.scrollX,
                            box.y + window.scrollY,
                            box.width,
                            box.height,
                        ];
                    }),
                ),
            ).toEqual(fivePhotoGeometry);
            await gallery.getByRole('radio').nth(1).check();
            for (const file of files) {
                await expect(gallery.getByTitle(file.name)).toBeVisible();
                await expect(
                    gallery.getByRole('button', {
                        name: `Remove ${file.name}`,
                        exact: true,
                    }),
                ).toHaveCount(1);
            }
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
            if (width === 320 || width === 1280) {
                await gallery.scrollIntoViewIfNeeded();
                await page.screenshot({
                    path: testInfo.outputPath(
                        `five-photos-${width}-${theme}.png`,
                    ),
                });
                await page.evaluate(() => window.scrollTo(0, 0));
                await page.screenshot({
                    path: testInfo.outputPath(
                        `five-photos-${width}-${theme}-full-page.png`,
                    ),
                    fullPage: true,
                });
            }
            await gallery
                .getByRole('button', { name: `Remove ${files[0].name}` })
                .click();
            await expect(gallery.getByRole('radio').first()).toBeChecked();
            await gallery
                .getByRole('button', { name: `Remove ${files[1].name}` })
                .click();
            await expect(gallery.getByRole('radio').first()).toBeChecked();
            for (const file of files.slice(2))
                await gallery
                    .getByRole('button', { name: `Remove ${file.name}` })
                    .click();
            await expect(
                gallery.getByText('0 of 5 photos selected'),
            ).toBeVisible();
            await expect(gallery.getByRole('radio')).toHaveCount(0);
            await picker.setInputFiles(files.slice(0, 1));
            await expect(
                gallery.getByRole('radio', { checked: true }),
            ).toHaveCount(1);
            const save = page.getByRole('button', {
                name: 'Save private draft',
            });
            await save.scrollIntoViewIfNeeded();
            await page.evaluate(() =>
                window.scrollTo(0, document.documentElement.scrollHeight),
            );
            expect(
                await save.evaluate((button) => {
                    const rect = button.getBoundingClientRect();
                    return (
                        document.elementFromPoint(
                            rect.x + rect.width / 2,
                            rect.y + rect.height / 2,
                        ) === button
                    );
                }),
            ).toBe(true);
        });
    }
    for (const height of [900, 2000]) {
        test(`workspace surface remains continuous at ${height}px height in ${theme} mode`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width: 1440, height });
            await page.addInitScript(
                (appearance) => localStorage.setItem('appearance', appearance),
                theme,
            );
            const completeOptions = [
                ...cuisines,
                ...[
                    'Thai',
                    'Singaporean',
                    'Vietnamese',
                    'Middle Eastern',
                    'Turkish',
                    'Lebanese',
                    'Arabian',
                    'Indian',
                    'Pakistani',
                    'Bangladeshi',
                    'Chinese',
                    'Japanese',
                    'Korean',
                    'American',
                    'Italian',
                    'Western',
                    'International',
                    'Fusion',
                ].map((name, index) => ({
                    id: index + 7,
                    name,
                    slug: name.toLowerCase().replaceAll(' ', '-'),
                })),
            ];
            await mockCreate(page, completeOptions);
            await expect(
                page.getByRole('heading', {
                    name: 'Create restaurant',
                    exact: true,
                }),
            ).toBeVisible();
            await page.evaluate(() =>
                window.scrollTo(0, document.documentElement.scrollHeight),
            );
            const measurements = await page
                .getByRole('main')
                .evaluate((main) => {
                    const shell = main.parentElement?.parentElement;
                    if (!shell) throw new Error('Admin shell was not found.');
                    const rect = shell.getBoundingClientRect();
                    let sampled = document.elementFromPoint(
                        window.innerWidth - 20,
                        window.innerHeight - 12,
                    );
                    let sampledBackground = '';
                    while (sampled) {
                        const color = getComputedStyle(sampled).backgroundColor;
                        if (
                            color !== 'rgba(0, 0, 0, 0)' &&
                            color !== 'transparent'
                        ) {
                            sampledBackground = color;
                            break;
                        }
                        sampled = sampled.parentElement;
                    }
                    return {
                        hiddenInputContainingBlock:
                            main
                                .querySelector<HTMLInputElement>(
                                    'input[type="checkbox"][aria-hidden="true"]',
                                )
                                ?.offsetParent?.getAttribute('aria-label') ??
                            main.querySelector<HTMLInputElement>(
                                'input[type="checkbox"][aria-hidden="true"]',
                            )?.offsetParent?.tagName,
                        shell: {
                            top: rect.top,
                            bottom: rect.bottom,
                            height: rect.height,
                            minHeight: getComputedStyle(shell).minHeight,
                            background: getComputedStyle(shell).backgroundColor,
                        },
                        viewport: window.innerHeight,
                        scrollY: window.scrollY,
                        documentHeight: document.documentElement.scrollHeight,
                        mainBottom: main.getBoundingClientRect().bottom,
                        bodyBackground: getComputedStyle(document.body)
                            .backgroundColor,
                        sampledBackground,
                    };
                });
            await testInfo.attach('workspace-measurements', {
                body: JSON.stringify(measurements, null, 2),
                contentType: 'application/json',
            });
            console.log(
                `Workspace ${theme} ${height}: ${JSON.stringify(measurements)}`,
            );
            await page.screenshot({
                path: testInfo.outputPath(`bottom-${theme}-${height}.png`),
            });
            expect(measurements.shell.bottom).toBeGreaterThanOrEqual(
                height - 1,
            );
            expect(measurements.sampledBackground).toBe(
                measurements.shell.background,
            );
            expect(
                measurements.documentHeight - measurements.scrollY,
            ).toBeLessThanOrEqual(height + 1);
        });
    }
}

test('photo removal and cover selection preserve keyboard focus and revoke preview URLs', async ({
    page,
}) => {
    await mockCreate(page);
    await page.evaluate(() => {
        const original = URL.revokeObjectURL.bind(URL);
        URL.revokeObjectURL = (url) => {
            console.info(`revoked-preview:${url}`);
            original(url);
        };
    });
    const revoked: string[] = [];
    let deletionRequests = 0;
    page.on('request', (request) => {
        if (request.method() === 'DELETE') deletionRequests++;
    });
    page.on('console', (message) => {
        if (message.text().startsWith('revoked-preview:'))
            revoked.push(message.text().slice('revoked-preview:'.length));
    });
    const files = await syntheticPhotos(page);
    await page
        .getByLabel('Choose restaurant photos')
        .setInputFiles(files.slice(0, 2));
    const gallery = page.getByRole('region', { name: 'Restaurant photos' });
    const radios = gallery.getByRole('radio');
    await radios.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(radios.nth(1)).toBeChecked();
    await expect(radios.nth(1)).toBeFocused();
    const removedUrl = await gallery
        .getByRole('img')
        .nth(1)
        .getAttribute('src');
    const removeSecond = gallery.getByRole('button', {
        name: `Remove ${files[1].name}`,
    });
    await removeSecond.focus();
    await page.keyboard.press('Enter');
    await expect(
        gallery.getByRole('button', { name: `Remove ${files[0].name}` }),
    ).toBeFocused();
    await expect(radios.first()).toBeChecked();
    expect(revoked).toContain(removedUrl);
    await page.keyboard.press('Space');
    await expect(page.getByLabel('Choose restaurant photos')).toBeFocused();
    await expect(radios).toHaveCount(0);
    expect(revoked).toHaveLength(2);
    await page
        .getByLabel('Choose restaurant photos')
        .setInputFiles(files.slice(0, 1));
    const lastUrl = await gallery.getByRole('img').getAttribute('src');
    // Keep the mock asset version consistent so navigation exercises React's
    // unmount cleanup rather than the real server's asset-version hard reload.
    await page.route('**/admin/restaurants', (route) =>
        route.fulfill({
            json: {
                ...payload(),
                component: 'auth/login',
                url: '/login',
                props: {
                    errors: {},
                    canResetPassword: false,
                    name: 'HalalSpot',
                    auth: { user: null, canSavePlaces: false },
                },
            },
            headers: { 'X-Inertia': 'true' },
        }),
    );
    await page.getByRole('link', { name: 'Cancel', exact: true }).click();
    await expect(
        page.getByRole('heading', { name: 'Log in to your account' }),
    ).toBeVisible();
    await expect.poll(() => revoked).toContain(lastUrl);
    expect(revoked).toHaveLength(3);
    expect(deletionRequests).toBe(0);
});

test('photo overlay and cover controls cannot mutate previews while saving', async ({
    page,
}) => {
    await mockCreate(page);
    await fillRequired(page);
    const files = await syntheticPhotos(page);
    await page
        .getByLabel('Choose restaurant photos')
        .setInputFiles(files.slice(0, 2));
    const gallery = page.getByRole('region', { name: 'Restaurant photos' });
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/admin/restaurants', async (route) => {
        await pending;
        await route.fulfill({
            json: payload({ name: 'Review the name.' }),
            headers: { 'X-Inertia': 'true' },
        });
    });
    await page.getByRole('button', { name: 'Save private draft' }).click();
    try {
        await expect(
            page.getByRole('button', { name: 'Saving...' }),
        ).toBeDisabled();
        for (const control of await gallery.getByRole('radio').all())
            await expect(control).toBeDisabled();
        for (const control of await gallery
            .getByRole('button', { name: /^Remove / })
            .all())
            await expect(control).toBeDisabled();
        await gallery
            .getByRole('radio')
            .nth(1)
            .evaluate((control: HTMLInputElement) => control.click());
        await gallery
            .getByRole('button', { name: `Remove ${files[0].name}` })
            .evaluate((control: HTMLButtonElement) => control.click());
        await expect(gallery.getByRole('img')).toHaveCount(2);
        await expect(gallery.getByRole('radio').first()).toBeChecked();
    } finally {
        release?.();
    }
    await expect(
        page.getByRole('button', { name: 'Save private draft' }),
    ).toBeEnabled();
});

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

// Review regressions use refreshed reference props, as returned by the real
// Create GET after Laravel redirects a failed Inertia submission back to it.
test('omits the cover index when submitting a restaurant without photos', async ({
    page,
}) => {
    await mockCreate(page);
    await fillRequired(page);
    let submitted: string | null = null;
    await page.route('**/admin/restaurants', async (route) => {
        submitted = route.request().postData();
        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    });
    await page.getByRole('button', { name: 'Save private draft' }).click();
    await expect.poll(() => submitted).not.toBeNull();
    expect(submitted).not.toContain('name="cover_photo_index"');
});

for (const kind of ['cuisine', 'category']) {
    test(`unavailable ${kind} remains visible and removable after refreshed validation props`, async ({
        page,
    }) => {
        await mockCreate(page);
        await fillRequired(page);
        const category = page.getByLabel(
            'Primary restaurant category (optional)',
        );
        if (kind === 'cuisine')
            await page
                .getByRole('checkbox', { name: 'Filipino', exact: true })
                .check();
        else await category.selectOption('10');

        let attempts = 0;
        let submitted = '';
        await page.route('**/admin/restaurants', async (route) => {
            attempts++;
            submitted = route.request().postData() ?? '';
            const response = payload(
                attempts === 1
                    ? {
                          [kind === 'cuisine'
                              ? 'cuisine_ids.0'
                              : 'restaurant_category_id']:
                              'This selection is no longer available.',
                      }
                    : {},
            );
            response.props.cuisines = cuisines.filter(
                (option) => kind !== 'cuisine' || option.id !== 1,
            );
            response.props.restaurantCategories = categories.filter(
                (option) => kind !== 'category' || option.id !== 10,
            );
            await route.fulfill({
                json: response,
                headers: { 'X-Inertia': 'true' },
            });
        });
        await page.getByRole('button', { name: 'Save private draft' }).click();
        await expect(
            page
                .getByRole('alert')
                .filter({ hasText: 'This selection is no longer available.' }),
        ).toBeVisible();
        if (kind === 'cuisine') {
            await expect(
                page.getByText('1 of 5 cuisines selected.', { exact: false }),
            ).toBeVisible();
            await page
                .getByRole('button', { name: /Remove unavailable cuisine/i })
                .click();
            await expect(
                page.getByRole('searchbox', { name: 'Search cuisines' }),
            ).toBeFocused();
            await expect(
                page.getByText('0 of 5 cuisines selected.', { exact: false }),
            ).toBeVisible();
        } else {
            await expect(category.locator('option:checked')).toHaveText(
                /Unavailable category/i,
            );
            await category.selectOption('');
            await expect(category).toHaveValue('');
        }
        await page.getByRole('button', { name: 'Save private draft' }).click();
        await expect.poll(() => attempts).toBe(2);
        expect(submitted).not.toContain('name="cuisine_ids[0]"');
        expect(submitted).toContain(
            'name="restaurant_category_id"\r\n\r\n\r\n',
        );
        await expect(page.getByRole('alert')).toHaveCount(0);
    });
}

for (const theme of ['light', 'dark']) {
    test(`cuisine-only validation focuses search and directly describes the error in ${theme} mode`, async ({
        page,
    }) => {
        await page.addInitScript(
            (appearance) => localStorage.setItem('appearance', appearance),
            theme,
        );
        await mockCreate(page);
        await fillRequired(page);
        await page
            .getByRole('checkbox', { name: 'Filipino', exact: true })
            .check();
        await page.route('**/admin/restaurants', (route) =>
            route.fulfill({
                json: payload({
                    'cuisine_ids.0': 'This cuisine is no longer active.',
                }),
                headers: { 'X-Inertia': 'true' },
            }),
        );
        await page.getByRole('button', { name: 'Save private draft' }).click();
        const search = page.getByRole('searchbox', { name: 'Search cuisines' });
        await expect(search).toBeFocused();
        await expect(search).toHaveAttribute('aria-invalid', 'true');
        await expect(search).toHaveAccessibleDescription(
            /This cuisine is no longer active\./,
        );
        await page
            .getByRole('button', { name: 'Remove Filipino cuisine' })
            .click();
        await expect(search).toHaveAttribute('aria-invalid', 'false');
        await expect(search).not.toHaveAccessibleDescription(
            /This cuisine is no longer active\./,
        );
    });

    for (const width of [320, 390, 1280, 1920]) {
        test(`populated form and action focus order fit ${width}px in ${theme} mode`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (appearance) => localStorage.setItem('appearance', appearance),
                theme,
            );
            await mockCreate(page);
            for (const cuisine of cuisines.slice(0, 5))
                await page
                    .getByRole('checkbox', { name: cuisine.name, exact: true })
                    .check();
            await expect(
                page
                    .getByRole('list', { name: 'Selected cuisines' })
                    .getByRole('button'),
            ).toHaveCount(5);
            const names = Array.from(
                { length: 5 },
                (_, index) =>
                    `restaurant-${index}-${'very-long-filename-without-spaces-'.repeat(5)}.png`,
            );
            await page.getByLabel('Choose restaurant photos').setInputFiles(
                names.map((name) => ({
                    name,
                    mimeType: 'image/png',
                    buffer: png,
                })),
            );
            const photos = page.getByRole('region', {
                name: 'Restaurant photos',
            });
            await expect(photos.getByRole('img')).toHaveCount(5);
            await expect(
                photos.getByText('5 of 5 photos selected'),
            ).toBeVisible();
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
            for (const name of names)
                await expect(photos.getByTitle(name)).toBeVisible();

            const cancel = page.getByRole('link', {
                name: 'Cancel',
                exact: true,
            });
            const save = page.getByRole('button', {
                name: 'Save private draft',
            });
            await save.scrollIntoViewIfNeeded();
            const cancelBox = await cancel.boundingBox();
            const saveBox = await save.boundingBox();
            expect(cancelBox).not.toBeNull();
            expect(saveBox).not.toBeNull();
            if (cancelBox && saveBox) {
                const cancelFirst =
                    width < 640
                        ? cancelBox.y < saveBox.y
                        : cancelBox.x < saveBox.x;
                const first = cancelFirst ? cancel : save;
                const second = cancelFirst ? save : cancel;
                const lastRemove = photos.getByRole('button', {
                    name: `Remove ${names[4]}`,
                    exact: true,
                });
                await lastRemove.focus();
                await page.keyboard.press('Tab');
                await expect(first).toBeFocused();
                await page.keyboard.press('Tab');
                await expect(second).toBeFocused();
            }
            await photos
                .getByRole('radio', { name: 'Cover photo' })
                .nth(2)
                .check();
            await photos
                .getByRole('button', {
                    name: `Remove ${names[2]}`,
                    exact: true,
                })
                .click();
            await expect(
                photos.getByRole('radio', { name: 'Cover photo' }).first(),
            ).toBeChecked();
            await expect(
                photos
                    .getByRole('radio', { name: 'Cover photo' })
                    .filter({ visible: true }),
            ).toHaveCount(4);
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
            await page.screenshot({
                path: testInfo.outputPath(`populated-${width}-${theme}.png`),
                fullPage: true,
            });
        });
    }
}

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

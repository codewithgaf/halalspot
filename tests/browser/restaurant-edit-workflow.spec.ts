import { expect, test, type Page } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });
const url = '/admin/restaurants/42/edit';
const cuisines = [
    'Maranao',
    'Tausug',
    'Maguindanaon',
    'Indonesian',
    'Malaysian',
    'Middle Eastern',
].map((name, i) => ({ id: i + 1, name, slug: name.toLowerCase() }));
const categories = [{ id: 20, name: 'Fast food', slug: 'fast-food' }];
const inactiveCuisine = {
    id: 90,
    name: 'Historical cuisine',
    slug: 'historical',
    is_active: false,
};
const inactiveCategory = {
    id: 91,
    name: 'Historical category',
    slug: 'historical',
    is_active: false,
};
const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=';
function fixture() {
    return {
        component: 'admin/restaurants/edit',
        props: {
            restaurant: {
                id: 42,
                name: 'Saved restaurant',
                description: 'Saved description',
                address: 'Saved address',
                city: 'City of Iligan',
                province: null,
                restaurant_category_id: 91,
                cuisine_ids: [90, 1],
                classification: {
                    category: inactiveCategory,
                    cuisines: [
                        inactiveCuisine,
                        { ...cuisines[0], is_active: true },
                    ],
                },
                photos: [
                    { id: 101, url: png, position: 1, is_cover: true },
                    { id: 102, url: png, position: 2, is_cover: false },
                ],
            },
            cuisines: [...cuisines],
            restaurantCategories: [...categories],
            errors: {} as Record<string, string>,
            auth: { user: null, canSavePlaces: false },
            name: 'HalalSpot',
        },
        url,
        version: null,
        clearHistory: false,
        encryptHistory: false,
    };
}
async function mount(page: Page, state = fixture()) {
    await page.route(`**${url}`, async (route) => {
        if (route.request().headers()['x-inertia']) {
            await route.fulfill({
                json: state,
                headers: { 'X-Inertia': 'true' },
            });
            return;
        }
        const shell = await page.request.get('/login');
        expect(shell.ok()).toBe(true);
        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(state).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );
        await route.fulfill({ contentType: 'text/html', body: html });
    });
    await page.goto(url);
    await expect(
        page.getByRole('heading', { name: 'Edit restaurant draft' }),
    ).toBeVisible();
    return state;
}

test('historical classifications are named, removable and cannot be reselected; JSON clearing is explicit', async ({
    page,
}) => {
    const state = await mount(page);
    const requests: Record<string, unknown>[] = [];
    await page.route('**/admin/restaurants/42', async (route) => {
        requests.push(route.request().postDataJSON());
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    const category = page.getByLabel('Primary restaurant category (optional)');
    await expect(category.locator('option:checked')).toHaveText(
        'Historical category (Inactive)',
    );
    await expect(
        page.getByRole('button', { name: 'Remove Historical cuisine cuisine' }),
    ).toContainText('Inactive');
    await expect(
        page.getByRole('checkbox', { name: 'Historical cuisine', exact: true }),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => requests.length).toBe(1);
    expect(requests[0]).toEqual({
        name: 'Saved restaurant',
        description: 'Saved description',
        address: 'Saved address',
    });
    await category.selectOption('');
    await expect(
        category.locator('option', { hasText: 'Historical category' }),
    ).toHaveCount(0);
    await page
        .getByRole('button', { name: 'Remove Historical cuisine cuisine' })
        .click();
    await page.getByRole('button', { name: 'Remove Maranao cuisine' }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect.poll(() => requests.length).toBe(2);
    expect(requests[1]).toEqual({
        name: 'Saved restaurant',
        description: 'Saved description',
        address: 'Saved address',
        restaurant_category_id: null,
        cuisine_ids: [],
    });
});

test('newly unavailable references stay removable after validation and indexed cuisine errors focus search', async ({
    page,
}) => {
    const state = await mount(page);
    await page.getByRole('checkbox', { name: 'Tausug', exact: true }).check();
    const category = page.getByLabel('Primary restaurant category (optional)');
    await category.selectOption('20');
    await page.getByLabel('Restaurant name').fill('Unsaved name');
    await page.route('**/admin/restaurants/42', async (route) => {
        state.props.cuisines = state.props.cuisines.filter((c) => c.id !== 2);
        state.props.restaurantCategories = [];
        // Refreshed metadata from a concurrent write cannot expand this edit's
        // original eligibility baseline to a newly selected identifier.
        state.props.restaurant.classification.category = {
            ...categories[0],
            is_active: false,
        };
        state.props.restaurant.classification.cuisines.push({
            ...cuisines[1],
            is_active: false,
        });
        state.props.errors = {
            'cuisine_ids.2': 'This cuisine is no longer eligible.',
            restaurant_category_id: 'Choose an eligible category.',
        };
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(category).toBeFocused();
    await expect(category.locator('option:checked')).toContainText(
        'Unavailable',
    );
    await expect(
        page.getByRole('button', {
            name: 'Remove unavailable cuisine (ID 2)',
            exact: true,
        }),
    ).toBeVisible();
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Unsaved name',
    );
    await category.selectOption('');
    await expect(
        page.getByText('This cuisine is no longer eligible.', { exact: true }),
    ).toBeVisible();
    await page
        .getByRole('button', {
            name: 'Remove unavailable cuisine (ID 2)',
            exact: true,
        })
        .click();
    await expect(
        page.getByRole('searchbox', { name: 'Search cuisines' }),
    ).toBeFocused();
    await expect(
        page.getByText('This cuisine is no longer eligible.', { exact: true }),
    ).toHaveCount(0);
});

test('photo refresh preserves frozen baseline and unsaved classifications; mutations exclude one another', async ({
    page,
}) => {
    const state = await mount(page);
    await page.getByLabel('Restaurant name').fill('Unsaved name');
    await page.getByRole('checkbox', { name: 'Tausug', exact: true }).check();
    let release!: () => void;
    const waiting = new Promise<void>((resolve) => {
        release = resolve;
    });
    let coverCount = 0;
    await page.route(
        '**/admin/restaurants/42/photos/102/cover',
        async (route) => {
            coverCount++;
            await waiting;
            state.props.restaurant.cuisine_ids = [3];
            state.props.restaurant.restaurant_category_id = 20;
            state.props.restaurant.classification = {
                category: { ...categories[0], is_active: true },
                cuisines: [{ ...cuisines[2], is_active: true }],
            };
            state.props.restaurant.photos = state.props.restaurant.photos.map(
                (p) => ({ ...p, is_cover: p.id === 102 }),
            );
            await route.fulfill({
                json: state,
                headers: { 'X-Inertia': 'true' },
            });
        },
    );
    await page.getByRole('button', { name: 'Set photo 2 as cover' }).click();
    await expect(
        page.getByRole('button', { name: 'Save changes' }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Remove photo 1', exact: true }),
    ).toBeDisabled();
    await expect(page.getByLabel('Add restaurant photos')).toBeDisabled();
    release();
    await expect(
        page.getByRole('button', { name: 'Save changes' }),
    ).toBeEnabled();
    expect(coverCount).toBe(1);
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Unsaved name',
    );
    await expect(
        page.getByRole('checkbox', { name: 'Tausug', exact: true }),
    ).toBeChecked();
    let submitted: unknown;
    await page.route('**/admin/restaurants/42', async (route) => {
        submitted = route.request().postDataJSON();
        state.props.errors = { name: 'A validation error for recovery.' };
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect
        .poll(() => submitted)
        .toEqual({
            name: 'Unsaved name',
            description: 'Saved description',
            address: 'Saved address',
            cuisine_ids: [90, 1, 2],
        });
    await expect(page.getByLabel('Restaurant name')).toBeFocused();
});

for (const theme of ['light', 'dark'])
    for (const width of [
        320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920,
    ]) {
        test(`populated edit fits ${width}px ${theme}, empty and full galleries`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (t) => localStorage.setItem('appearance', t),
                theme,
            );
            const state = fixture();
            state.props.restaurant.name = 'Restaurant '.repeat(23);
            state.props.restaurant.description =
                'Long restaurant description. '.repeat(140);
            state.props.restaurant.address = 'Long street address '.repeat(40);
            state.props.restaurant.cuisine_ids = [90, 1, 2, 3, 4];
            state.props.restaurant.classification.cuisines = [
                inactiveCuisine,
                ...cuisines.slice(0, 4).map((c) => ({ ...c, is_active: true })),
            ];
            state.props.restaurant.photos = [];
            await mount(page, state);
            await expect(page.locator('html')).toHaveCSS('color-scheme', theme);
            await expect(
                page.getByText('No photos uploaded yet.', { exact: true }),
            ).toBeVisible();
            await expect(
                page
                    .getByRole('list', { name: 'Selected cuisines' })
                    .getByRole('button'),
            ).toHaveCount(5);
            await expect(
                page.getByRole('checkbox', { name: 'Malaysian', exact: true }),
            ).toBeDisabled();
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
            await page.getByLabel('Add restaurant photos').setInputFiles(
                Array.from({ length: 5 }, (_, i) => ({
                    name: `${'long-photo-filename-'.repeat(8)}${i}.png`,
                    mimeType: 'image/png',
                    buffer: Buffer.from(png.split(',')[1], 'base64'),
                })),
            );
            const noOverflow = async () => {
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <= innerWidth,
                    ),
                ).toBe(true);
                expect(
                    await page.locator('form').evaluate((form) =>
                        Array.from(
                            form.querySelectorAll(
                                'input, textarea, select, button',
                            ),
                        ).every((control) => {
                            const r = control.getBoundingClientRect();
                            return (
                                r.width === 0 ||
                                (r.left >= 0 && r.right <= innerWidth)
                            );
                        }),
                    ),
                ).toBe(true);
            };
            await noOverflow();
            const details = await page
                .getByRole('region', { name: 'Restaurant details' })
                .boundingBox();
            const classification = await page
                .getByRole('region', { name: 'Classification', exact: true })
                .boundingBox();
            expect(Math.abs(details!.y - classification!.y) < 2).toBe(
                width >= 1280,
            );
            await page
                .getByRole('link', { name: 'Cancel', exact: true })
                .focus();
            await page.keyboard.press('Tab');
            await expect(
                page.getByRole('button', { name: 'Save changes' }),
            ).toBeFocused();
            await page
                .getByRole('button', { name: 'Save changes' })
                .scrollIntoViewIfNeeded();
            expect(
                await page
                    .getByRole('button', { name: 'Save changes' })
                    .evaluate((button) => {
                        const r = button.getBoundingClientRect();
                        return (
                            r.height >= 44 &&
                            document.elementFromPoint(
                                r.x + r.width / 2,
                                r.y + r.height / 2,
                            ) === button
                        );
                    }),
            ).toBe(true);
            // No hidden checkbox extends the workspace beyond its normal bottom padding.
            expect(
                await page.evaluate(() => {
                    const main = document.querySelector('main')!;
                    const form = document.querySelector('form')!;
                    return (
                        main.getBoundingClientRect().bottom -
                        form.getBoundingClientRect().bottom
                    );
                }),
            ).toBeLessThan(180);
            await page.route(
                '**/admin/restaurants/42/photos',
                async (route) => {
                    state.props.restaurant.photos = Array.from(
                        { length: 5 },
                        (_, i) => ({
                            id: 101 + i,
                            url: png,
                            position: i + 1,
                            is_cover: i === 0,
                        }),
                    );
                    await route.fulfill({
                        json: state,
                        headers: { 'X-Inertia': 'true' },
                    });
                },
            );
            await page.getByRole('button', { name: 'Upload photos' }).click();
            await expect(
                page
                    .getByRole('region', { name: 'Existing restaurant photos' })
                    .getByRole('img'),
            ).toHaveCount(5);
            await noOverflow();
            expect(
                await page.locator('figure').evaluateAll((figures) =>
                    figures.every((figure) => {
                        const bounds = figure.getBoundingClientRect();
                        return Array.from(
                            figure.querySelectorAll('button'),
                        ).every((button) => {
                            const r = button.getBoundingClientRect();
                            if (r.width === 0) return true;
                            return (
                                r.left >= bounds.left &&
                                r.right <= bounds.right &&
                                button.scrollWidth <= button.clientWidth
                            );
                        });
                    }),
                ),
            ).toBe(true);
            await expect(
                page.getByLabel('Add restaurant photos'),
            ).toBeDisabled();
            await page.evaluate(() => scrollTo(0, 0));
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-evidence/edit-${width}-${theme}.png`,
                fullPage: true,
            });
        });
    }

test('cuisine set order does not submit; cuisine-only errors associate and recover focus', async ({
    page,
}) => {
    const state = fixture();
    state.props.restaurant.cuisine_ids = [90, 1, 2];
    state.props.restaurant.classification.cuisines.push({
        ...cuisines[1],
        is_active: true,
    });
    await mount(page, state);
    await expect(
        page.getByRole('checkbox', { name: 'Maranao', exact: true }),
    ).toBeChecked();
    await page
        .getByRole('checkbox', { name: 'Maranao', exact: true })
        .uncheck();
    await page.getByRole('checkbox', { name: 'Maranao', exact: true }).check();
    let body: Record<string, unknown> | undefined;
    await page.route('**/admin/restaurants/42', async (route) => {
        body = route.request().postDataJSON();
        state.props.errors = { 'cuisine_ids.0': 'Cuisine validation failed.' };
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect
        .poll(() => body)
        .toEqual({
            name: 'Saved restaurant',
            description: 'Saved description',
            address: 'Saved address',
        });
    const search = page.getByRole('searchbox', { name: 'Search cuisines' });
    await expect(search).toBeFocused();
    await expect(search).toHaveAccessibleDescription(
        /Cuisine validation failed/,
    );
    await search.fill('Indonesian');
    await expect(
        page.getByRole('checkbox', { name: 'Maranao', exact: true }),
    ).toHaveCount(0);
    await page
        .getByRole('checkbox', { name: 'Indonesian', exact: true })
        .focus();
    await page.keyboard.press('Space');
    await expect(
        page.getByRole('checkbox', { name: 'Indonesian', exact: true }),
    ).toBeChecked();
    await expect(search).toHaveAttribute('aria-invalid', 'false');
});

test('details guard duplicates, navigation and photos, then recover from network and lifecycle failures', async ({
    page,
}) => {
    await mount(page);
    let count = 0;
    let release!: () => void;
    let gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/admin/restaurants/42', async (route) => {
        count++;
        await gate;
        if (count === 1) await route.abort('failed');
        else
            await route.fulfill({
                status: count === 2 ? 409 : 500,
                contentType: 'application/json',
                body: JSON.stringify({
                    message:
                        'Internal secret diagnostics must not be displayed',
                }),
            });
    });
    await page.getByLabel('Restaurant name').fill('Preserve through failures');
    await page
        .getByRole('button', { name: 'Save changes' })
        .evaluate((button) => {
            (button as HTMLButtonElement).click();
            (button as HTMLButtonElement).click();
        });
    await expect(
        page.getByRole('button', { name: 'Saving...' }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Remove photo 1', exact: true }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Set photo 2 as cover' }),
    ).toBeDisabled();
    await page
        .getByRole('link', { name: 'Cancel', exact: true })
        .evaluate((link) => (link as HTMLElement).click());
    await page
        .getByRole('link', { name: 'Back to restaurants' })
        .evaluate((link) => (link as HTMLElement).click());
    await expect(page).toHaveURL(url);
    release();
    await expect(page.getByRole('alert')).toContainText(
        'Connection interrupted',
    );
    expect(count).toBe(1);
    gate = Promise.resolve();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alert')).toContainText(
        'This draft can no longer be edited',
    );
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Preserve through failures',
    );
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('alert')).toContainText(
        'Unable to save changes. Please try again.',
    );
    await expect(
        page.getByText('Internal secret diagnostics must not be displayed'),
    ).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Save changes' }),
    ).toBeEnabled();
    expect(count).toBe(3);
});

test('upload, cover and removal refreshes retain all unsaved fields and selections, with photo failure recovery', async ({
    page,
}) => {
    const state = await mount(page);
    await page
        .getByLabel('Restaurant name')
        .fill('Unsaved across gallery operations');
    await page.getByLabel('Description').fill('Unsaved description');
    await page.getByLabel('Street address').fill('Unsaved address');
    await page
        .getByLabel('Primary restaurant category (optional)')
        .selectOption('20');
    await page.getByRole('checkbox', { name: 'Tausug', exact: true }).check();
    const assertUnsaved = async () => {
        await expect(page.getByLabel('Restaurant name')).toHaveValue(
            'Unsaved across gallery operations',
        );
        await expect(page.getByLabel('Description')).toHaveValue(
            'Unsaved description',
        );
        await expect(page.getByLabel('Street address')).toHaveValue(
            'Unsaved address',
        );
        await expect(
            page.getByLabel('Primary restaurant category (optional)'),
        ).toHaveValue('20');
        await expect(
            page.getByRole('checkbox', { name: 'Tausug', exact: true }),
        ).toBeChecked();
        await expect(
            page.getByRole('button', {
                name: 'Remove Historical cuisine cuisine',
            }),
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'Save changes' }),
        ).toBeEnabled();
    };
    const respond = async (route: import('@playwright/test').Route) =>
        route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    let uploads = 0;
    let release!: () => void;
    const uploadGate = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/admin/restaurants/42/photos', async (route) => {
        uploads++;
        if (uploads === 1) {
            await uploadGate;
            await route.abort('failed');
        } else {
            state.props.restaurant.photos.push({
                id: 103,
                url: png,
                position: 3,
                is_cover: false,
            });
            await respond(route);
        }
    });
    await page.getByLabel('Add restaurant photos').setInputFiles({
        name: 'new.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png.split(',')[1], 'base64'),
    });
    await page
        .getByRole('button', { name: 'Upload photos' })
        .evaluate((button) => {
            (button as HTMLButtonElement).click();
            (button as HTMLButtonElement).click();
        });
    await expect(
        page.getByRole('button', { name: 'Save changes' }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Remove photo 1', exact: true }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Set photo 2 as cover' }),
    ).toBeDisabled();
    release();
    await expect(page.getByRole('alert')).toContainText(
        'Connection interrupted',
    );
    expect(uploads).toBe(1);
    await assertUnsaved();
    await page.getByRole('button', { name: 'Upload photos' }).click();
    await expect(
        page
            .getByRole('region', { name: 'Existing restaurant photos' })
            .getByRole('img'),
    ).toHaveCount(3);
    await assertUnsaved();
    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const photoCards = gallery.locator('figure');

    const originalPhotoOrder = await gallery
        .getByRole('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('alt')),
        );

    await expect(photoCards).toHaveCount(3);

    await expect(
        photoCards.first().getByText('Cover', { exact: true }),
    ).toBeVisible();

    await expect(photoCards.first()).toHaveClass(/border-emerald-500/);
    let covers = 0;
    await page.route(
        '**/admin/restaurants/42/photos/102/cover',
        async (route) => {
            covers++;
            if (covers === 1)
                await route.fulfill({
                    status: 500,
                    body: 'Private diagnostics',
                });
            else {
                state.props.restaurant.photos =
                    state.props.restaurant.photos.map((p) => ({
                        ...p,
                        is_cover: p.id === 102,
                    }));
                await respond(route);
            }
        },
    );
    await page.getByRole('button', { name: 'Set photo 2 as cover' }).click();
    await expect(page.getByRole('alert')).toContainText(
        'Unable to change the cover',
    );
    await assertUnsaved();
    expect(covers).toBe(1);

    await expect(photoCards).toHaveCount(3);

    await expect(gallery.getByText('Cover', { exact: true })).toHaveCount(1);

    await expect(
        photoCards.first().getByText('Cover', { exact: true }),
    ).toBeVisible();

    await expect(
        photoCards.first().getByText('Cover photo', { exact: true }),
    ).toBeVisible();

    await expect(photoCards.first()).toHaveClass(/border-emerald-500/);

    await expect(
        photoCards.nth(1).getByText('Cover', { exact: true }),
    ).toHaveCount(0);

    await expect(photoCards.nth(1)).not.toHaveClass(/border-emerald-500/);

    await expect(
        gallery.getByRole('button', {
            name: 'Set photo 2 as cover',
            exact: true,
        }),
    ).toBeEnabled();

    expect(
        await gallery
            .getByRole('img')
            .evaluateAll((images) =>
                images.map((image) => image.getAttribute('alt')),
            ),
    ).toEqual(originalPhotoOrder);
    await page.getByRole('button', { name: 'Set photo 2 as cover' }).click();
    await expect(page.locator('figure').nth(1)).toContainText('Cover photo');
    await assertUnsaved();
    let removals = 0;
    await page.route('**/admin/restaurants/42/photos/102', async (route) => {
        removals++;
        if (removals === 1) await route.abort('failed');
        else {
            state.props.restaurant.photos = state.props.restaurant.photos
                .filter((p) => p.id !== 102)
                .map((p, i) => ({ ...p, position: i + 1, is_cover: i === 0 }));
            await respond(route);
        }
    });
    await page
        .getByRole('button', { name: 'Remove photo 2', exact: true })
        .click();
    const dialog = page.getByRole('dialog', {
        name: 'Remove restaurant photo?',
    });
    await expect(dialog).toContainText('permanently removed');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
    expect(removals).toBe(0);
    await page
        .getByRole('button', { name: 'Remove photo 2', exact: true })
        .click();
    await dialog
        .getByRole('button', { name: 'Remove photo', exact: true })
        .click();
    await expect(dialog.getByRole('alert')).toContainText(
        'Connection interrupted',
    );
    await dialog
        .getByRole('button', { name: 'Check photo status', exact: true })
        .click();
    await expect(dialog.getByRole('alert')).toContainText(
        'still in the gallery',
    );
    expect(removals).toBe(1);
    await dialog
        .getByRole('button', { name: 'Remove photo', exact: true })
        .click();
    await expect(dialog).toBeHidden();
    await expect(
        page
            .getByRole('region', { name: 'Existing restaurant photos' })
            .getByRole('img'),
    ).toHaveCount(2);
    await expect(page.locator('figure').first()).toContainText('Cover photo');
    await expect(
        page.getByRole('button', { name: 'Remove photo 1', exact: true }),
    ).toBeFocused();
    await assertUnsaved();
});

test('different restaurant identity resets edits and baseline after Inertia navigation', async ({
    page,
}) => {
    const state = await mount(page);
    await page.getByLabel('Restaurant name').fill('Unsaved first restaurant');
    await page.getByRole('checkbox', { name: 'Tausug', exact: true }).check();
    // Model a redirect from the directory into another draft, same page component.
    await page.route('**/admin/restaurants', async (route) => {
        state.props.restaurant.id = 43;
        state.props.restaurant.name = 'Second restaurant';
        state.props.restaurant.cuisine_ids = [];
        state.url = '/admin/restaurants/43/edit';
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('link', { name: 'Back to restaurants' }).click();
    await expect(page).toHaveURL('/admin/restaurants/43/edit');
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Second restaurant',
    );
    await expect(
        page.getByRole('checkbox', { name: 'Tausug', exact: true }),
    ).not.toBeChecked();
    let body: unknown;
    await page.route('**/admin/restaurants/43', async (route) => {
        body = route.request().postDataJSON();
        await route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect
        .poll(() => body)
        .toEqual({
            name: 'Second restaurant',
            description: 'Saved description',
            address: 'Saved address',
        });
});

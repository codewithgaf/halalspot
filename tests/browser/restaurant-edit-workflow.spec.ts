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
            workspaceLinks: {
                details: url,
                evidence: '/admin/restaurants/42/evidence',
                publication: '/admin/restaurants/42/publication',
            },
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
    const workspaces = page.getByRole('navigation', {
        name: 'Restaurant workspaces',
        exact: true,
    });
    for (const link of await workspaces.getByRole('link').all()) {
        await expect(link).toHaveAttribute('aria-disabled', 'true');
        await link.evaluate((element) => (element as HTMLElement).click());
    }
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
    const workspaces = page.getByRole('navigation', {
        name: 'Restaurant workspaces',
        exact: true,
    });
    for (const link of await workspaces.getByRole('link').all()) {
        await expect(link).toHaveAttribute('aria-disabled', 'true');
        await link.evaluate((element) => (element as HTMLElement).click());
    }
    await expect(page).toHaveURL(url);
    release();
    await expect(page.getByRole('alert')).toContainText(
        'Connection interrupted',
    );

    expect(uploads).toBe(1);
    await assertUnsaved();

    const uploadButton = page.getByRole('button', {
        name: 'Upload photos',
        exact: true,
    });

    const pendingPreviews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const preview = pendingPreviews.getByRole('img', {
        name: 'Preview of new.png',
    });

    await expect(preview).toBeVisible();

    const originalPreviewUrl = await preview.getAttribute('src');

    await expect(uploadButton).toBeDisabled();

    await expect(page.getByLabel('Add restaurant photos')).toBeDisabled();

    await expect(
        pendingPreviews.getByRole('button', {
            name: 'Remove pending photo new.png',
        }),
    ).toBeDisabled();

    await expect(
        pendingPreviews.getByRole('button', {
            name: 'Clear selection',
        }),
    ).toBeDisabled();

    let galleryRefreshes = 0;

    await page.route('**/admin/restaurants/42/edit', async (route) => {
        expect(route.request().method()).toBe('GET');

        expect(route.request().headers()['x-inertia-partial-data']).toBe(
            'restaurant',
        );

        galleryRefreshes++;

        await respond(route);
    });

    await page
        .getByRole('button', {
            name: 'Refresh gallery',
            exact: true,
        })
        .click();

    await expect(
        page.getByRole('heading', {
            name: 'Gallery refreshed',
            exact: true,
        }),
    ).toBeVisible();

    expect(galleryRefreshes).toBe(1);
    expect(uploads).toBe(1);

    await expect(uploadButton).toBeDisabled();

    await expect(preview).toHaveAttribute('src', originalPreviewUrl!);

    await assertUnsaved();

    await page
        .getByRole('button', {
            name: 'I have reviewed the gallery — enable upload',
            exact: true,
        })
        .click();

    await expect(uploadButton).toBeEnabled();

    // Enabling upload must not automatically submit.
    expect(uploads).toBe(1);

    // Only this explicit action submits another POST.
    await uploadButton.click();

    await expect.poll(() => uploads).toBe(2);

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

test('pending photo previews preserve additive selections without changing the saved gallery', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    await expect(gallery.locator('img')).toHaveCount(2);

    await picker.setInputFiles({
        name: 'front.png',
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    await expect(previews).toBeVisible();

    await expect(
        previews.getByRole('img', {
            name: 'Preview of front.png',
        }),
    ).toBeVisible();

    await expect(previews.locator('img')).toHaveCount(1);

    await picker.setInputFiles({
        name: 'interior.png',
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    await expect(previews.locator('img')).toHaveCount(2);

    await expect(
        previews.getByRole('img', {
            name: 'Preview of front.png',
        }),
    ).toBeVisible();

    await expect(
        previews.getByRole('img', {
            name: 'Preview of interior.png',
        }),
    ).toBeVisible();

    await expect(
        previews.getByText('Not uploaded yet', {
            exact: true,
        }),
    ).toHaveCount(2);

    await expect(previews.getByText('4 of 5 slots after upload')).toBeVisible();

    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);

    await expect(
        page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        }),
    ).toBeEnabled();
});

test('removing a pending photo excludes its file from the upload payload', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    const mutations: string[] = [];

    await page.route('**/admin/restaurants/42/photos**', async (route) => {
        const method = route.request().method();

        if (method === 'DELETE') {
            mutations.push(method);
            await route.abort();
            return;
        }

        if (method === 'POST') {
            mutations.push(method);
            await route.fulfill({
                status: 500,
                body: 'Simulated upload failure',
            });
            return;
        }

        await route.continue();
    });

    await picker.setInputFiles(
        ['front.png', 'interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    await previews
        .getByRole('button', {
            name: 'Remove pending photo interior.png',
            exact: true,
        })
        .click();

    await expect(previews.locator('img')).toHaveCount(2);

    await expect(
        previews.getByRole('img', {
            name: 'Preview of interior.png',
        }),
    ).toHaveCount(0);

    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);

    expect(mutations).toEqual([]);

    const requestPromise = page.waitForRequest(
        (request) =>
            request.method() === 'POST' &&
            new URL(request.url()).pathname === '/admin/restaurants/42/photos',
    );

    await page
        .getByRole('button', {
            name: 'Upload photos',
            exact: true,
        })
        .click();

    const request = await requestPromise;
    const payload = request.postData() ?? '';

    expect(request.headers()['content-type']).toContain('multipart/form-data');

    expect(payload).toContain('filename="front.png"');
    expect(payload).toContain('filename="food.png"');
    expect(payload).not.toContain('filename="interior.png"');

    await expect(
        page.getByRole('alert').filter({
            hasText: 'Unable to confirm the upload outcome.',
        }),
    ).toBeVisible();

    await expect(
        page.getByRole('button', {
            name: 'Refresh gallery',
            exact: true,
        }),
    ).toBeEnabled();

    await expect(
        page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        }),
    ).toBeDisabled();

    await expect(previews.locator('img')).toHaveCount(2);

    await expect(
        previews.getByText('Upload outcome unconfirmed', {
            exact: true,
        }),
    ).toHaveCount(2);

    expect(mutations).toEqual(['POST']);
});

test('clearing pending photos revokes preview URLs and preserves the saved gallery', async ({
    page,
}) => {
    await page.addInitScript(() => {
        const originalRevoke = URL.revokeObjectURL.bind(URL);

        URL.revokeObjectURL = (url: string) => {
            const revoked = JSON.parse(
                document.documentElement.dataset.revokedPhotoUrls ?? '[]',
            ) as string[];

            revoked.push(url);

            document.documentElement.dataset.revokedPhotoUrls =
                JSON.stringify(revoked);

            originalRevoke(url);
        };
    });

    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const uploadButton = page.getByRole('button', {
        name: 'Upload photos',
        exact: true,
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    await picker.setInputFiles(
        ['front.png', 'interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    const previewUrls = await previews
        .locator('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('src')),
        );

    expect(new Set(previewUrls).size).toBe(3);

    for (const url of previewUrls) {
        expect(url).toMatch(/^blob:/);
    }

    await expect(uploadButton).toBeEnabled();

    await previews
        .getByRole('button', {
            name: 'Clear selection',
            exact: true,
        })
        .click();

    await expect(previews).toHaveCount(0);
    await expect(uploadButton).toBeDisabled();
    await expect(picker).toBeFocused();

    await expect
        .poll(async () =>
            page.evaluate(
                () =>
                    JSON.parse(
                        document.documentElement.dataset.revokedPhotoUrls ??
                            '[]',
                    ) as string[],
            ),
        )
        .toEqual(expect.arrayContaining(previewUrls));

    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);

    await picker.setInputFiles({
        name: 'front.png',
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    await expect(previews.locator('img')).toHaveCount(1);
    await expect(uploadButton).toBeEnabled();
});

test('pending photo validation rejects invalid files and excess capacity without losing valid selections', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const uploadButton = page.getByRole('button', {
        name: 'Upload photos',
        exact: true,
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    const maxPhotoBytes = 5 * 1024 * 1024;

    // Establish one valid pending photo.
    await picker.setInputFiles({
        name: 'front.png',
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    const originalPreview = previews.getByRole('img', {
        name: 'Preview of front.png',
        exact: true,
    });

    await expect(originalPreview).toBeVisible();

    const originalUrl = await originalPreview.getAttribute('src');

    expect(originalUrl).toMatch(/^blob:/);

    async function assertSelectionPreserved() {
        await expect(previews.locator('img')).toHaveCount(1);

        await expect(originalPreview).toHaveAttribute('src', originalUrl!);

        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(2);

        await expect(uploadButton).toBeEnabled();
    }

    const invalidFileMessage = page.getByText(
        'Select JPG, PNG, or WebP images, each no larger than 5 MiB.',
        { exact: true },
    );

    // Reject unsupported file types.
    await picker.setInputFiles({
        name: 'document.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Invalid photo'),
    });

    await expect(invalidFileMessage).toBeVisible();
    await assertSelectionPreserved();

    // Reject files exceeding the size limit by one byte.
    await picker.setInputFiles({
        name: 'oversized.png',
        mimeType: 'image/png',
        buffer: Buffer.alloc(maxPhotoBytes + 1),
    });

    await expect(invalidFileMessage).toBeVisible();
    await assertSelectionPreserved();

    // Reject empty image files.
    await picker.setInputFiles({
        name: 'empty.png',
        mimeType: 'image/png',
        buffer: Buffer.alloc(0),
    });

    await expect(invalidFileMessage).toBeVisible();
    await assertSelectionPreserved();

    // Reject a batch exceeding the remaining capacity.
    await picker.setInputFiles(
        ['extra-1.png', 'extra-2.png', 'extra-3.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(
        page.getByText('You can select up to 2 more photo(s).', {
            exact: true,
        }),
    ).toBeVisible();

    await assertSelectionPreserved();

    // Accept a valid batch reaching the capacity boundary.
    await picker.setInputFiles(
        ['interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    await expect(previews.getByText('5 of 5 slots after upload')).toBeVisible();

    await expect(invalidFileMessage).toHaveCount(0);

    await expect(
        page.getByText('You can select up to 2 more photo(s).', {
            exact: true,
        }),
    ).toHaveCount(0);

    await expect(uploadButton).toBeEnabled();
});

test('removing pending photos restores keyboard focus to the next appropriate control', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    await picker.setInputFiles(
        ['front.png', 'interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    const frontRemove = previews.getByRole('button', {
        name: 'Remove pending photo front.png',
        exact: true,
    });

    const interiorRemove = previews.getByRole('button', {
        name: 'Remove pending photo interior.png',
        exact: true,
    });

    const foodRemove = previews.getByRole('button', {
        name: 'Remove pending photo food.png',
        exact: true,
    });

    // Remove the middle photo using the keyboard.
    await interiorRemove.focus();
    await expect(interiorRemove).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(previews.locator('img')).toHaveCount(2);
    await expect(interiorRemove).toHaveCount(0);
    await expect(foodRemove).toBeFocused();

    // Remove the last photo.
    await page.keyboard.press('Enter');

    await expect(previews.locator('img')).toHaveCount(1);
    await expect(foodRemove).toHaveCount(0);
    await expect(frontRemove).toBeFocused();

    // Remove the only remaining pending photo.
    await page.keyboard.press('Enter');

    await expect(previews).toHaveCount(0);
    await expect(picker).toBeFocused();

    await expect(
        page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        }),
    ).toBeDisabled();

    // Existing saved photos must remain unchanged.
    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);
});

test('server photo validation rejection preserves pending previews and unsaved restaurant details', async ({
    page,
}) => {
    const state = await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const uploadButton = page.getByRole('button', {
        name: 'Upload photos',
        exact: true,
    });

    const restaurantName = page.getByLabel('Restaurant name');

    await restaurantName.fill('Unsaved restaurant name');

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    const validationMessage = 'The selected photo could not be accepted.';

    let uploads = 0;

    await page.route('**/admin/restaurants/42/photos', async (route) => {
        uploads++;

        state.props.errors = {
            'photos.0': validationMessage,
        };

        await route.fulfill({
            json: state,
            headers: { 'X-Inertia': 'true' },
        });
    });

    await picker.setInputFiles(
        ['front.png', 'interior.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(2);

    const originalUrls = await previews
        .locator('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('src')),
        );

    await uploadButton.click();

    await expect(
        page.getByRole('alert').filter({
            hasText: validationMessage,
        }),
    ).toBeVisible();

    expect(uploads).toBe(1);

    await expect(previews.locator('img')).toHaveCount(2);

    const retainedUrls = await previews
        .locator('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('src')),
        );

    expect(retainedUrls).toEqual(originalUrls);

    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);

    await expect(restaurantName).toHaveValue('Unsaved restaurant name');

    await expect(uploadButton).toBeEnabled();

    await expect(
        page.getByRole('button', {
            name: 'Save changes',
            exact: true,
        }),
    ).toBeEnabled();

    // Correct the pending selection.
    await previews
        .getByRole('button', {
            name: 'Remove pending photo front.png',
            exact: true,
        })
        .click();

    await expect(previews.locator('img')).toHaveCount(1);

    await expect(
        previews.getByRole('img', {
            name: 'Preview of interior.png',
            exact: true,
        }),
    ).toHaveAttribute('src', originalUrls[1]!);

    await expect(
        page.getByText(validationMessage, {
            exact: true,
        }),
    ).toHaveCount(0);

    expect(uploads).toBe(1);
});

test('confirmed photo upload clears pending previews and preserves unsaved restaurant details', async ({
    page,
}) => {
    await page.addInitScript(() => {
        const originalRevoke = URL.revokeObjectURL.bind(URL);

        URL.revokeObjectURL = (url: string) => {
            const revoked = JSON.parse(
                document.documentElement.dataset.revokedPhotoUrls ?? '[]',
            ) as string[];

            revoked.push(url);

            document.documentElement.dataset.revokedPhotoUrls =
                JSON.stringify(revoked);

            originalRevoke(url);
        };
    });

    const state = await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const gallery = page.getByRole('region', {
        name: 'Existing restaurant photos',
    });

    const uploadButton = page.getByRole('button', {
        name: 'Upload photos',
        exact: true,
    });

    const restaurantName = page.getByLabel('Restaurant name');

    await restaurantName.fill('Unsaved restaurant name');

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    let uploads = 0;

    await page.route('**/admin/restaurants/42/photos', async (route) => {
        uploads++;

        state.props.restaurant.photos.push(
            {
                id: 103,
                url: png,
                position: 3,
                is_cover: false,
            },
            {
                id: 104,
                url: png,
                position: 4,
                is_cover: false,
            },
        );

        await route.fulfill({
            json: state,
            headers: { 'X-Inertia': 'true' },
        });
    });

    await picker.setInputFiles(
        ['front.png', 'interior.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(2);

    const previewUrls = await previews
        .locator('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('src')),
        );

    for (const url of previewUrls) {
        expect(url).toMatch(/^blob:/);
    }

    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(2);

    await uploadButton.click();

    // Confirm that the server-provided gallery is displayed.
    await expect(gallery.getByAltText(/^Restaurant photo \d+$/)).toHaveCount(4);

    expect(uploads).toBe(1);

    // Temporary selections must be cleared.
    await expect(previews).toHaveCount(0);
    await expect(uploadButton).toBeDisabled();
    await expect(picker).toHaveValue('');

    // All pending preview URLs must be revoked.
    await expect
        .poll(async () =>
            page.evaluate(
                () =>
                    JSON.parse(
                        document.documentElement.dataset.revokedPhotoUrls ??
                            '[]',
                    ) as string[],
            ),
        )
        .toEqual(expect.arrayContaining(previewUrls));

    // Preserve the existing cover.
    await expect(gallery.getByText('Cover', { exact: true })).toHaveCount(1);

    await expect(
        gallery.locator('figure').first().getByText('Cover', {
            exact: true,
        }),
    ).toBeVisible();

    // Unsaved restaurant details must remain intact.
    await expect(restaurantName).toHaveValue('Unsaved restaurant name');

    await expect(
        page.getByRole('button', {
            name: 'Save changes',
            exact: true,
        }),
    ).toBeEnabled();

    // The updated capacity permits one more selection.
    await expect(picker).toBeEnabled();

    await picker.setInputFiles({
        name: 'food.png',
        mimeType: 'image/png',
        buffer: imageBuffer,
    });

    await expect(previews.locator('img')).toHaveCount(1);

    await expect(previews.getByText('5 of 5 slots after upload')).toBeVisible();

    await expect(uploadButton).toBeEnabled();
});

for (const theme of ['light', 'dark'] as const) {
    for (const width of [
        320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920,
    ]) {
        test(`pending photo previews fit ${width}px in ${theme} mode`, async ({
            page,
        }) => {
            await page.setViewportSize({
                width,
                height: 900,
            });

            await page.emulateMedia({
                colorScheme: theme,
            });

            await mount(page);

            await page.evaluate((selectedTheme) => {
                document.documentElement.classList.toggle(
                    'dark',
                    selectedTheme === 'dark',
                );
            }, theme);

            const picker = page.getByLabel('Add restaurant photos', {
                exact: true,
            });

            const previews = page.getByRole('region', {
                name: 'Selected for upload',
            });

            const gallery = page.getByRole('region', {
                name: 'Existing restaurant photos',
            });

            const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

            await picker.setInputFiles(
                [
                    'restaurant-front-with-a-very-long-filename.png',
                    'restaurant-interior.png',
                    'restaurant-food.png',
                ].map((name) => ({
                    name,
                    mimeType: 'image/png',
                    buffer: imageBuffer,
                })),
            );

            await expect(previews).toBeVisible();

            await expect(previews.locator('img')).toHaveCount(3);

            await expect(
                previews.getByText('Not uploaded yet', {
                    exact: true,
                }),
            ).toHaveCount(3);

            await expect(
                previews.getByText('5 of 5 slots after upload'),
            ).toBeVisible();

            await expect(
                gallery.getByAltText(/^Restaurant photo \d+$/),
            ).toHaveCount(2);

            // Confirm the requested theme is active.
            const isDark = await page.evaluate(() =>
                document.documentElement.classList.contains('dark'),
            );

            expect(isDark).toBe(theme === 'dark');

            // No document-level horizontal overflow.
            await expect
                .poll(async () =>
                    page.evaluate(
                        () =>
                            document.documentElement.scrollWidth -
                            document.documentElement.clientWidth,
                    ),
                )
                .toBeLessThanOrEqual(1);

            // Preview cards must remain inside their region.
            const regionBox = await previews.boundingBox();

            expect(regionBox).not.toBeNull();

            const cards = previews.locator('figure');

            await expect(cards).toHaveCount(3);

            for (const card of await cards.all()) {
                const cardBox = await card.boundingBox();

                expect(cardBox).not.toBeNull();

                expect(cardBox!.x).toBeGreaterThanOrEqual(regionBox!.x - 1);

                expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(
                    regionBox!.x + regionBox!.width + 1,
                );
            }

            // Preserve accessible removal touch targets.
            const removeButtons = previews.getByRole('button', {
                name: /^Remove pending photo /,
            });

            await expect(removeButtons).toHaveCount(3);

            for (const button of await removeButtons.all()) {
                const box = await button.boundingBox();

                expect(box).not.toBeNull();
                expect(box!.width).toBeGreaterThanOrEqual(44);
                expect(box!.height).toBeGreaterThanOrEqual(44);
            }

            await expect(
                previews.getByRole('button', {
                    name: 'Clear selection',
                    exact: true,
                }),
            ).toBeEnabled();

            await expect(
                page.getByRole('button', {
                    name: 'Upload photos',
                    exact: true,
                }),
            ).toBeEnabled();
        });
    }
}

test('photo validation errors are accessible and clear after correcting the selection', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', { exact: true });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const errorMessage =
        'Select JPG, PNG, or WebP images, each no larger than 5 MiB.';

    // Initial state: instructions without validation errors.
    await expect(picker).toHaveAttribute('aria-invalid', 'false');

    await expect(picker).toHaveAccessibleDescription(/Maximum 5 MiB each/);

    // Select an unsupported file.
    await picker.setInputFiles({
        name: 'document.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Invalid photo'),
    });

    await expect(
        page.getByRole('alert').filter({
            hasText: errorMessage,
        }),
    ).toBeVisible();

    // The picker exposes its invalid state.
    await expect(picker).toHaveAttribute('aria-invalid', 'true');

    // Instructions and errors are both accessible.
    await expect(picker).toHaveAccessibleDescription(/Maximum 5 MiB each/);

    await expect(picker).toHaveAccessibleDescription(
        /Select JPG, PNG, or WebP images, each no larger than 5 MiB/,
    );

    await expect(previews).toHaveCount(0);

    // Correct the invalid selection.
    await picker.setInputFiles({
        name: 'front.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png.split(',')[1], 'base64'),
    });

    await expect(previews.locator('img')).toHaveCount(1);

    // The invalid state and error description are cleared.
    await expect(picker).toHaveAttribute('aria-invalid', 'false');

    await expect(picker).not.toHaveAccessibleDescription(
        /Select JPG, PNG, or WebP images, each no larger than 5 MiB/,
    );

    // Original instructions must remain accessible.
    await expect(picker).toHaveAccessibleDescription(/Maximum 5 MiB each/);

    await expect(
        page.getByText(errorMessage, {
            exact: true,
        }),
    ).toHaveCount(0);
});

test('photo picker remains reachable through sequential keyboard navigation', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const heading = page.getByRole('heading', {
        name: 'Add more restaurant photos',
        exact: true,
    });

    await expect(picker).toBeEnabled();

    await expect(heading).toHaveAttribute('tabindex', '-1');

    // Verify the native input remains in the Tab order.
    expect(
        await picker.evaluate((element: HTMLInputElement) => element.tabIndex),
    ).toBe(0);

    // Establish a starting point before the file picker.
    await heading.focus();
    await expect(heading).toBeFocused();

    // Navigate using the actual keyboard.
    await page.keyboard.press('Tab');

    await expect(picker).toBeFocused();
});

test('removing the final pending photo focuses the upload heading when the picker is disabled', async ({
    page,
}) => {
    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const heading = page.getByRole('heading', {
        name: 'Add more restaurant photos',
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    await picker.setInputFiles({
        name: 'front.png',
        mimeType: 'image/png',
        buffer: Buffer.from(png.split(',')[1], 'base64'),
    });

    await expect(previews.locator('img')).toHaveCount(1);

    // Simulate an unavailable file picker.
    await picker.evaluate((element: HTMLInputElement) => {
        element.disabled = true;
    });

    await expect(picker).toBeDisabled();

    const removeButton = previews.getByRole('button', {
        name: 'Remove pending photo front.png',
        exact: true,
    });

    await removeButton.focus();
    await expect(removeButton).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(previews).toHaveCount(0);

    // The disabled picker cannot receive focus.
    // The upload heading must receive it instead.
    await expect(heading).toBeFocused();

    await expect(
        page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        }),
    ).toBeDisabled();
});

test('removing one pending photo revokes only its own preview URL', async ({
    page,
}) => {
    await page.addInitScript(() => {
        const originalRevoke = URL.revokeObjectURL.bind(URL);

        URL.revokeObjectURL = (url: string) => {
            const revoked = JSON.parse(
                document.documentElement.dataset.revokedPhotoUrls ?? '[]',
            ) as string[];

            revoked.push(url);

            document.documentElement.dataset.revokedPhotoUrls =
                JSON.stringify(revoked);

            originalRevoke(url);
        };
    });

    await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    await picker.setInputFiles(
        ['front.png', 'interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    const front = previews.getByRole('img', {
        name: 'Preview of front.png',
        exact: true,
    });

    const interior = previews.getByRole('img', {
        name: 'Preview of interior.png',
        exact: true,
    });

    const food = previews.getByRole('img', {
        name: 'Preview of food.png',
        exact: true,
    });

    const frontUrl = await front.getAttribute('src');
    const interiorUrl = await interior.getAttribute('src');
    const foodUrl = await food.getAttribute('src');

    for (const url of [frontUrl, interiorUrl, foodUrl]) {
        expect(url).toMatch(/^blob:/);
    }

    expect(new Set([frontUrl, interiorUrl, foodUrl]).size).toBe(3);

    await previews
        .getByRole('button', {
            name: 'Remove pending photo interior.png',
            exact: true,
        })
        .click();

    await expect(previews.locator('img')).toHaveCount(2);
    await expect(interior).toHaveCount(0);

    const readRevokedUrls = () =>
        page.evaluate(
            () =>
                JSON.parse(
                    document.documentElement.dataset.revokedPhotoUrls ?? '[]',
                ) as string[],
        );

    await expect.poll(readRevokedUrls).toContain(interiorUrl);

    const revokedUrls = await readRevokedUrls();

    expect(revokedUrls).not.toContain(frontUrl);
    expect(revokedUrls).not.toContain(foodUrl);

    await expect(front).toHaveAttribute('src', frontUrl!);
    await expect(food).toHaveAttribute('src', foodUrl!);

    // Remaining previews must still contain decoded images.
    await expect
        .poll(() =>
            front.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);

    await expect
        .poll(() =>
            food.evaluate((image: HTMLImageElement) => image.naturalWidth),
        )
        .toBeGreaterThan(0);

    // Release the remaining URLs.
    await previews
        .getByRole('button', {
            name: 'Clear selection',
            exact: true,
        })
        .click();

    await expect(previews).toHaveCount(0);

    await expect
        .poll(readRevokedUrls)
        .toEqual(expect.arrayContaining([frontUrl, interiorUrl, foodUrl]));

    // Each preview URL should be revoked exactly once.
    const finalRevokedUrls = await readRevokedUrls();

    for (const url of [frontUrl, interiorUrl, foodUrl]) {
        expect(
            finalRevokedUrls.filter((revokedUrl) => revokedUrl === url),
        ).toHaveLength(1);
    }
});

test('leaving the restaurant editor revokes all remaining pending preview URLs', async ({
    page,
}) => {
    await page.addInitScript(() => {
        const originalRevoke = URL.revokeObjectURL.bind(URL);

        URL.revokeObjectURL = (url: string) => {
            const revoked = JSON.parse(
                document.documentElement.dataset.revokedPhotoUrls ?? '[]',
            ) as string[];

            revoked.push(url);

            document.documentElement.dataset.revokedPhotoUrls =
                JSON.stringify(revoked);

            originalRevoke(url);
        };
    });

    const state = await mount(page);

    const picker = page.getByLabel('Add restaurant photos', {
        exact: true,
    });

    const previews = page.getByRole('region', {
        name: 'Selected for upload',
    });

    const imageBuffer = Buffer.from(png.split(',')[1], 'base64');

    await picker.setInputFiles(
        ['front.png', 'interior.png', 'food.png'].map((name) => ({
            name,
            mimeType: 'image/png',
            buffer: imageBuffer,
        })),
    );

    await expect(previews.locator('img')).toHaveCount(3);

    const previewUrls = await previews
        .locator('img')
        .evaluateAll((images) =>
            images.map((image) => image.getAttribute('src')),
        );

    expect(new Set(previewUrls).size).toBe(3);

    for (const url of previewUrls) {
        expect(url).toMatch(/^blob:/);
    }

    // Mark the current document to detect a full reload.
    await page.evaluate(() => {
        document.documentElement.dataset.photoCleanupDocument = 'original';
    });

    let directoryVisits = 0;

    await page.route('**/admin/restaurants', async (route) => {
        directoryVisits++;

        expect(route.request().method()).toBe('GET');

        expect(route.request().headers()['x-inertia']).toBe('true');

        await route.fulfill({
            json: {
                ...state,
                component: 'admin/restaurants/index',
                url: '/admin/restaurants',
                props: {
                    auth: state.props.auth,
                    name: state.props.name,
                    errors: {},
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
                    filters: {
                        search: '',
                        status: null,
                    },
                    stats: {
                        totalRestaurants: 0,
                        draftRestaurants: 0,
                        publishedRestaurants: 0,
                        archivedRestaurants: 0,
                    },
                },
            },
            headers: { 'X-Inertia': 'true' },
        });
    });

    await page
        .getByRole('link', {
            name: 'Back to restaurants',
            exact: true,
        })
        .click();

    await expect(page).toHaveURL(/\/admin\/restaurants$/);

    await expect(
        page.getByRole('heading', {
            name: 'Edit restaurant draft',
            exact: true,
        }),
    ).toHaveCount(0);

    await expect(previews).toHaveCount(0);
    await expect(picker).toHaveCount(0);

    expect(directoryVisits).toBe(1);

    // Confirm this was client-side navigation.
    await expect(page.locator('html')).toHaveAttribute(
        'data-photo-cleanup-document',
        'original',
    );

    const readRevokedUrls = () =>
        page.evaluate(
            () =>
                JSON.parse(
                    document.documentElement.dataset.revokedPhotoUrls ?? '[]',
                ) as string[],
        );

    // Component unmount must release all pending URLs.
    await expect
        .poll(readRevokedUrls)
        .toEqual(expect.arrayContaining(previewUrls));

    const revokedUrls = await readRevokedUrls();

    for (const url of previewUrls) {
        expect(
            revokedUrls.filter((revokedUrl) => revokedUrl === url),
        ).toHaveLength(1);
    }
});

for (const failure of ['network', 'http'] as const) {
    test(`${failure} failure after simulated photo commit requires gallery review without automatic retry`, async ({
        page,
    }) => {
        const state = await mount(page);

        const picker = page.getByLabel('Add restaurant photos', {
            exact: true,
        });

        const gallery = page.getByRole('region', {
            name: 'Existing restaurant photos',
        });

        const previews = page.getByRole('region', {
            name: 'Selected for upload',
        });

        const uploadButton = page.getByRole('button', {
            name: 'Upload photos',
            exact: true,
        });

        const refreshButton = page.getByRole('button', {
            name: 'Refresh gallery',
            exact: true,
        });

        const enableUploadButton = page.getByRole('button', {
            name: 'I have reviewed the gallery — enable upload',
            exact: true,
        });

        const discardButton = page.getByRole('button', {
            name: 'Discard pending selection',
            exact: true,
        });

        const restaurantName = page.getByLabel('Restaurant name');

        await restaurantName.fill('Unsaved after uncertain upload');

        let uploads = 0;
        let refreshes = 0;
        let coverChanges = 0;

        // Simulate a successful server mutation followed
        // by a failed network or HTTP response.
        await page.route('**/admin/restaurants/42/photos', async (route) => {
            expect(route.request().method()).toBe('POST');

            uploads++;

            state.props.restaurant.photos.push({
                id: 103,
                url: png,
                position: 3,
                is_cover: false,
            });

            if (failure === 'network') {
                await route.abort('failed');
            } else {
                await route.fulfill({
                    status: 500,
                    body: 'Simulated server failure after commit',
                });
            }
        });

        // Simulate a failed first reconciliation,
        // followed by successful gallery refreshes.
        await page.route('**/admin/restaurants/42/edit', async (route) => {
            expect(route.request().method()).toBe('GET');

            expect(route.request().headers()['x-inertia-partial-data']).toBe(
                'restaurant',
            );

            refreshes++;

            if (refreshes === 1) {
                if (failure === 'network') {
                    await route.abort('failed');
                } else {
                    await route.fulfill({
                        status: 500,
                        body: 'Simulated gallery refresh failure',
                    });
                }

                return;
            }

            await route.fulfill({
                json: state,
                headers: {
                    'X-Inertia': 'true',
                },
            });
        });

        // Change the cover without changing the number
        // of saved photos.
        await page.route(
            '**/admin/restaurants/42/photos/102/cover',
            async (route) => {
                expect(route.request().method()).toBe('PATCH');

                coverChanges++;

                for (const photo of state.props.restaurant.photos) {
                    photo.is_cover = photo.id === 102;
                }

                await route.fulfill({
                    json: state,
                    headers: {
                        'X-Inertia': 'true',
                    },
                });
            },
        );

        // Establish the initial saved gallery.
        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(2);

        await picker.setInputFiles({
            name: 'restaurant-front.png',
            mimeType: 'image/png',
            buffer: Buffer.from(png.split(',')[1], 'base64'),
        });

        const preview = previews.getByRole('img', {
            name: 'Preview of restaurant-front.png',
            exact: true,
        });

        await expect(preview).toBeVisible();

        const previewUrl = await preview.getAttribute('src');

        expect(previewUrl).toMatch(/^blob:/);

        // Submit the original upload.
        await uploadButton.click();

        await expect(
            page.getByRole('alert').filter({
                hasText:
                    failure === 'network'
                        ? 'Connection interrupted.'
                        : 'Unable to confirm the upload outcome.',
            }),
        ).toBeVisible();

        expect(uploads).toBe(1);

        // The browser has not received the updated gallery.
        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(2);

        await expect(uploadButton).toBeDisabled();
        await expect(picker).toBeDisabled();

        await expect(preview).toHaveAttribute('src', previewUrl!);

        await expect(
            previews.getByText('Upload outcome unconfirmed', {
                exact: true,
            }),
        ).toBeVisible();

        // First reconciliation attempt fails.
        await refreshButton.click();

        await expect(
            page.getByRole('alert').filter({
                hasText: 'Unable to refresh the restaurant gallery.',
            }),
        ).toBeVisible();

        expect(refreshes).toBe(1);
        expect(uploads).toBe(1);

        // Failed reconciliation must not authorize retry.
        await expect(uploadButton).toBeDisabled();
        await expect(picker).toBeDisabled();
        await expect(refreshButton).toBeEnabled();
        await expect(enableUploadButton).toHaveCount(0);

        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(2);

        await expect(preview).toHaveAttribute('src', previewUrl!);

        await expect(restaurantName).toHaveValue(
            'Unsaved after uncertain upload',
        );

        // Second reconciliation succeeds.
        await refreshButton.click();

        await expect(
            page.getByRole('heading', {
                name: 'Gallery refreshed',
                exact: true,
            }),
        ).toBeVisible();

        expect(refreshes).toBe(2);

        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(3);

        expect(uploads).toBe(1);

        await expect(uploadButton).toBeDisabled();

        await expect(
            page.getByText('The original upload outcome remains unconfirmed.', {
                exact: false,
            }),
        ).toBeVisible();

        await expect(
            page.getByText(
                'Retrying may create duplicate photos if the original upload succeeded.',
                { exact: true },
            ),
        ).toBeVisible();

        await expect(preview).toHaveAttribute('src', previewUrl!);

        // Explicitly authorize a retry without submitting.
        await enableUploadButton.click();

        await expect(uploadButton).toBeEnabled();

        expect(uploads).toBe(1);

        // Retry approval does not resolve uncertainty.
        await expect(
            previews.getByText('Upload outcome unconfirmed', {
                exact: true,
            }),
        ).toBeVisible();

        // The authorized pending selection remains protected.
        await expect(picker).toBeDisabled();

        await expect(
            previews.getByRole('button', {
                name: 'Remove pending photo restaurant-front.png',
                exact: true,
            }),
        ).toBeDisabled();

        await expect(
            previews.getByRole('button', {
                name: 'Clear selection',
                exact: true,
            }),
        ).toBeDisabled();

        // Change the saved gallery after retry authorization.
        await gallery
            .getByRole('button', {
                name: 'Set photo 2 as cover',
                exact: true,
            })
            .click();

        await expect.poll(() => coverChanges).toBe(1);

        // The gallery signature changes even though
        // the saved photo count remains the same.
        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(3);

        await expect(
            page.getByRole('alert').filter({
                hasText: 'The saved gallery has changed.',
            }),
        ).toBeVisible();

        // Stale retry authorization must be invalidated.
        await expect(uploadButton).toBeDisabled();
        await expect(picker).toBeDisabled();
        await expect(refreshButton).toBeEnabled();
        await expect(enableUploadButton).toHaveCount(0);

        expect(uploads).toBe(1);

        await expect(preview).toHaveAttribute('src', previewUrl!);

        await expect(restaurantName).toHaveValue(
            'Unsaved after uncertain upload',
        );

        // Refresh again after the saved gallery changes.
        await refreshButton.click();

        await expect(
            page.getByRole('heading', {
                name: 'Gallery refreshed',
                exact: true,
            }),
        ).toBeVisible();

        expect(refreshes).toBe(3);

        await expect(uploadButton).toBeDisabled();

        await expect(discardButton).toBeEnabled();

        // Discard affects only the local pending selection.
        await discardButton.click();

        await expect(previews).toHaveCount(0);

        await expect(
            page.getByRole('heading', {
                name: 'Gallery refreshed',
                exact: true,
            }),
        ).toHaveCount(0);

        await expect(
            gallery.getByAltText(/^Restaurant photo \d+$/),
        ).toHaveCount(3);

        await expect(uploadButton).toBeDisabled();
        await expect(picker).toBeEnabled();

        await expect(restaurantName).toHaveValue(
            'Unsaved after uncertain upload',
        );

        // No automatic retry or additional upload occurred.
        expect(uploads).toBe(1);
        expect(refreshes).toBe(3);
        expect(coverChanges).toBe(1);
    });
}

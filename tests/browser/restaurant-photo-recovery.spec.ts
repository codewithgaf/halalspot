import { expect, test, type Page } from '@playwright/test';

// Retain native desktop scrollbar gutters, as in the founder's browser.
test.use({
    permissions: ['local-network-access'],
    launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] },
});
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

const permanent =
    'This photo will be permanently removed. This action cannot be undone.';
const coverWarning = 'The first remaining photo will become the cover.';
const finalWarning =
    'No cover photo will remain until you upload another photo.';
const dialogName = 'Remove restaurant photo?';

for (const scenario of ['cover', 'non-cover', 'final'] as const) {
    test(`modal icon and accessible ${scenario} deletion consequences`, async ({
        page,
    }) => {
        const state = fixture();
        if (scenario === 'final')
            state.props.restaurant.photos = state.props.restaurant.photos.slice(
                0,
                1,
            );
        await mount(page, state);
        await page
            .getByRole('button', {
                name: `Remove photo ${scenario === 'non-cover' ? 2 : 1}`,
                exact: true,
            })
            .click();
        const dialog = page.getByRole('dialog', { name: dialogName });
        await expect(dialog.locator('svg')).toHaveCount(1);
        await expect(dialog.locator('svg')).toHaveAttribute(
            'aria-hidden',
            'true',
        );
        await expect(dialog.locator('svg')).toHaveClass(/lucide-trash/);
        await expect(dialog).toHaveAccessibleDescription(
            new RegExp(permanent.replaceAll('.', '\\.')),
        );
        if (scenario === 'cover') {
            await expect(
                dialog.getByText(coverWarning, { exact: true }),
            ).toBeVisible();
            await expect(dialog).toHaveAccessibleDescription(
                new RegExp(coverWarning.replaceAll('.', '\\.')),
            );
        } else if (scenario === 'final') {
            await expect(
                dialog.getByText(finalWarning, { exact: true }),
            ).toBeVisible();
            await expect(dialog).toHaveAccessibleDescription(
                new RegExp(finalWarning.replaceAll('.', '\\.')),
            );
        } else {
            await expect(
                dialog.getByText(coverWarning, { exact: true }),
            ).toHaveCount(0);
            await expect(
                dialog.getByText(finalWarning, { exact: true }),
            ).toHaveCount(0);
        }
    });
}

async function unsaved(page: Page, changeCategory: boolean) {
    await page
        .getByLabel('Restaurant name')
        .fill('Unsaved through reconciliation');
    await page.getByLabel('Description').fill('Unsaved description');
    await page.getByLabel('Street address').fill('Unsaved address');
    if (changeCategory)
        await page
            .getByLabel('Primary restaurant category (optional)')
            .selectOption('20');
    await page.getByRole('checkbox', { name: 'Tausug', exact: true }).check();
}
async function assertUnsaved(page: Page, category: string) {
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Unsaved through reconciliation',
    );
    await expect(page.getByLabel('Description')).toHaveValue(
        'Unsaved description',
    );
    await expect(page.getByLabel('Street address')).toHaveValue(
        'Unsaved address',
    );
    await expect(
        page.getByLabel('Primary restaurant category (optional)'),
    ).toHaveValue(category);
    await expect(
        page.getByRole('checkbox', { name: 'Tausug', exact: true }),
    ).toBeChecked();
    await expect(
        page.getByRole('button', { name: 'Save changes' }),
    ).toBeEnabled();
}

for (const { committed, last, http } of [
    { committed: false, last: false, http: false },
    { committed: true, last: false, http: false },
    { committed: true, last: true, http: false },
    { committed: true, last: false, http: true },
]) {
    test(`uncertain ${http ? 'HTTP' : 'network'} response ${committed ? 'after' : 'before'} ${last ? 'final-photo ' : ''}commit reconciles before any repeated DELETE`, async ({
        page,
    }) => {
        const state = fixture();
        if (last)
            state.props.restaurant.photos = state.props.restaurant.photos.slice(
                0,
                1,
            );
        await mount(page, state);
        await unsaved(page, committed);
        const events: string[] = [];
        let deletes = 0;
        let reloads = 0;
        const removeFromServer = () => {
            state.props.restaurant.photos = state.props.restaurant.photos
                .filter((p) => p.id !== 101)
                .map((p, i) => ({ ...p, position: i + 1, is_cover: i === 0 }));
        };
        await page.route(
            '**/admin/restaurants/42/photos/101',
            async (route) => {
                events.push('DELETE');
                deletes++;
                if (deletes === 1) {
                    if (committed) removeFromServer();
                    if (http)
                        await route.fulfill({
                            status: 500,
                            body: 'Internal diagnostics must not be shown.',
                        });
                    else await route.abort('failed');
                } else {
                    removeFromServer();
                    await route.fulfill({
                        json: state,
                        headers: { 'X-Inertia': 'true' },
                    });
                }
            },
        );
        await page.route(`**${url}`, async (route) => {
            events.push('GET');
            reloads++;
            expect(route.request().method()).toBe('GET');
            expect(route.request().headers()['x-inertia-partial-data']).toBe(
                'restaurant',
            );
            // Simulate another administrator's classifications in refreshed props.
            // Frozen initial category 91 must still be omitted by a text-only edit.
            if (!committed) {
                state.props.restaurant.restaurant_category_id = 20;
                state.props.restaurant.cuisine_ids = [3];
                state.props.restaurant.classification = {
                    category: { ...categories[0], is_active: true },
                    cuisines: [{ ...cuisines[2], is_active: true }],
                };
            }
            await route.fulfill({
                json: {
                    ...state,
                    props: { restaurant: state.props.restaurant },
                },
                headers: { 'X-Inertia': 'true' },
            });
        });
        await page
            .getByRole('button', { name: 'Remove photo 1', exact: true })
            .click();
        const dialog = page.getByRole('dialog', { name: dialogName });
        await dialog
            .getByRole('button', { name: 'Remove photo', exact: true })
            .click();
        await expect(dialog.getByRole('alert')).toContainText(
            http ? 'Unable to confirm removal' : 'Connection interrupted',
        );
        // On the baseline this action repeats DELETE without first fetching the
        // authoritative gallery. After correction it checks status instead.
        await dialog
            .getByRole('button', {
                name: /^(Remove photo|Check photo status)$/,
            })
            .click();
        await expect
            .poll(() => ({ deletes, reloads }))
            .toEqual({ deletes: 1, reloads: 1 });
        if (!committed) {
            await expect(dialog).toBeVisible();
            await expect(dialog.getByRole('alert')).toContainText(
                'still in the gallery',
            );
            await expect(
                page
                    .getByRole('region', { name: 'Existing restaurant photos' })
                    .getByRole('img'),
            ).toHaveCount(2);
            await assertUnsaved(page, '91');
            await dialog
                .getByRole('button', { name: 'Remove photo', exact: true })
                .click();
            await expect(dialog).toBeHidden();
            expect(events).toEqual(['DELETE', 'GET', 'DELETE']);
        } else {
            await expect(dialog).toBeHidden();
            expect(events).toEqual(['DELETE', 'GET']);
        }
        const gallery = page.getByRole('region', {
            name: 'Existing restaurant photos',
        });
        await expect(gallery.getByRole('img')).toHaveCount(last ? 0 : 1);
        if (last) {
            await expect(
                gallery.getByText('No photos uploaded yet.', { exact: true }),
            ).toBeVisible();
            await expect(
                page.getByLabel('Add restaurant photos'),
            ).toBeFocused();
        } else {
            await expect(
                gallery
                    .locator('figure')
                    .first()
                    .getByText('Cover photo', { exact: true }),
            ).toBeVisible();
            await expect(
                page.getByRole('button', {
                    name: 'Remove photo 1',
                    exact: true,
                }),
            ).toBeFocused();
        }
        await assertUnsaved(page, committed ? '20' : '91');
        if (!committed) {
            await page
                .getByRole('checkbox', { name: 'Tausug', exact: true })
                .uncheck();
            let body: unknown;
            await page.route('**/admin/restaurants/42', async (route) => {
                body = route.request().postDataJSON();
                state.props.errors = {
                    name: 'Validation response for retained form state.',
                };
                await route.fulfill({
                    json: state,
                    headers: { 'X-Inertia': 'true' },
                });
            });
            await page.getByRole('button', { name: 'Save changes' }).click();
            await expect
                .poll(() => body)
                .toEqual({
                    name: 'Unsaved through reconciliation',
                    description: 'Unsaved description',
                    address: 'Unsaved address',
                });
        }
    });
}

for (const refreshFailure of ['network', 'http'])
    test(`failed ${refreshFailure} reconciliation remains recoverable and cannot repeat an uncertain DELETE`, async ({
        page,
    }) => {
        const state = await mount(page);
        await unsaved(page, true);
        let deletes = 0;
        let reloads = 0;
        let release!: () => void;
        const gate = new Promise<void>((resolve) => {
            release = resolve;
        });
        await page.route(
            '**/admin/restaurants/42/photos/101',
            async (route) => {
                deletes++;
                if (deletes === 1) await route.abort('failed');
                else {
                    state.props.restaurant.photos =
                        state.props.restaurant.photos
                            .filter((p) => p.id !== 101)
                            .map((p, i) => ({
                                ...p,
                                position: i + 1,
                                is_cover: i === 0,
                            }));
                    await route.fulfill({
                        json: state,
                        headers: { 'X-Inertia': 'true' },
                    });
                }
            },
        );
        await page.route(`**${url}`, async (route) => {
            reloads++;
            if (reloads === 1) {
                await gate;
                if (refreshFailure === 'network') await route.abort('failed');
                else
                    await route.fulfill({
                        status: 500,
                        body: 'Private diagnostics must not be shown.',
                    });
            } else
                await route.fulfill({
                    json: {
                        ...state,
                        props: { restaurant: state.props.restaurant },
                    },
                    headers: { 'X-Inertia': 'true' },
                });
        });
        await page
            .getByRole('button', { name: 'Remove photo 1', exact: true })
            .click();
        const dialog = page.getByRole('dialog', { name: dialogName });
        await dialog
            .getByRole('button', { name: 'Remove photo', exact: true })
            .click();
        await expect(dialog.getByRole('alert')).toContainText(
            'Connection interrupted',
        );
        const check = dialog.getByRole('button', {
            name: 'Check photo status',
            exact: true,
        });
        await check.evaluate((button) => {
            (button as HTMLButtonElement).click();
            (button as HTMLButtonElement).click();
        });
        await expect(
            dialog.getByRole('button', { name: 'Checking...' }),
        ).toBeDisabled();
        await expect(
            dialog.getByRole('button', { name: 'Cancel', exact: true }),
        ).toBeDisabled();
        await expect(
            page.getByRole('button', { name: 'Save changes' }),
        ).toBeDisabled();
        await expect(
            page.getByRole('button', { name: 'Remove photo 2', exact: true }),
        ).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
        release();
        await expect(dialog.getByRole('alert')).toContainText(
            'Unable to confirm the photo status',
        );
        await expect(check).toBeEnabled();
        expect({ deletes, reloads }).toEqual({ deletes: 1, reloads: 1 });
        await assertUnsaved(page, '20');
        await dialog
            .getByRole('button', { name: 'Cancel', exact: true })
            .click();
        await page
            .getByRole('button', { name: 'Remove photo 1', exact: true })
            .click();
        await expect(check).toBeEnabled();
        await check.click();
        await expect(
            dialog.getByRole('button', { name: 'Remove photo', exact: true }),
        ).toBeEnabled();
        expect({ deletes, reloads }).toEqual({ deletes: 1, reloads: 2 });
        await dialog
            .getByRole('button', { name: 'Remove photo', exact: true })
            .click();
        await expect(dialog).toBeHidden();
        expect(deletes).toBe(2);
        await assertUnsaved(page, '20');
    });

for (const theme of ['light', 'dark'])
    for (const width of [390, 1280]) {
        test(`updated cover, uncertain and final-photo modals ${width}px ${theme}`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (t) => localStorage.setItem('appearance', t),
                theme,
            );
            const state = await mount(page);
            const open = async () => {
                await page
                    .getByRole('button', {
                        name: 'Remove photo 1',
                        exact: true,
                    })
                    .click();
                const dialog = page.getByRole('dialog', { name: dialogName });
                const r = await dialog.boundingBox();
                expect(
                    Math.abs(r!.x + r!.width / 2 - width / 2),
                ).toBeLessThanOrEqual(2);
                expect(
                    Math.abs(r!.y + r!.height / 2 - 450),
                ).toBeLessThanOrEqual(2);
                return dialog;
            };
            const dialog = await open();
            await expect(dialog).toHaveAccessibleDescription(
                new RegExp(coverWarning),
            );
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-final-evidence/modal-cover-${width}-${theme}.png`,
            });
            await page.route('**/admin/restaurants/42/photos/101', (route) =>
                route.abort('failed'),
            );
            await dialog
                .getByRole('button', { name: 'Remove photo', exact: true })
                .click();
            await expect(
                dialog.getByRole('button', {
                    name: 'Check photo status',
                    exact: true,
                }),
            ).toBeEnabled();
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-final-evidence/modal-uncertain-${width}-${theme}.png`,
            });
            await dialog
                .getByRole('button', { name: 'Cancel', exact: true })
                .click();
            state.props.restaurant.photos = state.props.restaurant.photos.slice(
                0,
                1,
            );
            await page.reload();
            const finalDialog = await open();
            await expect(finalDialog).toHaveAccessibleDescription(
                new RegExp(finalWarning),
            );
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-final-evidence/modal-final-${width}-${theme}.png`,
            });
        });
    }

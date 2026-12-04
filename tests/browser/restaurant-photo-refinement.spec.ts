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

test('inactive category explains retention through its accessible description', async ({
    page,
}) => {
    const state = await mount(page);
    const category = page.getByLabel('Primary restaurant category (optional)');
    await expect(category).toHaveAccessibleDescription(
        /This saved category is inactive.*keep it, clear it or replace it/,
    );
    await page.route('**/admin/restaurants/42', (route) => {
        state.props.errors = {
            restaurant_category_id: 'Please review this category.',
        };
        return route.fulfill({ json: state, headers: { 'X-Inertia': 'true' } });
    });
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(category).toBeFocused();
    await expect(category).toHaveAccessibleDescription(
        /Please review this category.*This saved category is inactive/,
    );
    await category.selectOption('20');
    await expect(category).not.toHaveAttribute('aria-describedby');
    await expect(page.locator('#category-inactive')).toHaveCount(0);
});

test('persisted photos use an icon removal trigger inside the thumbnail', async ({
    page,
}) => {
    await mount(page);
    const remove = page.getByRole('button', {
        name: 'Remove photo 1',
        exact: true,
    });
    await expect(remove).toHaveText('');
    await expect(remove.locator('svg')).toHaveCount(1);
    const imageBox = await page
        .getByRole('img', { name: 'Restaurant photo 1', exact: true })
        .boundingBox();
    const removeBox = await remove.boundingBox();
    expect(removeBox!.width).toBeGreaterThanOrEqual(44);
    expect(removeBox!.height).toBeGreaterThanOrEqual(44);
    expect(removeBox!.y).toBeGreaterThanOrEqual(imageBox!.y);
    expect(removeBox!.y + removeBox!.height).toBeLessThanOrEqual(
        imageBox!.y + imageBox!.height,
    );
});

test('permanent deletion dialog is centered and describes the consequence', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    const state = await mount(page);

    const backgroundControl = page.locator(
        'button[aria-label="Set photo 2 as cover"]',
    );

    await expect(backgroundControl).toBeEnabled();

    let coverRequests = 0;

    await page.route(
        '**/admin/restaurants/42/photos/102/cover',
        async (route) => {
            coverRequests++;

            await route.fulfill({
                json: state,
                headers: { 'X-Inertia': 'true' },
            });
        },
    );

    await backgroundControl.evaluate((element) => {
        const button = element as HTMLButtonElement;

        button.dataset.qaClicks = '0';

        button.addEventListener('click', () => {
            button.dataset.qaClicks = String(
                Number(button.dataset.qaClicks) + 1,
            );
        });
    });

    await page
        .getByRole('button', {
            name: 'Remove photo 1',
            exact: true,
        })
        .click();

    const dialog = page.getByRole('dialog', {
        name: 'Remove restaurant photo?',
    });

    await expect(dialog).toBeVisible();

    const box = await dialog.boundingBox();

    expect(box).not.toBeNull();

    expect(Math.abs(box!.x + box!.width / 2 - 640)).toBeLessThan(2);
    expect(Math.abs(box!.y + box!.height / 2 - 450)).toBeLessThan(2);

    await expect(dialog).toHaveAccessibleDescription(
        /permanently removed.*cannot be undone/,
    );

    const backgroundBox = await backgroundControl.boundingBox();

    expect(backgroundBox).not.toBeNull();

    const clickX = backgroundBox!.x + backgroundBox!.width / 2;
    const clickY = backgroundBox!.y + backgroundBox!.height / 2;

    expect(clickX).toBeGreaterThanOrEqual(0);
    expect(clickX).toBeLessThan(1280);
    expect(clickY).toBeGreaterThanOrEqual(0);
    expect(clickY).toBeLessThan(900);

    expect(
        clickX < box!.x ||
            clickX > box!.x + box!.width ||
            clickY < box!.y ||
            clickY > box!.y + box!.height,
    ).toBe(true);

    const originalUrl = page.url();

    await page.mouse.click(clickX, clickY);

    await expect(dialog).toBeVisible();
    await expect(backgroundControl).toHaveAttribute('data-qa-clicks', '0');

    expect(coverRequests).toBe(0);
    expect(page.url()).toBe(originalUrl);

    await dialog
        .getByRole('button', {
            name: 'Cancel',
            exact: true,
        })
        .click();

    await expect(dialog).toBeHidden();

    await expect(
        page
            .getByRole('region', {
                name: 'Existing restaurant photos',
            })
            .getByRole('img'),
    ).toHaveCount(2);

    await expect(backgroundControl).toBeEnabled();

    expect(coverRequests).toBe(0);
});

async function mountGallery(page: Page) {
    const state = fixture();
    state.props.restaurant.photos = Array.from({ length: 5 }, (_, i) => ({
        id: 101 + i,
        url: `/admin/places/42/photos/${101 + i}`,
        position: i + 1,
        is_cover: i === 0,
    }));
    await page.route('**/admin/places/42/photos/*', (route) => {
        const id = Number(
            new URL(route.request().url()).pathname.split('/').at(-1),
        );
        const portrait = id % 2 === 0;
        return route.fulfill({
            contentType: 'image/svg+xml',
            body: `<svg xmlns="http://www.w3.org/2000/svg" width="${portrait ? 300 : 600}" height="${portrait ? 600 : 300}"><rect width="100%" height="100%" fill="#246b50"/><circle cx="150" cy="150" r="110" fill="#c9a44c"/></svg>`,
        });
    });
    await mount(page, state);
    return state;
}

for (const theme of ['light', 'dark'])
    for (const width of [
        320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920,
    ]) {
        test(`persisted photo presentation ${width}px ${theme} preserves geometry and edits`, async ({
            page,
        }) => {
            await page.setViewportSize({ width, height: 900 });
            await page.addInitScript(
                (t) => localStorage.setItem('appearance', t),
                theme,
            );
            const state = await mountGallery(page);
            const gallery = page.getByRole('region', {
                name: 'Existing restaurant photos',
            });
            await page
                .getByLabel('Restaurant name')
                .fill('Unsaved name through photo polish');
            await page.getByLabel('Description').fill('Unsaved description');
            await page.getByLabel('Street address').fill('Unsaved address');
            await page
                .getByLabel('Primary restaurant category (optional)')
                .selectOption('20');
            await page
                .getByRole('checkbox', { name: 'Tausug', exact: true })
                .check();
            const imageGeometry = () =>
                gallery.getByRole('img').evaluateAll((images) =>
                    images.map((image) => {
                        const r = image.getBoundingClientRect();
                        return [
                            r.x + scrollX,
                            r.y + scrollY,
                            r.width,
                            r.height,
                        ];
                    }),
                );
            const original = await imageGeometry();
            const originalUrls = await gallery
                .getByRole('img')
                .evaluateAll((images) =>
                    images.map((image) => image.getAttribute('src')),
                );
            expect(originalUrls).toEqual(
                state.props.restaurant.photos.map((p) => p.url),
            );
            for (let position = 1; position <= 5; position++) {
                const image = gallery.getByRole('img', {
                    name: `Restaurant photo ${position}`,
                    exact: true,
                });
                const remove = gallery.getByRole('button', {
                    name: `Remove photo ${position}`,
                    exact: true,
                });
                const picture = await image.boundingBox();
                const trigger = await remove.boundingBox();
                expect(Math.abs(picture!.width - picture!.height)).toBeLessThan(
                    2,
                );
                await expect(image).toHaveCSS('object-fit', 'cover');
                await expect(remove).toHaveText('');
                await expect(remove).toHaveAttribute('aria-haspopup', 'dialog');
                expect(trigger!.width).toBeGreaterThanOrEqual(44);
                expect(trigger!.height).toBeGreaterThanOrEqual(44);
                expect(trigger!.x).toBeGreaterThanOrEqual(picture!.x);
                expect(trigger!.y).toBeGreaterThanOrEqual(picture!.y);
                expect(
                    picture!.x + picture!.width - trigger!.x - trigger!.width,
                ).toBeLessThanOrEqual(12);
                expect(trigger!.y - picture!.y).toBeLessThanOrEqual(12);
            }
            let requests = 0;
            await page.route(
                '**/admin/restaurants/42/photos/105/cover',
                async (route) => {
                    requests++;
                    expect(route.request().method()).toBe('PATCH');
                    state.props.restaurant.photos =
                        state.props.restaurant.photos.map((photo) => ({
                            ...photo,
                            is_cover: photo.id === 105,
                        }));
                    await route.fulfill({
                        json: state,
                        headers: { 'X-Inertia': 'true' },
                    });
                },
            );
            await gallery
                .getByRole('button', { name: 'Set photo 5 as cover' })
                .click();
            await expect(
                gallery
                    .locator('figure')
                    .last()
                    .getByText('Cover photo', { exact: true }),
            ).toBeVisible();
            expect(requests).toBe(1);
            await expect(
                gallery.getByText('Cover', { exact: true }),
            ).toHaveCount(1);
            await expect(
                gallery.getByText('Cover photo', { exact: true }),
            ).toHaveCount(1);
            await expect(gallery.locator('figure').last()).toHaveClass(
                /border-emerald-500/,
            );
            const current = await imageGeometry();
            for (let i = 0; i < original.length; i++)
                for (let j = 0; j < original[i].length; j++)
                    expect(
                        Math.abs(original[i][j] - current[i][j]),
                    ).toBeLessThan(1);
            expect(
                await gallery
                    .getByRole('img')
                    .evaluateAll((images) =>
                        images.map((image) => image.getAttribute('src')),
                    ),
            ).toEqual(originalUrls);
            const badge = await gallery
                .getByText('Cover', { exact: true })
                .boundingBox();
            const remove = await gallery
                .getByRole('button', { name: 'Remove photo 5', exact: true })
                .boundingBox();
            expect(badge!.x + badge!.width).toBeLessThanOrEqual(remove!.x);
            expect(
                await gallery.locator('figcaption').evaluateAll((captions) => {
                    const heights = captions.map(
                        (caption) => caption.getBoundingClientRect().height,
                    );
                    return Math.max(...heights) - Math.min(...heights);
                }),
            ).toBeLessThan(1);
            expect(
                await gallery
                    .locator('figcaption')
                    .evaluateAll((captions) =>
                        captions.every((caption) =>
                            Array.from(
                                caption.querySelectorAll('button, span'),
                            ).every(
                                (control) =>
                                    control.scrollWidth <= control.clientWidth,
                            ),
                        ),
                    ),
            ).toBe(true);
            expect(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                ),
            ).toBe(true);
            await expect(page.getByLabel('Restaurant name')).toHaveValue(
                'Unsaved name through photo polish',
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
                page.getByRole('button', { name: 'Save changes' }),
            ).toBeEnabled();
            await gallery.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-evidence/gallery-card-${width}-${theme}.png`,
            });
            await page.evaluate(() =>
                scrollTo({ top: 0, behavior: 'instant' }),
            );
            await page.evaluate(
                () =>
                    new Promise<void>((resolve) =>
                        requestAnimationFrame(() =>
                            requestAnimationFrame(() => resolve()),
                        ),
                    ),
            );
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-evidence/gallery-${width}-${theme}.png`,
                fullPage: true,
            });
        });
    }

for (const theme of ['light', 'dark'])
    for (const width of [320, 390, 1280]) {
        test(`deletion modal ${width}px ${theme} traps focus and recovers a failed removal`, async ({
            page,
        }) => {
            const height = width === 320 ? 480 : 900;
            await page.setViewportSize({ width, height });
            await page.addInitScript(
                (t) => localStorage.setItem('appearance', t),
                theme,
            );
            const state = await mountGallery(page);
            await page
                .getByLabel('Restaurant name')
                .fill('Unsaved during deletion');
            await page
                .getByLabel('Primary restaurant category (optional)')
                .selectOption('20');
            await page
                .getByRole('checkbox', { name: 'Tausug', exact: true })
                .check();
            const trigger = page.getByRole('button', {
                name: 'Remove photo 1',
                exact: true,
            });
            await trigger.focus();
            await page.keyboard.press('Space');
            const dialog = page.getByRole('dialog', {
                name: 'Remove restaurant photo?',
            });
            await expect(dialog).toHaveAccessibleDescription(
                /permanently removed.*cannot be undone/,
            );
            const box = await dialog.boundingBox();
            expect(Math.abs(box!.x + box!.width / 2 - width / 2)).toBeLessThan(
                2,
            );
            expect(
                Math.abs(box!.y + box!.height / 2 - height / 2),
            ).toBeLessThan(2);
            expect(box!.y).toBeGreaterThanOrEqual(16);
            expect(box!.y + box!.height).toBeLessThanOrEqual(height - 16);
            expect(
                await dialog.evaluate((element) => {
                    const canvas = document.createElement('canvas');
                    canvas.width = canvas.height = 1;
                    const context = canvas.getContext('2d')!;
                    context.fillStyle = getComputedStyle(
                        element,
                        '::backdrop',
                    ).backgroundColor;
                    context.fillRect(0, 0, 1, 1);
                    return Array.from(context.getImageData(0, 0, 1, 1).data);
                }),
            ).toEqual([0, 0, 0, 153]);
            const cancel = dialog.getByRole('button', {
                name: 'Cancel',
                exact: true,
            });
            const confirm = dialog.getByRole('button', {
                name: 'Remove photo',
                exact: true,
            });
            await expect(cancel).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(confirm).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(cancel).toBeFocused();
            await page.keyboard.press('Shift+Tab');
            await expect(confirm).toBeFocused();
            await page.screenshot({
                path: `/tmp/halalspot-ui2f3-p01-evidence/modal-${width}-${theme}.png`,
            });
            await page.keyboard.press('Escape');
            await expect(dialog).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.click();
            await cancel.click();
            await expect(trigger).toBeFocused();
            let deletions = 0;
            let release!: () => void;
            const waiting = new Promise<void>((resolve) => {
                release = resolve;
            });
            await page.route(
                '**/admin/restaurants/42/photos/101',
                async (route) => {
                    deletions++;
                    expect(route.request().method()).toBe('DELETE');
                    if (deletions === 1) {
                        await waiting;
                        await route.abort('failed');
                    } else {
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
            expect(deletions).toBe(0);
            await trigger.click();
            await confirm.evaluate((button) => {
                (button as HTMLButtonElement).click();
                (button as HTMLButtonElement).click();
            });
            await expect(
                dialog.getByRole('button', { name: 'Removing...' }),
            ).toBeDisabled();
            await expect(cancel).toBeDisabled();
            await expect(
                page.getByRole('button', { name: 'Save changes' }),
            ).toBeDisabled();
            await page.keyboard.press('Escape');
            await expect(dialog).toBeVisible();
            release();
            await expect(dialog.getByRole('alert')).toContainText(
                'Connection interrupted',
            );
            expect(deletions).toBe(1);
            const checkStatus = dialog.getByRole('button', {
                name: 'Check photo status',
                exact: true,
            });
            await expect(checkStatus).toBeEnabled();
            await checkStatus.click();
            await expect(confirm).toBeEnabled();
            expect(deletions).toBe(1);
            await expect(
                page
                    .getByRole('region', { name: 'Existing restaurant photos' })
                    .getByRole('img'),
            ).toHaveCount(5);
            await confirm.click();
            await expect(dialog).toBeHidden();
            expect(deletions).toBe(2);
            await expect(
                page
                    .getByRole('region', { name: 'Existing restaurant photos' })
                    .getByRole('img'),
            ).toHaveCount(4);
            await expect(
                page.getByRole('button', {
                    name: 'Remove photo 1',
                    exact: true,
                }),
            ).toBeFocused();
            await expect(
                page
                    .getByRole('region', { name: 'Existing restaurant photos' })
                    .locator('figure')
                    .first()
                    .getByText('Cover', { exact: true }),
            ).toBeVisible();
            await expect(page.getByLabel('Restaurant name')).toHaveValue(
                'Unsaved during deletion',
            );
            await expect(
                page.getByLabel('Primary restaurant category (optional)'),
            ).toHaveValue('20');
            await expect(
                page.getByRole('checkbox', { name: 'Tausug', exact: true }),
            ).toBeChecked();
        });
    }

import { fixtureTiles } from './support/map-tiles';
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const fixtureEnv = () => ({
    ...process.env,
    APP_ENV: 'testing',
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: resolve('playwright/.cache/database.sqlite'),
    DB_URL: '',
    APP_CONFIG_CACHE: resolve('playwright/.cache/config.php'),
    FILESYSTEM_LOCAL_ROOT: resolve('playwright/.cache/private-storage'),
    SESSION_DRIVER: 'file',
    CACHE_STORE: 'array',
    QUEUE_CONNECTION: 'sync',
});
function fixture(action: string, value?: string) {
    return JSON.parse(
        execFileSync(
            'php',
            [
                'tests/browser/support/map-locator.php',
                action,
                ...(value ? [value] : []),
            ],
            { encoding: 'utf8', env: fixtureEnv() },
        ),
    );
}
async function signIn(page: Page) {
    await page.goto('/login');
    await page
        .getByLabel('Email address')
        .fill('restaurant-admin@example.test');
    await page
        .getByLabel('Password', { exact: true })
        .fill('playwright-test-only-2026');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/two-factor-challenge$/);
    const code = execFileSync(
        'php',
        ['tests/browser/support/restaurant-smoke.php', 'otp'],
        { encoding: 'utf8', env: fixtureEnv() },
    ).trim();
    await page.getByLabel('Authentication code').fill(code);
    await page
        .getByRole('button', { name: 'Verify code', exact: true })
        .click();
    await expect(page).not.toHaveURL(/two-factor-challenge/);
}
async function tiles(page: Page, available = true) {
    await fixtureTiles(page, '**/synthetic-picker-tiles/**', available);
    // The initial HTML remains real; only the following Inertia page props receive local test tiles.
    await page.route(
        /\/admin\/restaurants\/(?:create|\d+\/edit)$/,
        async (route) => {
            if (!route.request().headers()['x-inertia'])
                return route.continue();
            const response = await route.fetch();
            const body = await response.json();
            body.props.map = {
                tileUrl: '/synthetic-picker-tiles/{z}/{x}/{y}.svg',
                attribution: 'Synthetic UI test tiles',
            };
            await route.fulfill({ response, json: body });
        },
    );
}
async function openCreate(page: Page) {
    await page.goto('/admin/restaurants');
    await page
        .getByRole('link', { name: 'Create restaurant', exact: true })
        .click();
}
test('create picker never selects its viewport and saves clicked coordinates in a private draft', async ({
    page,
}, testInfo) => {
    await tiles(page);
    await signIn(page);
    await openCreate(page);
    const lat = page.getByLabel('Latitude', { exact: true });
    const lng = page.getByLabel('Longitude', { exact: true });
    await expect(lat).toHaveValue('');
    await expect(lng).toHaveValue('');
    await expect(page.locator('.leaflet-container')).toHaveCount(1);
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(0);
    const name = `Fictional Map Create ${Date.now()}`;
    await page.getByLabel('Restaurant name').fill(name);
    await page
        .getByRole('combobox', { name: 'Restaurant city or municipality' })
        .fill('Iligan');
    await page
        .getByRole('option', { name: /Iligan City|City of Iligan/ })
        .click();
    const map = page.getByRole('region', {
        name: 'Restaurant location picker',
        exact: true,
    });
    await map.click({ position: { x: 170, y: 130 } });
    await expect(lat).not.toHaveValue('');
    await expect(lng).not.toHaveValue('');
    const latitude = await lat.inputValue();
    const longitude = await lng.inputValue();
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('.leaflet-marker-icon').scrollIntoViewIfNeeded();
    await expect(page.locator('.leaflet-marker-icon')).toBeInViewport();
    await page
        .getByRole('region', { name: 'Restaurant location', exact: true })
        .screenshot({
            path: testInfo.outputPath('admin-create-location-picker.png'),
        });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
        path: testInfo.outputPath('admin-create-desktop-light.png'),
        fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
        document.documentElement.classList.add('dark');
        window.scrollTo(0, 0);
    });
    await map.scrollIntoViewIfNeeded();
    await page.screenshot({
        path: testInfo.outputPath('admin-create-mobile-dark.png'),
    });
    await expect(lat).toHaveValue(latitude);
    await expect(lng).toHaveValue(longitude);
    await expect(page.locator('.leaflet-container')).toHaveCount(1);
    await page
        .getByRole('button', { name: 'Save private draft', exact: true })
        .click();
    await expect(page).toHaveURL(/\/admin\/restaurants$/);
    const saved = fixture('find', name);
    expect(saved.latitude).toBe(latitude);
    expect(saved.longitude).toBe(longitude);
    expect(saved.status).toBe('draft');
});

test('edit picker preserves initialization and photos then persists a dragged marker and invalidates evidence', async ({
    page,
}, testInfo) => {
    const original = fixture('fixture');
    await tiles(page);
    await signIn(page);
    // Existing directory links are Inertia links. A newly inserted fixture sorts first by id.
    await page.goto('/admin/restaurants');
    await page
        .locator(`a[href="/admin/restaurants/${original.id}/edit"]`)
        .first()
        .click();
    expect(
        (
            await page.request.get(
                `/admin/places/${original.id}/photos/${original.photoId}`,
            )
        ).status(),
    ).toBe(200);
    const lat = page.getByLabel('Latitude', { exact: true });
    const lng = page.getByLabel('Longitude', { exact: true });
    await expect(lat).toHaveValue('8.2280000');
    await expect(lng).toHaveValue('124.2450000');
    const marker = page.locator('.leaflet-marker-icon');
    await expect(marker).toHaveCount(1);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
        path: testInfo.outputPath('admin-edit-existing-location.png'),
        fullPage: true,
    });
    await marker.scrollIntoViewIfNeeded();
    const box = (await marker.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
        box.x + box.width / 2 + 55,
        box.y + box.height / 2 + 35,
        { steps: 10 },
    );
    await page.mouse.up();
    await expect(lat).not.toHaveValue('8.2280000');
    await expect(lng).not.toHaveValue('124.2450000');
    const latitude = await lat.inputValue();
    const longitude = await lng.inputValue();
    await page
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
    await expect(page).toHaveURL(/\/admin\/restaurants$/);
    const saved = fixture('state', String(original.id));
    expect(saved).toMatchObject({
        id: original.id,
        slug: original.slug,
        latitude,
        longitude,
        photos: 1,
        decision: 'invalidated',
        public: 'draft',
    });
    await page.goto(`/admin/restaurants/${original.id}/evidence`);
    await page.screenshot({
        path: testInfo.outputPath('private-evidence-history.png'),
        fullPage: true,
    });
    await page.goto(`/admin/restaurants/${original.id}/publication`);
    await page.screenshot({
        path: testInfo.outputPath('publication-readiness.png'),
        fullPage: true,
    });
});

test('tile outage retains manual coordinates unsaved details and keyboard fallback across themes', async ({
    page,
}) => {
    await tiles(page, false);
    await signIn(page);
    await openCreate(page);
    await expect(
        page.getByText('The map could not be loaded.', { exact: false }),
    ).toBeVisible();
    await page.getByLabel('Restaurant name').fill('Unsaved map outage draft');
    const lat = page.getByLabel('Latitude', { exact: true });
    const lng = page.getByLabel('Longitude', { exact: true });
    await lat.fill('0');
    await lng.fill('0');
    await expect(
        page.getByText('Selected restaurant coordinates:', { exact: false }),
    ).toContainText('0, 0');
    await lat.focus();
    await page.keyboard.press('Tab');
    await expect(lng).toBeFocused();
    for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() =>
            document.documentElement.classList.toggle('dark'),
        );
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
        ).toBe(true);
        await expect(page.getByLabel('Restaurant name')).toHaveValue(
            'Unsaved map outage draft',
        );
        await expect(lat).toHaveValue('0');
        await expect(lng).toHaveValue('0');
    }
});

test('tile recovery after a user zoom preserves unsaved details and manual coordinates', async ({
    page,
}) => {
    await tiles(page, false);
    await signIn(page);
    await openCreate(page);
    const failure = page.getByText('The map could not be loaded.', {
        exact: false,
    });
    await expect(failure).toBeVisible();
    await page.getByLabel('Restaurant name').fill('Unsaved recovering draft');
    const lat = page.getByLabel('Latitude', { exact: true });
    const lng = page.getByLabel('Longitude', { exact: true });
    await lat.fill('8.228');
    await lng.fill('124.245');
    await page.unroute('**/synthetic-picker-tiles/**');
    await fixtureTiles(page, '**/synthetic-picker-tiles/**', true);
    const loaded = page.waitForResponse(
        (response) =>
            response.url().includes('/synthetic-picker-tiles/') &&
            response.ok(),
    );
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await loaded;
    await expect(failure).toBeHidden();
    await expect(
        page.getByRole('region', {
            name: 'Restaurant location picker',
            exact: true,
        }),
    ).toHaveAttribute('aria-busy', 'false');
    await expect(
        page.getByText('Loading restaurant map…', { exact: true }),
    ).toBeHidden();
    await expect(page.getByLabel('Restaurant name')).toHaveValue(
        'Unsaved recovering draft',
    );
    await expect(lat).toHaveValue('8.228');
    await expect(lng).toHaveValue('124.245');
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);
});

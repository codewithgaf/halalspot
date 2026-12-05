import { expect, test, type Page } from '@playwright/test';

const syntheticRoute = {
    coordinates: [
        [124.24, 8.22],
        [124.243, 8.225],
        [124.245, 8.228],
    ],
    distanceMeters: 1800,
    durationSeconds: 300,
    originLabel: 'Synthetic starting location',
    attribution: 'Synthetic test route, not live provider data.',
};

// Only the disposable browser receives these fixtures. No application provider
// or geographic proof is activated by this presentation-level test.
async function openSyntheticDirections(page: Page, tilesAvailable = true) {
    await page.route('**/synthetic-tiles/**', async (route) => {
        if (!tilesAvailable) {
            await route.abort('failed');
            return;
        }
        await route.fulfill({
            contentType: 'image/png',
            body: Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
                'base64',
            ),
        });
    });
    await page.route('**/restaurants/e2e-filipino-kitchen', async (route) => {
        if (!route.request().headers()['x-inertia']) return route.continue();
        const response = await route.fetch();
        const body = await response.json();
        body.props.place.map = {
            tileUrl: '/synthetic-tiles/{z}/{x}/{y}.png',
            attribution: 'Synthetic test tiles',
        };
        body.props.place.directionsAvailable = true;
        await route.fulfill({ response, json: body });
    });
    await page.goto('/');
    await page
        .getByRole('link', { name: /View details/ })
        .first()
        .click();
    await expect(page).toHaveURL(/restaurants\/e2e-filipino-kitchen$/);
}

test('closed live integration leaves details usable without requesting device location', async ({
    page,
}) => {
    await page.goto('/restaurants/e2e-filipino-kitchen');
    await expect(
        page.getByText('The map is temporarily unavailable.', { exact: false }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', {
            name: 'Get driving directions',
            exact: true,
        }),
    ).toBeDisabled();
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
});

test('synthetic map renders destination and road metrics after explicit origin choice across responsive themes', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'geolocation', {
            value: {
                getCurrentPosition: (success: PositionCallback) => {
                    performance.mark('directions-location-request');
                    success({
                        coords: { latitude: 8.22, longitude: 124.24 },
                    } as GeolocationPosition);
                },
            },
        });
    });
    const origins: unknown[] = [];
    await page.route(/\/restaurants\/\d+\/directions$/, async (route) => {
        origins.push(route.request().postDataJSON());
        await route.fulfill({ json: { route: syntheticRoute } });
    });
    await openSyntheticDirections(page);
    await expect(
        page.getByRole('region', { name: /Restaurant location map/ }),
    ).toBeVisible();
    await expect(page.locator('.leaflet-marker-icon')).toHaveAttribute(
        'title',
        await page.getByRole('heading', { level: 1 }).innerText(),
    );
    expect(
        await page.evaluate(
            () =>
                performance.getEntriesByName('directions-location-request')
                    .length,
        ),
    ).toBe(0);
    await page
        .getByRole('button', {
            name: 'Use my location for directions',
            exact: true,
        })
        .click();
    await expect(
        page.getByText('Shared starting location selected.', { exact: false }),
    ).toBeVisible();
    await page
        .getByRole('button', { name: 'Get driving directions', exact: true })
        .click();
    await expect(
        page.getByText('Driving distance:', { exact: false }),
    ).toContainText('1.8 km');
    await expect(
        page.getByText('Estimated driving time:', { exact: false }),
    ).toContainText('5 min');
    expect(origins).toEqual([
        { origin_latitude: 8.22, origin_longitude: 124.24 },
    ]);
    for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate(() =>
            document.documentElement.classList.add('dark'),
        );
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= window.innerWidth,
            ),
        ).toBe(true);
        await expect(
            page.getByRole('button', { name: 'Zoom in', exact: true }),
        ).toBeVisible();
    }
});

test('denied location and malformed or failed routing retain manual fallback and reject stale results', async ({
    page,
}) => {
    await page.addInitScript(() =>
        Object.defineProperty(navigator, 'geolocation', {
            value: {
                getCurrentPosition: (
                    _success: PositionCallback,
                    failure: PositionErrorCallback,
                ) => failure({ code: 1 } as GeolocationPositionError),
            },
        }),
    );
    let releaseOld: () => void = () => {};
    const pending = new Promise<void>((resolve) => {
        releaseOld = resolve;
    });
    let oldStarted: () => void = () => {};
    const started = new Promise<void>((resolve) => {
        oldStarted = resolve;
    });
    await page.route(/\/restaurants\/\d+\/directions$/, async (route) => {
        const origin = route.request().postDataJSON().origin_query;
        if (origin === 'Old origin') {
            oldStarted();
            await pending;
            await route
                .fulfill({
                    json: {
                        route: { ...syntheticRoute, distanceMeters: 9999 },
                    },
                })
                .catch(() => {});
        } else if (origin === 'Broken origin') {
            await route.fulfill({
                json: { route: { ...syntheticRoute, coordinates: [[1, 99]] } },
            });
        } else if (origin === 'Unavailable origin') {
            await route.fulfill({
                status: 503,
                json: { message: 'Directions service is unavailable.' },
            });
        } else {
            await route.fulfill({ json: { route: syntheticRoute } });
        }
    });
    await openSyntheticDirections(page);
    await page
        .getByRole('button', {
            name: 'Use my location for directions',
            exact: true,
        })
        .click();
    await expect(page.getByRole('alert')).toContainText(
        'permission was denied',
    );
    const origin = page.getByLabel('Starting location', { exact: true });
    const submit = page.getByRole('button', {
        name: 'Get driving directions',
        exact: true,
    });
    await origin.fill('Broken origin');
    await submit.click();
    await expect(page.getByRole('alert')).toContainText(
        'could not be verified',
    );
    await origin.fill('Unavailable origin');
    await submit.click();
    await expect(page.getByRole('alert')).toContainText(
        'service is unavailable',
    );
    await origin.fill('Old origin');
    await submit.click();
    await started;
    await origin.fill('Current origin');
    await submit.click();
    await expect(
        page.getByText('Driving distance:', { exact: false }),
    ).toContainText('1.8 km');
    releaseOld();
    await expect(
        page.getByText('Driving distance:', { exact: false }),
    ).toContainText('1.8 km');
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
});

test('synthetic tile failure keeps the destination and restaurant information available', async ({
    page,
}) => {
    await openSyntheticDirections(page, false);
    await expect(
        page.getByText('The map could not be loaded.', { exact: false }),
    ).toBeVisible();
    await expect(
        page.getByRole('region', { name: /Restaurant location map/ }),
    ).toHaveAttribute('aria-busy', 'false');
    await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', {
            name: 'Get driving directions',
            exact: true,
        }),
    ).toBeEnabled();
});

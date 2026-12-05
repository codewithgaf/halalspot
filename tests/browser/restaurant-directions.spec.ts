import { fixtureTiles } from './support/map-tiles';
import { expect, test, type Page } from '@playwright/test';

async function openSyntheticMap(page: Page, tilesAvailable = true) {
    await fixtureTiles(page, '**/synthetic-tiles/**', tilesAvailable);
    await page.route('**/restaurants/e2e-filipino-kitchen', async (route) => {
        if (!route.request().headers()['x-inertia']) return route.continue();
        const response = await route.fetch();
        const body = await response.json();
        body.props.place.map = {
            tileUrl: '/synthetic-tiles/{z}/{x}/{y}.svg',
            attribution: 'Synthetic test tiles',
        };
        await route.fulfill({ response, json: body });
    });
    await page.goto('/');
    await page
        .getByRole('link', { name: /View details/ })
        .first()
        .click();
    await expect(page).toHaveURL(/restaurants\/e2e-filipino-kitchen$/);
}

test('eligible destination opens Google Maps with no origin while embedded routing and geolocation stay unused', async ({
    page,
    context,
}) => {
    await page.addInitScript(() =>
        Object.defineProperty(navigator, 'geolocation', {
            value: {
                getCurrentPosition: () =>
                    performance.mark('unexpected-geolocation'),
            },
        }),
    );
    let embeddedCalls = 0;
    page.on('request', (request) => {
        if (request.url().endsWith('/directions')) embeddedCalls++;
    });
    await context.route('https://www.google.com/maps/dir/**', (route) =>
        route.fulfill({
            contentType: 'text/html',
            body: '<title>Synthetic external navigation destination</title>',
        }),
    );
    await page.goto(
        '/restaurants/e2e-filipino-kitchen?redirect=https://evil.example',
    );
    const link = page.getByRole('link', {
        name: /Get directions in Google Maps/,
    });
    const href = new URL((await link.getAttribute('href'))!);
    expect(href.origin).toBe('https://www.google.com');
    expect(href.pathname).toBe('/maps/dir/');
    expect(href.searchParams.get('api')).toBe('1');
    expect(href.searchParams.get('travelmode')).toBe('driving');
    expect(href.searchParams.has('origin')).toBe(false);
    const popup = page.waitForEvent('popup');
    await link.click();
    const destination = await popup;
    await destination.waitForLoadState();
    expect(destination.url()).toBe(href.toString());
    expect(await destination.evaluate(() => window.opener === null)).toBe(true);
    await destination.close();
    expect(
        await page.evaluate(
            () => performance.getEntriesByName('unexpected-geolocation').length,
        ),
    ).toBe(0);
    expect(embeddedCalls).toBe(0);
    await expect(
        page.getByLabel('Starting location', { exact: true }),
    ).toHaveCount(0);
    await expect(
        page.getByText('Estimated driving time:', { exact: false }),
    ).toHaveCount(0);
});

test('synthetic public map shows actual destination popup and directions across responsive themes', async ({
    page,
}, testInfo) => {
    await openSyntheticMap(page);
    const marker = page.locator('.leaflet-marker-icon');
    const name = await page.getByRole('heading', { level: 1 }).innerText();
    await expect(marker).toHaveAttribute('title', name);
    await marker.click();
    await expect(page.locator('.leaflet-popup-content')).toHaveText(name);
    for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.evaluate(() =>
            document.documentElement.classList.toggle('dark'),
        );
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth,
            ),
        ).toBe(true);
        await expect(
            page.getByRole('button', { name: 'Zoom in', exact: true }),
        ).toBeVisible();
        await expect(
            page.getByRole('link', { name: /Get directions in Google Maps/ }),
        ).toBeVisible();
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.evaluate(() =>
        document.documentElement.classList.remove('dark'),
    );
    await page.screenshot({
        path: testInfo.outputPath('public-profile-desktop-light.png'),
        fullPage: true,
    });
    await page
        .getByRole('region', { name: 'Restaurant location', exact: true })
        .screenshot({
            path: testInfo.outputPath('public-map-and-directions.png'),
        });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.documentElement.classList.add('dark'));
    await page
        .getByRole('region', { name: 'Restaurant location', exact: true })
        .scrollIntoViewIfNeeded();
    await page.screenshot({
        path: testInfo.outputPath('public-profile-mobile-dark.png'),
    });
});

test('synthetic tile failure retains external directions address trust saving and reporting', async ({
    page,
}) => {
    await openSyntheticMap(page, false);
    await expect(
        page.getByText('The map could not be loaded.', { exact: false }),
    ).toBeVisible();
    await expect(
        page.getByRole('region', { name: /Restaurant location map/ }),
    ).toHaveAttribute('aria-busy', 'false');
    await expect(
        page.getByRole('link', { name: /Get directions in Google Maps/ }),
    ).toHaveAttribute(
        'href',
        /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/,
    );
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', { name: /^Save Demo Filipino Kitchen$/ }),
    ).toBeVisible();
    await expect(page.getByLabel('Describe the concern')).toBeVisible();
});

test('private destinations expose neither a location map nor an external directions link', async ({
    page,
}) => {
    const response = await page.goto('/restaurants/e2e-draft-restaurant');
    expect(response?.status()).toBe(404);
    await expect(
        page.getByRole('link', { name: /Get directions in Google Maps/ }),
    ).toHaveCount(0);
    await expect(page.locator('.leaflet-container')).toHaveCount(0);
});

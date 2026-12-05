import { expect, test } from '@playwright/test';

test('search input is accessible and visible', async ({ page }) => {
    await page.goto('/');

    await expect(
        page.getByRole('searchbox', {
            name: 'Search restaurants or cities',
        }),
    ).toBeVisible();
});

test('search button requires a non-empty query', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.getByRole('searchbox', {
        name: 'Search restaurants or cities',
    });
    const searchButton = page.getByRole('button', {
        name: 'Search',
        exact: true,
    });

    await expect(searchButton).toBeDisabled();

    await searchInput.fill('   ');
    await expect(searchButton).toBeDisabled();

    await searchInput.fill('Chicken biryani');
    await expect(searchButton).toBeEnabled();

    await searchInput.clear();
    await expect(searchButton).toBeDisabled();
});

test('submitting a query keeps the user on the homepage', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.getByRole('searchbox', {
        name: 'Search restaurants or cities',
    });

    await searchInput.fill('Chicken biryani');
    await searchInput.press('Enter');

    await expect(page).toHaveURL(/\?.*q=Chicken/);

    await expect(searchInput).toHaveValue('Chicken biryani');
});

for (const width of [320, 390, 768, 1280]) {
    test(`search controls fit at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/');

        const search = page.getByRole('search');
        const location = page.getByRole('button', {
            name: 'Set location',
            exact: true,
        });

        await expect(search).toBeVisible();
        await expect(location).toBeVisible();

        const searchBounds = await search.boundingBox();
        const locationBounds = await location.boundingBox();

        expect(searchBounds).not.toBeNull();
        expect(locationBounds).not.toBeNull();

        expect(searchBounds!.width).toBeGreaterThan(150);

        // Both controls must remain inside the viewport.
        for (const bounds of [searchBounds!, locationBounds!]) {
            expect(bounds.x).toBeGreaterThanOrEqual(0);
            expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
        }

        // Location is compact and belongs to the header.
        expect(locationBounds!.height).toBeLessThanOrEqual(44);
        expect(locationBounds!.y).toBeLessThan(searchBounds!.y);

        await location.click();

        const panel = page.getByRole('region', {
            name: 'Location options',
        });

        await expect(panel).toBeVisible();

        const panelBounds = await panel.boundingBox();
        expect(panelBounds).not.toBeNull();
        expect(panelBounds!.x).toBeGreaterThanOrEqual(0);
        expect(panelBounds!.x + panelBounds!.width).toBeLessThanOrEqual(width);

        expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);

        await page.keyboard.press('Escape');

        await expect(panel).toBeHidden();
        await expect(location).toBeFocused();

        await location.click();

        // Click near the bottom-right of the viewport,
        // outside the location popup.
        await page.mouse.click(width - 10, 850);

        await expect(panel).toBeHidden();
    });
}

test('recognized city selection persists and unapplied changes are discarded', async ({
    page,
}) => {
    await page.goto('/');
    const trigger = page.getByRole('button', {
        name: 'Set location',
        exact: true,
    });
    await trigger.click();
    const city = page.getByRole('combobox', {
        name: 'City or area',
        exact: true,
    });
    await city.fill('Manila');
    await page
        .getByRole('option', { name: /Manila City|City of Manila/ })
        .click();
    await page
        .getByRole('button', { name: 'Apply location', exact: true })
        .click();
    await expect(
        page.getByRole('region', { name: 'Location options' }),
    ).toBeHidden();
    await expect(trigger).toHaveAttribute('title', 'Manila City');
    await trigger.click();
    await expect(city).toHaveValue('Manila City');
    await city.fill('Cebu');
    await page.keyboard.press('Escape');
    await trigger.click();
    await expect(city).toHaveValue('Manila City');
    await page.keyboard.press('Escape');
    await page.goto('/about');
    await expect(
        page.getByRole('button', { name: 'Set location', exact: true }),
    ).toHaveAttribute('title', 'Manila City');
});

test('permissioned position has a manual fallback while city lookup is unavailable', async ({
    page,
    context,
}) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.5995, longitude: 120.9842 });
    await page.goto('/');
    await page
        .getByRole('button', { name: 'Set location', exact: true })
        .click();
    await page
        .getByRole('button', { name: 'Use my current location', exact: true })
        .click();
    await expect(page.getByRole('alert')).toContainText(
        'City lookup from your position is unavailable',
    );
    await expect(
        page.getByRole('combobox', { name: 'City or area', exact: true }),
    ).toBeEditable();
    await expect(
        page.getByRole('slider', { name: 'Search radius' }),
    ).toHaveCount(0);
});

test('location permission denial permits a validated manual city selection', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'geolocation', {
            value: {
                getCurrentPosition: (
                    _success: unknown,
                    failure: (error: { code: number }) => void,
                ) => failure({ code: 1 }),
            },
        });
    });
    await page.goto('/');
    await page
        .getByRole('button', { name: 'Set location', exact: true })
        .click();
    await page
        .getByRole('button', { name: 'Use my current location', exact: true })
        .click();
    await expect(page.getByRole('alert')).toContainText(
        'Location access was denied',
    );
    await page
        .getByRole('combobox', { name: 'City or area', exact: true })
        .fill('Cebu');
    await page.getByRole('option', { name: /Cebu City|City of Cebu/ }).click();
    await expect(
        page.getByRole('button', { name: 'Apply location', exact: true }),
    ).toBeEnabled();
});

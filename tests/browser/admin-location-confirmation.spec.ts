import { fixtureTiles } from './support/map-tiles';
import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

function fixture(action: string, id?: number) {
    const result = execFileSync(
        'php',
        [
            'tests/browser/support/location-confirmation.php',
            action,
            ...(id ? [String(id)] : []),
        ],
        {
            encoding: 'utf8',
            env: {
                ...process.env,
                APP_ENV: 'testing',
                DB_CONNECTION: 'sqlite',
                DB_DATABASE: resolve('playwright/.cache/database.sqlite'),
                DB_URL: '',
                APP_CONFIG_CACHE: resolve('playwright/.cache/config.php'),
                FILESYSTEM_LOCAL_ROOT: resolve(
                    'playwright/.cache/private-storage',
                ),
                SESSION_DRIVER: 'file',
                CACHE_STORE: 'array',
                QUEUE_CONNECTION: 'sync',
            },
        },
    );
    return action === 'otp' ? result.trim() : JSON.parse(result);
}

test('GEO-CR-001 confirms saved nationwide location without changing accepted documentation', async ({
    page,
}, testInfo) => {
    const data = fixture('create');
    try {
        await fixtureTiles(page, '**/synthetic-location-tiles/**');
        await page.route(
            new RegExp(`/admin/restaurants/${data.id}/edit`),
            async (route) => {
                if (!route.request().headers()['x-inertia'])
                    return route.continue();
                const response = await route.fetch();
                const body = await response.json();
                body.props.map = {
                    tileUrl: '/synthetic-location-tiles/{z}/{x}/{y}.svg',
                    attribution: 'Synthetic UI test tiles',
                };
                await route.fulfill({ response, json: body });
            },
        );
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto('/login');
        await page
            .getByLabel('Email address')
            .fill('location-admin@example.test');
        await page
            .getByLabel('Password', { exact: true })
            .fill('playwright-test-only-2026');
        await page.getByRole('button', { name: 'Log in', exact: true }).click();
        await expect(page).toHaveURL(/two-factor-challenge$/);
        await page.getByLabel('Authentication code').fill(fixture('otp'));
        await page
            .getByRole('button', { name: 'Verify code', exact: true })
            .click();
        await expect(page).not.toHaveURL(/two-factor-challenge/);
        await page.goto(`/admin/restaurants/${data.id}/publication`);
        await expect(
            page.getByRole('button', { name: /^publish$/i }),
        ).toBeDisabled();
        await expect(
            page.getByText(
                'Current halal documentation: certificate provided',
                { exact: true },
            ),
        ).toBeVisible();
        await page
            .getByRole('link', { name: 'Restaurant Details', exact: true })
            .click();
        const panel = page.getByRole('region', {
            name: 'Location confirmation',
            exact: true,
        });
        await expect(page.locator('.leaflet-marker-icon')).toHaveCount(1);
        await expect(
            page.getByRole('heading', { name: 'Existing restaurant photos' }),
        ).toBeVisible();
        await page
            .getByRole('textbox', { name: 'Restaurant name', exact: true })
            .fill('Unsaved fictional name');
        await expect(
            panel.getByRole('button', { name: 'Confirm saved location' }),
        ).toBeDisabled();
        await page
            .getByRole('textbox', { name: 'Restaurant name', exact: true })
            .fill('Fictional Cebu Location Kitchen');
        await expect(
            panel.getByRole('button', { name: 'Confirm saved location' }),
        ).toBeEnabled();
        await panel
            .getByLabel('Confirmation method', { exact: true })
            .selectOption('business_listing');
        await panel
            .getByLabel('Location source or reference', { exact: true })
            .fill(
                'Synthetic reliable business listing checked against fictional saved establishment, Cebu locality and marker. Browser fixture only.',
            );
        await panel
            .getByLabel('Location reassessment date', { exact: true })
            .fill(data.reassessBy);
        await panel
            .getByLabel(/I checked reliable supporting information/)
            .check();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
            path: testInfo.outputPath('geo-cr-001-details-desktop-light.png'),
            fullPage: true,
            animations: 'disabled',
        });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.evaluate(() => {
            localStorage.setItem('appearance', 'dark');
            document.documentElement.classList.add('dark');
        });
        await panel.scrollIntoViewIfNeeded();
        await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
        await panel
            .getByRole('button', { name: 'Confirm saved location' })
            .scrollIntoViewIfNeeded();
        await page.screenshot({
            path: testInfo.outputPath(
                'geo-cr-001-confirmation-mobile-dark.png',
            ),
            animations: 'disabled',
        });
        let release!: () => void;
        const held = new Promise<void>((resolve) => {
            release = resolve;
        });
        await page.route(
            `**/admin/restaurants/${data.id}/location-confirmation`,
            async (route) => {
                await held;
                await route.continue();
            },
        );
        await panel
            .getByRole('button', { name: 'Confirm saved location' })
            .click();
        await expect(
            page.getByRole('textbox', { name: 'Restaurant name', exact: true }),
        ).toBeDisabled();
        await expect(
            page.getByRole('link', { name: 'Publication', exact: true }),
        ).toHaveAttribute('aria-disabled', 'true');
        release();
        await expect(
            panel.getByText(/Location confirmed by administrator/),
        ).toBeVisible();
        expect(fixture('state', data.id)).toMatchObject({
            proofs: 1,
            decision: 'document_accepted',
            publication_status: 'draft',
        });
        await panel
            .getByText('Location confirmation history', { exact: true })
            .click();
        await expect(
            panel.getByText(/Administrator confirmation · reviewer/),
        ).toBeVisible();
        await page
            .getByRole('link', { name: 'Publication', exact: true })
            .click();
        await expect(page).toHaveURL(/\/publication$/);
        await expect(
            page.getByText(/Location confirmed by administrator/),
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: /^publish$/i }),
        ).toBeEnabled();
        await expect(
            page.getByText(
                'Saved restaurant location confirmed. Halal documentation is unchanged.',
                { exact: true },
            ),
        ).toBeHidden({ timeout: 8000 });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({
            path: testInfo.outputPath('geo-cr-001-readiness-mobile-dark.png'),
            fullPage: true,
            animations: 'disabled',
        });
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.evaluate(() => {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('appearance', 'light');
        });
        await page.screenshot({
            path: testInfo.outputPath('geo-cr-001-readiness-desktop-light.png'),
            fullPage: true,
            animations: 'disabled',
        });
        await page.getByRole('button', { name: /^publish$/i }).click();
        await page
            .getByLabel('Reason', { exact: true })
            .fill(
                'Publish this isolated fictional location-confirmation fixture after current document and location checks.',
            );
        await page
            .getByRole('button', { name: 'Confirm action', exact: true })
            .click();
        await expect(
            page.getByText('Publication status: published'),
        ).toBeVisible();
        await page
            .getByRole('link', { name: 'View public restaurant' })
            .click();
        await expect(
            page.getByRole('heading', {
                name: 'Fictional Cebu Location Kitchen',
                exact: true,
            }),
        ).toBeVisible();
        expect(fixture('state', data.id)).toMatchObject({
            proofs: 1,
            decision: 'document_accepted',
            publication_status: 'published',
        });
    } finally {
        fixture('cleanup', data.id);
    }
});

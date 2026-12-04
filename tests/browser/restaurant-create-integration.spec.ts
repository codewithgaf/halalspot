import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

test.use({ permissions: ['local-network-access'] });

function fixture(
    action: 'otp' | 'deactivate' | 'restore' | 'draft' | 'taxonomy',
    taxonomy?: { category_active: boolean; cuisine_active: boolean },
) {
    return execFileSync(
        'php',
        [
            'tests/browser/support/restaurant-smoke.php',
            action,
            ...(taxonomy ? [JSON.stringify(taxonomy)] : []),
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
                SESSION_DRIVER: 'file',
                CACHE_STORE: 'array',
                QUEUE_CONNECTION: 'sync',
            },
        },
    ).trim();
}

test('real administrator completes MFA recovers unavailable classifications and creates a private draft', async ({
    page,
    browser,
}) => {
    // No mocked routes or shared authenticated storage state: use real Fortify.
    await page.goto('/login');
    await page
        .getByRole('textbox', { name: 'Email address' })
        .fill('restaurant-admin@example.test');
    await page
        .getByLabel('Password', { exact: true })
        .fill('playwright-test-only-2026');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/\/two-factor-challenge$/);
    const beforeMfa = await page.request.get('/admin/restaurants/create', {
        maxRedirects: 0,
    });
    expect(beforeMfa.status()).toBe(302);
    await page.getByLabel('Authentication code').fill(fixture('otp'));
    await page
        .getByRole('button', { name: 'Verify code', exact: true })
        .click();
    await expect(page).toHaveURL(/\/admin\/restaurants\/create$/);

    const taxonomy = JSON.parse(fixture('taxonomy'));
    try {
        await page.goto('/admin/restaurants/create');
        await page
            .getByLabel('Restaurant name')
            .fill('REV Real Classification Smoke');
        const category = page.getByLabel(
            'Primary restaurant category (optional)',
        );
        await category.selectOption({ label: 'Casual dining' });
        await page
            .getByRole('checkbox', { name: 'Filipino', exact: true })
            .check();
        await page
            .getByRole('checkbox', { name: 'Maranao', exact: true })
            .check();
        await page
            .getByRole('combobox', { name: 'Restaurant city or municipality' })
            .fill('Iligan');
        await page.getByRole('option', { name: /Iligan City/ }).click();

        // Change only isolated fixture taxonomies between the real GET and POST.
        fixture('deactivate');
        const rejected = page.waitForResponse(
            (response) =>
                response.request().method() === 'POST' &&
                new URL(response.url()).pathname === '/admin/restaurants',
        );
        await page.getByRole('button', { name: 'Save private draft' }).click();
        expect((await rejected).status()).toBe(302);
        const search = page.getByRole('searchbox', { name: 'Search cuisines' });
        await expect(search).toHaveAttribute('aria-invalid', 'true');
        await expect(category).toHaveAttribute('aria-invalid', 'true');
        await expect(category.locator('option:checked')).toHaveText(
            /Unavailable category/,
        );
        await page
            .getByRole('button', { name: /Remove unavailable cuisine/i })
            .click();
        await category.selectOption({ label: 'Fast food' });
        await page.getByRole('button', { name: 'Save private draft' }).click();
        await expect(page).toHaveURL(/\/admin\/restaurants$/);
        await expect(
            page.getByText('Restaurant draft created successfully.', {
                exact: true,
            }),
        ).toBeVisible();

        expect(JSON.parse(fixture('draft'))).toEqual({
            name: 'REV Real Classification Smoke',
            place_type: 'restaurant',
            publication_status: 'draft',
            published_at: null,
            category: 'fast-food',
            cuisines: ['maranao'],
            photos: 0,
        });
        const guest = await browser.newContext();
        try {
            expect(
                (
                    await guest.request.get(
                        'http://127.0.0.1:8000/restaurants/rev-real-classification-smoke',
                    )
                ).status(),
            ).toBe(404);
        } finally {
            await guest.close();
        }
    } finally {
        fixture('restore', taxonomy);
    }
    expect(JSON.parse(fixture('taxonomy'))).toEqual(taxonomy);
});

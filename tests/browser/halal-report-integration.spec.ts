import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

function otp() {
    return execFileSync(
        'php',
        ['tests/browser/support/restaurant-smoke.php', 'otp'],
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
test('guest report stays private and a real MFA administrator investigates without changing certification', async ({
    page,
    browser,
}) => {
    const concern = `Fictional browser report ${Date.now()}: the listed certificate source needs investigation.`;
    await page.goto('/restaurants/e2e-filipino-kitchen');
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
    await page.getByLabel('Describe the concern').fill(concern);
    await page
        .getByRole('button', { name: 'Submit private report', exact: true })
        .click();
    await expect(
        page
            .getByRole('status')
            .filter({ hasText: 'Your report was received' }),
    ).toContainText('Your report was received for private staff review');
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
    const admin = await browser.newContext();
    try {
        const staff = await admin.newPage();
        await staff.goto('/login');
        await staff
            .getByLabel('Email address')
            .fill('restaurant-admin@example.test');
        await staff
            .getByLabel('Password', { exact: true })
            .fill('playwright-test-only-2026');
        await staff
            .getByRole('button', { name: 'Log in', exact: true })
            .click();
        await expect(staff).toHaveURL(/two-factor-challenge$/);
        await staff.getByLabel('Authentication code').fill(otp());
        await staff
            .getByRole('button', { name: 'Verify code', exact: true })
            .click();
        await expect(staff).not.toHaveURL(/two-factor-challenge/);
        await staff.goto('/admin/halal-reports');
        const report = staff.getByRole('article').filter({ hasText: concern });
        await expect(report).toBeVisible();
        await report.getByRole('button', { name: /Review report #/ }).click();
        await staff
            .getByRole('dialog')
            .getByLabel('Report outcome')
            .selectOption('resolved');
        await staff
            .getByRole('dialog')
            .getByLabel('Investigation reason')
            .fill(
                'Fictional authoritative source checks completed; the report is resolved without evidence changes.',
            );
        await staff
            .getByRole('button', {
                name: 'Confirm report decision',
                exact: true,
            })
            .click();
        await expect(
            staff.getByRole('combobox', { name: 'Report status', exact: true }),
        ).toHaveValue('resolved');
        await expect(
            staff.getByRole('article').filter({ hasText: concern }),
        ).toContainText('Fictional authoritative source checks completed');
    } finally {
        await admin.close();
    }
    await page.reload();
    await expect(page.getByText(concern)).toHaveCount(0);
    await expect(
        page.getByText('Verified Certification', { exact: true }),
    ).toBeVisible();
    expect(
        (
            await page.request.get('/admin/halal-reports', { maxRedirects: 0 })
        ).status(),
    ).toBe(302);
});

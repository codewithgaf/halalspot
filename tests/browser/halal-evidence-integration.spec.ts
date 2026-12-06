import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

test.use({ permissions: ['local-network-access'] });
function fixture(action: string, value?: string) {
    return execFileSync(
        'php',
        [
            'tests/browser/support/halal-evidence.php',
            action,
            ...(value ? [value] : []),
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
    ).trim();
}

test('real MFA staff privately submits, reviews and invalidates branch evidence across mobile and desktop', async ({
    page,
    browser,
}) => {
    const data = JSON.parse(fixture('setup')) as {
        id: number;
        email: string;
        issuer: string;
        today: string;
        until: string;
    };
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await page.getByLabel('Email address').fill(data.email);
    await page
        .getByLabel('Password', { exact: true })
        .fill('playwright-evidence-only-2026');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page).toHaveURL(/two-factor-challenge$/);
    await page
        .getByLabel('Authentication code')
        .fill(fixture('otp', data.email));
    await page
        .getByRole('button', { name: 'Verify code', exact: true })
        .click();
    await expect(page).not.toHaveURL(/two-factor-challenge/);
    await page.goto(`/admin/restaurants/${data.id}/evidence`);
    await expect(
        page.getByText('Effective halal status: Unknown', { exact: false }),
    ).toBeVisible();
    await page
        .getByLabel('Source and provenance')
        .fill('Synthetic official issuer source; automated test only.');
    await page
        .getByLabel('Establishment, branch and evidence scope')
        .fill(
            'Synthetic certificate covering this whole restaurant and exact branch.',
        );
    await page.getByLabel('Issuing organization key').fill(data.issuer);
    await page
        .getByLabel('Certificate reference', { exact: true })
        .fill('FIXTURE-ONLY');
    await page.getByLabel('Certificate issuance date').fill(data.today);
    await page
        .getByLabel('Valid from (Manila date)', { exact: true })
        .fill(data.today);
    await page
        .getByLabel('Valid until, inclusive (Manila date)')
        .fill(data.until);
    await page.getByLabel('Redacted evidence document').setInputFiles({
        name: 'private-evidence.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
            'base64',
        ),
    });
    await page
        .getByRole('button', { name: 'Submit for review', exact: true })
        .click();
    await expect(page.getByText('Review status: Pending review')).toBeVisible();
    const workspaces = page.getByRole('navigation', {
        name: 'Restaurant workspaces',
        exact: true,
    });
    await expect(workspaces.locator('[aria-current="page"]')).toHaveText(
        'Halal Evidence',
    );
    await workspaces
        .getByRole('link', { name: 'Publication', exact: true })
        .click();
    await expect(page).toHaveURL(`/admin/restaurants/${data.id}/publication`);
    await expect(
        page.getByRole('button', { name: 'publish', exact: true }),
    ).toBeDisabled();
    await page
        .getByRole('link', { name: 'Review halal evidence', exact: true })
        .click();
    await expect(page).toHaveURL(`/admin/restaurants/${data.id}/evidence`);

    const downloadUrl = await page
        .getByRole('link', { name: /Download private evidence/ })
        .getAttribute('href');
    expect(downloadUrl).toBeTruthy();
    const download = await page.request.get(downloadUrl!);
    expect(download.status()).toBe(200);
    expect(download.headers()['content-disposition']).toContain('attachment;');
    expect(download.headers()['cache-control']).toContain('no-store');
    const guest = await browser.newContext();
    try {
        expect(
            (
                await guest.request.get(downloadUrl!, { maxRedirects: 0 })
            ).status(),
        ).toBe(302);
    } finally {
        await guest.close();
    }
    await page.getByRole('button', { name: /Review evidence #/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog
        .getByLabel('Decision', { exact: true })
        .selectOption('approved');
    await dialog
        .getByLabel('Private reason')
        .fill(
            'Synthetic branch, authenticity and current validity verified for automated testing only.',
        );
    await dialog
        .getByLabel('Verification source reference', { exact: false })
        .fill('Fictional issuer fixture register check.');
    for (const checkbox of await dialog.getByRole('checkbox').all())
        await checkbox.check();
    await dialog.getByRole('button', { name: 'Confirm decision' }).click();
    await expect(
        page.getByText('Effective halal status: Verified Certification', {
            exact: true,
        }),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 900 });
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
        ),
    ).toBe(true);
    await workspaces
        .getByRole('link', { name: 'Publication', exact: true })
        .click();
    await expect(
        page.getByRole('button', { name: 'publish', exact: true }),
    ).toBeDisabled();
    await page
        .getByRole('link', { name: 'Review restaurant details', exact: true })
        .click();
    await expect(page).toHaveURL(`/admin/restaurants/${data.id}/edit`);
    await workspaces
        .getByRole('link', { name: 'Publication', exact: true })
        .click();
    fixture('geography', String(data.id));
    await page.reload();
    await page.getByRole('button', { name: 'publish', exact: true }).click();
    await page
        .getByRole('dialog')
        .getByLabel('Reason', { exact: true })
        .fill('Publish the fully reviewed synthetic test restaurant.');
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Confirm action' })
        .click();
    await expect(
        page.getByText('Publication status: published', { exact: true }),
    ).toBeVisible();
    await expect(
        workspaces.getByRole('link', {
            name: 'Restaurant Details',
            exact: true,
        }),
    ).toHaveCount(0);

    await page.getByRole('button', { name: 'unpublish', exact: true }).click();
    await page
        .getByRole('dialog')
        .getByLabel('Reason', { exact: true })
        .fill('Unpublish before editing this synthetic branch.');
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Confirm action' })
        .click();
    await expect(
        page.getByText('Publication status: draft', { exact: true }),
    ).toBeVisible();
    await workspaces
        .getByRole('link', { name: 'Restaurant Details', exact: true })
        .click();
    await expect(workspaces.locator('[aria-current="page"]')).toHaveText(
        'Restaurant Details',
    );
    await page
        .getByRole('textbox', { name: 'Restaurant name', exact: true })
        .fill('Changed fictional branch identity');
    await page
        .getByRole('button', { name: 'Save changes', exact: true })
        .click();
    await expect(page).toHaveURL(/\/admin\/restaurants$/);
    await page.goto(`/admin/restaurants/${data.id}/evidence`);
    await expect(
        page.getByText('Effective halal status: Unknown', { exact: false }),
    ).toBeVisible();
    await expect(page.getByText('Review status: invalidated')).toBeVisible();
    expect(JSON.parse(fixture('state', String(data.id)))).toEqual({
        count: 1,
        files_exist: true,
    });
});

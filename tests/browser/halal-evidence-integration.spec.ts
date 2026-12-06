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
    await page
        .getByLabel('Issuing organization', { exact: true })
        .selectOption(data.issuer);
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

test('HAL-CR-002 administrative documentation review publishes only with geography and shows transparent public claims', async ({
    page,
}, testInfo) => {
    const data = JSON.parse(fixture('setup-documents')) as {
        id: number;
        email: string;
        issuer: string;
        slug: string;
        name: string;
        today: string;
        until: string;
    };
    try {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.addInitScript(() =>
            localStorage.setItem('appearance', 'dark'),
        );
        await page.goto('/login');
        await page.getByLabel('Email address').fill(data.email);
        await page
            .getByLabel('Password', { exact: true })
            .fill('playwright-evidence-only-2026');
        await page.getByRole('button', { name: 'Log in', exact: true }).click();
        await page
            .getByLabel('Authentication code')
            .fill(fixture('otp', data.email));
        await page
            .getByRole('button', { name: 'Verify code', exact: true })
            .click();
        await expect(page).not.toHaveURL(/two-factor-challenge/);
        await page.goto(`/admin/restaurants/${data.id}/evidence`);
        await page
            .getByLabel('Source and provenance')
            .fill(
                'Private fictional documentation supplied for isolated browser testing only.',
            );
        await page
            .getByLabel('Establishment, branch and evidence scope')
            .fill(
                'Complete fictional restaurant and exact synthetic branch address.',
            );
        await page
            .getByLabel('Search issuer directory')
            .fill('Fictional browser-only');
        const selector = page.getByLabel('Issuing organization', {
            exact: true,
        });
        await expect(
            selector.locator(`option[value="${data.issuer}"]`),
        ).toContainText('Fictional browser-only issuer');
        await selector.selectOption(data.issuer);
        await page
            .getByLabel('Certificate reference', { exact: true })
            .fill('PRIVATE-BROWSER-DOCUMENT-ONLY');
        await page.getByLabel('Certificate issuance date').fill(data.today);
        await page
            .getByLabel('Valid from (Manila date)', { exact: true })
            .fill(data.today);
        await page
            .getByLabel('Valid until, inclusive (Manila date)')
            .fill(data.until);
        await page.getByLabel('Redacted evidence document').setInputFiles({
            name: 'fictional-private-document.png',
            mimeType: 'image/png',
            buffer: Buffer.from(
                'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/bH8AAAAASUVORK5CYII=',
                'base64',
            ),
        });
        await page.screenshot({
            path: testInfo.outputPath('document-submission-mobile-dark.png'),
            fullPage: true,
        });
        await page
            .getByRole('button', { name: 'Submit for review', exact: true })
            .click();
        await expect(
            page.getByText('Review status: Pending review'),
        ).toBeVisible();
        const workspaces = page.getByRole('navigation', {
            name: 'Restaurant workspaces',
            exact: true,
        });
        await workspaces
            .getByRole('link', { name: 'Publication', exact: true })
            .click();
        await expect(
            page.getByText('Current halal documentation: pending', {
                exact: true,
            }),
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'publish', exact: true }),
        ).toBeDisabled();
        await workspaces
            .getByRole('link', { name: 'Halal Evidence', exact: true })
            .click();
        await page.getByRole('button', { name: /^Review evidence #/ }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog.locator('option[value="approved"]')).toHaveCount(0);
        await dialog
            .getByLabel('Decision', { exact: true })
            .selectOption('document_accepted');
        await dialog
            .getByLabel('Private reason', { exact: false })
            .fill(
                'Fictional document readable, complete and internally consistent; no authenticity or accreditation verification.',
            );
        await dialog
            .getByLabel('Documentation review source reference', {
                exact: false,
            })
            .fill(
                'Private fictional submission and supporting document reviewed for consistency.',
            );
        await expect(dialog.getByRole('checkbox')).toHaveCount(8);
        for (const checkbox of await dialog.getByRole('checkbox').all())
            await checkbox.check();
        await dialog.evaluate((element) => {
            element.scrollTop = 0;
        });
        await page.screenshot({
            path: testInfo.outputPath('administrative-review-mobile-dark.png'),
        });
        await dialog
            .getByRole('button', { name: 'Confirm decision', exact: true })
            .click();
        await expect(
            page.getByText(
                'Effective halal status: Halal certificate provided',
                {
                    exact: true,
                },
            ),
        ).toBeVisible();
        await workspaces
            .getByRole('link', { name: 'Publication', exact: true })
            .click();
        await expect(
            page.getByText(
                'Current halal documentation: certificate provided',
                {
                    exact: true,
                },
            ),
        ).toBeVisible();
        await expect(
            page.getByRole('button', { name: 'publish', exact: true }),
        ).toBeDisabled();
        await page.screenshot({
            path: testInfo.outputPath(
                'publication-documentation-mobile-dark.png',
            ),
            fullPage: true,
        });
        fixture('geography', String(data.id));
        await page.reload();
        await page
            .getByRole('button', { name: 'publish', exact: true })
            .click();
        await page
            .getByRole('dialog')
            .getByLabel('Reason', { exact: true })
            .fill(
                'Publish this isolated fictional restaurant after document and synthetic geography checks.',
            );
        await page
            .getByRole('dialog')
            .getByRole('button', { name: 'Confirm action' })
            .click();
        await expect(
            page.getByText('Publication status: published', { exact: true }),
        ).toBeVisible();
        await page.goto(`/restaurants/${data.slug}`);
        const evidence = page.getByRole('region', {
            name: 'Halal evidence',
            exact: true,
        });
        await expect(
            evidence.getByText('Halal certificate provided', { exact: true }),
        ).toBeVisible();
        await expect(
            evidence.getByText(
                "Based on submitted documentation. HalalSpot has not independently verified the certificate's authenticity or the issuer's accreditation.",
                { exact: true },
            ),
        ).toBeVisible();
        await expect(
            page.getByText('PRIVATE-BROWSER-DOCUMENT-ONLY'),
        ).toHaveCount(0);
        await expect(
            page.getByRole('link', { name: /Download private evidence/ }),
        ).toHaveCount(0);
        for (const [width, appearance] of [
            [390, 'dark'],
            [1280, 'light'],
        ] as const) {
            await page.setViewportSize({ width, height: 900 });
            await page.evaluate(
                (mode) =>
                    document.documentElement.classList.toggle(
                        'dark',
                        mode === 'dark',
                    ),
                appearance,
            );
            expect(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                ),
            ).toBe(true);
            await page.screenshot({
                path: testInfo.outputPath(
                    `certificate-provided-profile-${width}-${appearance}.png`,
                ),
                fullPage: true,
            });
        }
        await page.goto(
            `/?locality=all&q=${encodeURIComponent(data.name)}&halal=certificate_provided`,
        );
        await expect(
            page.getByRole('combobox', { name: 'Halal evidence', exact: true }),
        ).toHaveValue('certificate_provided');
        await expect(page.getByRole('article')).toHaveCount(1);
        await expect(
            page
                .getByRole('article')
                .getByText('Halal certificate provided', { exact: true }),
        ).toBeVisible();
        await page.screenshot({
            path: testInfo.outputPath(
                'certificate-provided-discovery-desktop-dark.png',
            ),
            fullPage: true,
        });
        await page.goto('/admin/halal-issuers');
        await expect(
            page.getByText('Qualified accreditation management', {
                exact: true,
            }),
        ).toHaveCount(0);
        await page
            .getByLabel('Organization name', { exact: true })
            .fill(`Fictional additional browser directory ${data.id}`);
        await page
            .getByLabel('Abbreviation (optional)', { exact: true })
            .fill(`DOC${data.id}`);
        await page
            .getByRole('button', {
                name: 'Register issuer reference',
                exact: true,
            })
            .click();
        await expect(
            page.getByRole('heading', {
                name: new RegExp(
                    `Fictional additional browser directory ${data.id}`,
                ),
            }),
        ).toBeVisible();
    } finally {
        fixture('restore-private', String(data.id));
    }
});

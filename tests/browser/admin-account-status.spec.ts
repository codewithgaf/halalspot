import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

// Chromium treats fulfilled documents as public; allow their local app assets.
test.use({ permissions: ['local-network-access'] });

// Exercise the real React/Inertia UI with controlled responses; no database writes.
const accountUrl = '/admin/users/42';
const initialAccount = {
    id: 42,
    name: 'Status Review Member',
    email: 'status-review@example.test',
    account_status: 'active',
    can_manage_status: true,
    roles: ['user'],
    email_verified: true,
    created_at: '2026-01-01T00:00:00Z',
};

async function mockAccount(
    page: Page,
    overrides: Partial<typeof initialAccount> = {},
) {
    const account = { ...initialAccount, ...overrides };
    let errors: Record<string, string> = {};
    let patches = 0;
    let handlePatch = async (route: Route) => {
        await route.fulfill({ status: 403, body: 'Forbidden' });
    };

    function payload() {
        return {
            component: 'admin/users/show',
            props: {
                account,
                errors,
                auth: { user: null, canSavePlaces: false },
                name: 'HalalSpot',
                sidebarOpen: false,
            },
            url: accountUrl,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };
    }

    async function fulfillPage(route: Route) {
        // Model the final Inertia response after Laravel's redirect. Playwright
        // does not intercept the subsequent request in a browser redirect chain.
        await route.fulfill({
            json: payload(),
            headers: { 'X-Inertia': 'true' },
        });
    }

    await page.route(
        /\/admin\/users\/42(?:\/(?:suspend|reactivate))?$/,
        async (route) => {
            if (route.request().method() === 'PATCH') {
                patches++;
                await handlePatch(route);
                return;
            }
            if (route.request().headers()['x-inertia']) {
                await fulfillPage(route);
                return;
            }

            // Use the application's own asset bootstrapping and replace only page data.
            const shell = await page.request.get('/login');
            expect(shell.ok()).toBe(true);
            const html = (await shell.text()).replace(
                /<body\b[^>]*>[\s\S]*<\/body>/,
                () =>
                    `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload()).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
            );
            expect(html).toContain('Status Review Member');
            await route.fulfill({ contentType: 'text/html', body: html });
        },
    );
    await page.goto(accountUrl);
    await expect(
        page.getByRole('heading', { name: 'Account overview' }),
    ).toBeVisible();

    return {
        account,
        fulfillPage,
        patchCount: () => patches,
        respondWith: (handler: typeof handlePatch) => {
            handlePatch = handler;
        },
        setErrors: (next: typeof errors) => {
            errors = next;
        },
    };
}

test('active account requires confirmation, traps focus and cancels safely', async ({
    page,
}) => {
    const mock = await mockAccount(page);
    const trigger = page.getByRole('button', {
        name: 'Suspend account',
        exact: true,
    });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Suspend account?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Reason (required)')).toBeFocused();
    await expect(dialog).toContainText(initialAccount.email);
    expect(mock.patchCount()).toBe(0);
    await page.keyboard.press('Shift+Tab');
    expect(
        await dialog.evaluate((element) =>
            element.contains(document.activeElement),
        ),
    ).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByLabel('Reason (required)').fill('A reason to discard');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await trigger.click();
    await expect(dialog.getByLabel('Reason (required)')).toHaveValue('');
    await page.mouse.click(1, 1);
    await expect(dialog).toBeVisible();
    expect(mock.patchCount()).toBe(0);
});

test('suspended account offers reactivation', async ({ page }) => {
    await mockAccount(page, { account_status: 'suspended' });
    await expect(
        page.getByRole('button', { name: 'Suspend account', exact: true }),
    ).toHaveCount(0);
    await page
        .getByRole('button', { name: 'Reactivate account', exact: true })
        .click();
    await expect(page.getByRole('dialog')).toContainText(
        'restore authenticated access',
    );
});

test('protected account has no status controls', async ({ page }) => {
    await mockAccount(page, {
        can_manage_status: false,
        roles: ['administrator'],
    });
    await expect(
        page.getByText('This account is read-only.', { exact: false }),
    ).toBeVisible();
    await expect(
        page.getByRole('button', {
            name: /Suspend account|Reactivate account/,
        }),
    ).toHaveCount(0);
});

for (const status of ['active', 'suspended']) {
    test(`${status} account validates trimmed reasons and uses confirmed server status`, async ({
        page,
    }) => {
        const mock = await mockAccount(page, { account_status: status });
        let release: () => void = () => {};
        const pending = new Promise<void>((resolve) => {
            release = resolve;
        });
        mock.respondWith(async (route) => {
            expect(
                route
                    .request()
                    .url()
                    .endsWith(status === 'active' ? '/suspend' : '/reactivate'),
            ).toBe(true);
            expect(route.request().postDataJSON()).toEqual({
                reason: '😀'.repeat(10),
            });
            await pending;
            mock.account.account_status =
                status === 'active' ? 'suspended' : 'active';
            await mock.fulfillPage(route);
        });
        await page
            .getByRole('button', {
                name:
                    status === 'active'
                        ? 'Suspend account'
                        : 'Reactivate account',
                exact: true,
            })
            .click();
        const dialog = page.getByRole('dialog');
        const reason = dialog.getByLabel('Reason (required)');
        const confirm = dialog.getByRole('button', { name: /Confirm/ });
        for (const invalid of [
            ' '.repeat(20),
            '  123456789  ',
            'x'.repeat(501),
            '\u200b123456789\u200b',
        ]) {
            await reason.fill(invalid);
            await confirm.click();
            await expect(dialog.getByRole('alert')).toContainText('10–500');
            expect(mock.patchCount()).toBe(0);
        }
        await reason.fill(` \n${'😀'.repeat(10)}\n `);
        await confirm.click();
        await expect(
            dialog.getByRole('button', {
                name: 'Saving account status…',
                exact: true,
            }),
        ).toBeDisabled();
        await expect(reason).toBeDisabled();
        await expect(
            dialog.getByRole('button', { name: 'Cancel' }),
        ).toBeDisabled();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeVisible();
        await dialog
            .getByRole('button', { name: 'Close', exact: true })
            .click();
        await expect(dialog).toBeVisible();
        expect(mock.patchCount()).toBe(1);
        await expect(page.getByText(/successfully/)).toHaveCount(0);
        await expect(
            page.getByText('Failure details must not be rendered'),
        ).toHaveCount(0);
        release();
        await expect(dialog).toHaveCount(0);
        await expect(page.getByRole('status')).toContainText(
            status === 'active'
                ? 'Account suspended successfully.'
                : 'Account reactivated successfully.',
        );
        await expect(
            page.getByText(
                status === 'active' ? 'Suspended account' : 'Active account',
                { exact: true },
            ),
        ).toBeVisible();
        await page
            .getByRole('button', {
                name:
                    status === 'active'
                        ? 'Reactivate account'
                        : 'Suspend account',
                exact: true,
            })
            .click();
        await expect(page.getByLabel('Reason (required)')).toHaveValue('');
    });
}

test('server validation errors stay in the dialog and focus the reason', async ({
    page,
}) => {
    const mock = await mockAccount(page);
    mock.respondWith(async (route) => {
        mock.setErrors({ reason: 'Please provide a more specific reason.' });
        await mock.fulfillPage(route);
    });
    await page
        .getByRole('button', { name: 'Suspend account', exact: true })
        .click();
    await page.getByLabel('Reason (required)').fill('A valid length reason');
    await page.getByRole('button', { name: 'Confirm suspension' }).click();
    await expect(page.getByRole('alert')).toHaveText(
        'Please provide a more specific reason.',
    );
    await expect(page.getByLabel('Reason (required)')).toBeFocused();
    await expect(page.getByLabel('Reason (required)')).toHaveAttribute(
        'aria-invalid',
        'true',
    );
    await expect(page.getByText(/successfully/)).toHaveCount(0);
});

test('a 500-character reason is sent but unchanged server status never claims success', async ({
    page,
}) => {
    const mock = await mockAccount(page);
    mock.respondWith(async (route) => {
        expect(route.request().postDataJSON()).toEqual({
            reason: 'x'.repeat(500),
        });
        await mock.fulfillPage(route);
    });
    await page
        .getByRole('button', { name: 'Suspend account', exact: true })
        .click();
    await page.getByLabel('Reason (required)').fill(`  ${'x'.repeat(500)}  `);
    await page.getByRole('button', { name: 'Confirm suspension' }).click();
    await expect(page.getByRole('alert')).toContainText(
        'could not be confirmed',
    );
    await expect(page.getByText(/successfully/)).toHaveCount(0);
    await expect(
        page.getByRole('button', { name: 'Confirm suspension' }),
    ).toBeDisabled();
    expect(mock.patchCount()).toBe(1);
});

for (const failure of [403, 409, 'network'] as const) {
    test(`${failure} failure requires a safe refresh before another attempt`, async ({
        page,
    }) => {
        const mock = await mockAccount(page);
        mock.respondWith(async (route) => {
            if (failure === 'network') {
                await route.abort('failed');
            } else {
                await route.fulfill({
                    status: failure,
                    contentType: 'text/html',
                    body: 'Failure details must not be rendered',
                });
            }
        });
        await page
            .getByRole('button', { name: 'Suspend account', exact: true })
            .click();
        await page
            .getByLabel('Reason (required)')
            .fill('A valid length reason');
        await page.getByRole('button', { name: 'Confirm suspension' }).click();
        await expect(page.getByRole('alert')).toContainText(
            failure === 409
                ? 'Account status changed'
                : failure === 403
                  ? 'no longer have permission'
                  : 'Connection interrupted',
        );
        await expect(
            page.getByRole('button', { name: 'Confirm suspension' }),
        ).toBeDisabled();
        await expect(
            page.getByText('Failure details must not be rendered'),
        ).toHaveCount(0);
        await expect(page.getByText(/successfully/)).toHaveCount(0);
        await page.getByRole('button', { name: 'Cancel' }).click();
        await expect(
            page.getByRole('button', { name: 'Suspend account', exact: true }),
        ).toBeDisabled();
        mock.account.account_status = 'suspended';
        mock.account.can_manage_status = failure !== 403;
        await page
            .getByRole('button', { name: 'Refresh account details' })
            .click();
        if (failure === 403) {
            await expect(
                page.getByText('This account is read-only.', { exact: false }),
            ).toBeVisible();
            await expect(
                page.getByRole('button', {
                    name: 'Reactivate account',
                    exact: true,
                }),
            ).toHaveCount(0);
        } else {
            await expect(
                page.getByRole('button', {
                    name: 'Reactivate account',
                    exact: true,
                }),
            ).toBeEnabled();
        }
        await expect(page.getByRole('alert')).toHaveCount(0);
        expect(mock.patchCount()).toBe(1);
    });
}

test('confirmation fits phone, tablet and desktop in light and dark modes', async ({
    page,
}) => {
    await mockAccount(page, { email: `${'long'.repeat(30)}@example.test` });
    for (const theme of ['light', 'dark']) {
        await page.evaluate(
            (dark) => document.documentElement.classList.toggle('dark', dark),
            theme === 'dark',
        );
        for (const width of [320, 390, 768, 1440]) {
            await page.setViewportSize({ width, height: 640 });
            await page
                .getByRole('button', { name: 'Suspend account', exact: true })
                .click();
            const dialog = page.getByRole('dialog');
            await expect(dialog).toBeVisible();
            const bounds = await dialog.boundingBox();
            expect(bounds!.x).toBeGreaterThanOrEqual(0);
            expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth >
                        document.documentElement.clientWidth,
                ),
            ).toBe(false);
            if (width === 320) {
                const path = test
                    .info()
                    .outputPath(`account-status-${theme}.png`);
                await page.screenshot({ path, animations: 'disabled' });
                await test.info().attach(`account-status-${theme}`, {
                    path,
                    contentType: 'image/png',
                });
            }
            await dialog.getByRole('button', { name: 'Cancel' }).click();
        }
    }
});

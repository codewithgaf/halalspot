import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

test.use({ permissions: ['local-network-access'] });
test.describe.configure({ mode: 'serial' });

function fixture(
    action:
        | 'otp'
        | 'edit-fixture'
        | 'edit-state'
        | 'edit-restore'
        | 'edit-taxonomy',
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

test('real administrator MFA edits, retains inactive assignments and explicitly clears a private draft', async ({
    page,
    browser,
}) => {
    const taxonomy = JSON.parse(fixture('edit-taxonomy'));
    try {
        const id = Number(fixture('edit-fixture'));
        const original = JSON.parse(fixture('edit-state'));
        await page.goto('/login');
        await page
            .getByRole('textbox', { name: 'Email address' })
            .fill('restaurant-admin@example.test');
        await page
            .getByLabel('Password', { exact: true })
            .fill('playwright-test-only-2026');
        await page.getByRole('button', { name: 'Log in' }).click();
        await expect(page).toHaveURL(/\/two-factor-challenge$/);
        expect(
            (
                await page.request.get(`/admin/restaurants/${id}/edit`, {
                    maxRedirects: 0,
                })
            ).status(),
        ).toBe(302);
        await page.getByLabel('Authentication code').fill(fixture('otp'));
        await page
            .getByRole('button', { name: 'Verify code', exact: true })
            .click();
        await expect(page).not.toHaveURL(/two-factor-challenge/);
        const edit = async () => {
            await page.goto(`/admin/restaurants/${id}/edit`);
            await expect(
                page.getByRole('heading', { name: 'Edit restaurant draft' }),
            ).toBeVisible();
        };
        const save = async () => {
            const response = page.waitForResponse(
                (r) =>
                    r.request().method() === 'PATCH' &&
                    new URL(r.url()).pathname === `/admin/restaurants/${id}`,
            );
            await page.getByRole('button', { name: 'Save changes' }).click();
            expect((await response).status()).toBe(303);
            await expect(page).toHaveURL(/\/admin\/restaurants$/);
            await expect(
                page.getByText('Restaurant draft updated successfully.', {
                    exact: true,
                }),
            ).toBeVisible();
        };
        await edit();
        const category = page.getByLabel(
            'Primary restaurant category (optional)',
        );
        await expect(category.locator('option:checked')).toHaveText(
            'Fine dining (Inactive)',
        );
        await expect(
            page.getByRole('button', { name: 'Remove Bangladeshi cuisine' }),
        ).toContainText('Inactive');
        await page
            .getByLabel('Restaurant name')
            .fill('E2E Edited Private Restaurant');
        await page
            .getByRole('checkbox', { name: 'Tausug', exact: true })
            .check();
        await save();
        expect(JSON.parse(fixture('edit-state'))).toEqual({
            ...original,
            name: 'E2E Edited Private Restaurant',
            cuisines: ['bangladeshi', 'tausug'],
        });
        await edit();
        await category.selectOption({ label: 'Fast food' });
        await page
            .getByRole('button', { name: 'Remove Bangladeshi cuisine' })
            .click();
        await save();
        expect(JSON.parse(fixture('edit-state'))).toEqual({
            ...original,
            name: 'E2E Edited Private Restaurant',
            category: 'fast-food',
            cuisines: ['tausug'],
        });
        await edit();
        await expect(category.locator('option:checked')).toHaveText(
            'Fast food',
        );
        await category.selectOption('');
        await page
            .getByRole('button', { name: 'Remove Tausug cuisine' })
            .click();
        await save();
        expect(JSON.parse(fixture('edit-state'))).toEqual({
            ...original,
            name: 'E2E Edited Private Restaurant',
            category: null,
            cuisines: [],
        });
        await edit();
        await expect(category).toHaveValue('');
        await expect(
            page.getByRole('list', { name: 'Selected cuisines' }),
        ).toHaveCount(0);
        await page
            .getByLabel('Street address')
            .fill('Unclassified draft remains editable');
        await save();
        expect(JSON.parse(fixture('edit-state'))).toEqual({
            ...original,
            name: 'E2E Edited Private Restaurant',
            address: 'Unclassified draft remains editable',
            category: null,
            cuisines: [],
        });
        const guest = await browser.newContext();
        try {
            expect(
                (
                    await guest.request.get(
                        'http://127.0.0.1:8000/restaurants/e2e-edit-restaurant',
                    )
                ).status(),
            ).toBe(404);
        } finally {
            await guest.close();
        }
    } finally {
        fixture('edit-restore', taxonomy);
    }
    expect(JSON.parse(fixture('edit-taxonomy'))).toEqual(taxonomy);
});

test('taxonomy cleanup restores prior inactive assignments even after a failed workflow', () => {
    const original = JSON.parse(fixture('edit-taxonomy'));
    try {
        fixture('edit-fixture');
        const before = JSON.parse(fixture('edit-taxonomy'));
        expect(before).toEqual({
            category_active: false,
            cuisine_active: false,
        });
        expect(() => {
            try {
                fixture('edit-fixture');
                throw new Error('Simulated workflow failure');
            } finally {
                fixture('edit-restore', before);
            }
        }).toThrow('Simulated workflow failure');
        expect(JSON.parse(fixture('edit-taxonomy'))).toEqual(before);
        for (const states of [
            { category_active: true, cuisine_active: false },
            { category_active: false, cuisine_active: true },
            { category_active: true, cuisine_active: true },
        ]) {
            fixture('edit-restore', states);
            const snapshot = JSON.parse(fixture('edit-taxonomy'));
            try {
                fixture('edit-fixture');
            } finally {
                fixture('edit-restore', snapshot);
            }
            expect(JSON.parse(fixture('edit-taxonomy'))).toEqual(states);
        }
    } finally {
        fixture('edit-restore', original);
    }
});

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const classicScrollbars = process.env.MODAL_SCROLLBARS !== 'overlay';
test.use({
    permissions: ['local-network-access'],
    launchOptions: {
        ignoreDefaultArgs: classicScrollbars ? ['--hide-scrollbars'] : [],
    },
});
test.describe.configure({ mode: 'default' });
const evidence = '/tmp/halalspot-ui2f3-p01-r06-evidence';
const phase = process.env.MODAL_EVIDENCE_PHASE ?? 'after';

function fixture(action: 'otp' | 'modal-fixture') {
    return execFileSync(
        'php',
        ['tests/browser/support/restaurant-smoke.php', action],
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

for (const theme of ['light', 'dark']) {
    test(`real authenticated AdminLayout modal centers in ${theme} theme`, async ({
        page,
        context,
    }) => {
        mkdirSync(evidence, { recursive: true });
        const id = Number(fixture('modal-fixture'));
        await page.addInitScript(
            (t) => localStorage.setItem('appearance', t),
            theme,
        );
        // No page, props, login, MFA or mutation response is intercepted.
        // Only synthetic image bytes replace missing fixture files on shared storage.
        await page.route(`**/admin/places/${id}/photos/*`, (route) =>
            route.fulfill({
                contentType: 'image/svg+xml',
                body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#246b50"/><circle cx="300" cy="200" r="130" fill="#c9a44c"/></svg>',
            }),
        );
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
        const measurements: unknown[] = [];
        let photoMutations = 0;
        page.on('request', (request) => {
            if (
                request.method() !== 'GET' &&
                new URL(request.url()).pathname.startsWith(
                    `/admin/restaurants/${id}/photos`,
                )
            )
                photoMutations++;
        });
        for (const sidebarOpen of [true, false]) {
            await context.addCookies([
                {
                    name: 'sidebar_state',
                    value: String(sidebarOpen),
                    url: 'http://127.0.0.1:8000',
                },
            ]);
            for (const width of [320, 390, 1023, 1024, 1280, 1440]) {
                await page.setViewportSize({ width, height: 900 });
                const response = await page.goto(
                    `/admin/restaurants/${id}/edit`,
                );
                expect(response?.status()).toBe(200);
                const payload = JSON.parse(
                    (await page
                        .locator('script[data-page="app"]')
                        .textContent()) ?? '{}',
                );
                expect(payload.component).toBe('admin/restaurants/edit');
                expect(payload.props.auth.user.email).toBe(
                    'restaurant-admin@example.test',
                );
                expect(payload.props.sidebarOpen).toBe(sidebarOpen);
                await expect(page.locator('html')).toHaveCSS(
                    'color-scheme',
                    theme,
                );
                await expect(
                    page.getByRole('navigation', {
                        name: 'Admin navigation',
                        exact: true,
                    }),
                ).toBeVisible({ visible: width >= 1024 });
                await expect(
                    page.getByRole('navigation', {
                        name: 'Admin mobile navigation',
                        exact: true,
                    }),
                ).toBeVisible({ visible: width < 1024 });
                const trigger = page.getByRole('button', {
                    name: 'Remove photo 1',
                    exact: true,
                });
                for (const scroll of ['top', 'middle', 'bottom'] as const) {
                    await page.evaluate((position) => {
                        const max =
                            document.documentElement.scrollHeight - innerHeight;
                        scrollTo({
                            top:
                                position === 'top'
                                    ? 0
                                    : position === 'middle'
                                      ? max / 2
                                      : max,
                            behavior: 'instant',
                        });
                    }, scroll);
                    // Activate the real React trigger without Playwright scrolling it
                    // into view, so each measured document position is preserved.
                    await trigger.evaluate((button) =>
                        (button as HTMLButtonElement).click(),
                    );
                    const dialog = page.getByRole('dialog', {
                        name: 'Remove restaurant photo?',
                    });
                    await expect(dialog).toBeVisible();
                    await expect(dialog).toHaveJSProperty('open', true);
                    const measurement = await dialog.evaluate((element) => {
                        const rect = element.getBoundingClientRect();
                        function styles(node: Element) {
                            const s = getComputedStyle(node);
                            const r = node.getBoundingClientRect();
                            return {
                                tag: node.tagName,
                                class: node.getAttribute('class'),
                                rect: {
                                    x: r.x,
                                    y: r.y,
                                    width: r.width,
                                    height: r.height,
                                },
                                position: s.position,
                                display: s.display,
                                margin: s.margin,
                                marginLeft: s.marginLeft,
                                marginRight: s.marginRight,
                                marginInlineStart: s.marginInlineStart,
                                marginInlineEnd: s.marginInlineEnd,
                                inset: s.inset,
                                width: s.width,
                                maxWidth: s.maxWidth,
                                paddingLeft: s.paddingLeft,
                                paddingRight: s.paddingRight,
                                overflowX: s.overflowX,
                                overflowY: s.overflowY,
                                transform: s.transform,
                                translate: s.translate,
                                filter: s.filter,
                                backdropFilter: s.backdropFilter,
                                perspective: s.perspective,
                                contain: s.contain,
                                willChange: s.willChange,
                                direction: s.direction,
                                writingMode: s.writingMode,
                                zoom: s.zoom,
                            };
                        }
                        const ancestors = [];
                        for (
                            let node = element.parentElement;
                            node;
                            node = node.parentElement
                        )
                            ancestors.push(styles(node));
                        const matchedRules: {
                            selector: string;
                            css: string;
                        }[] = [];
                        function inspect(rules: CSSRuleList) {
                            for (const rule of Array.from(rules)) {
                                if (rule instanceof CSSStyleRule) {
                                    try {
                                        if (
                                            element.matches(
                                                rule.selectorText,
                                            ) &&
                                            /margin|inset|position|transform|translate/.test(
                                                rule.style.cssText,
                                            )
                                        )
                                            matchedRules.push({
                                                selector: rule.selectorText,
                                                css: rule.style.cssText,
                                            });
                                    } catch {
                                        /* Pseudo-element selector. */
                                    }
                                } else if ('cssRules' in rule)
                                    inspect((rule as CSSGroupingRule).cssRules);
                            }
                        }
                        for (const sheet of Array.from(document.styleSheets)) {
                            try {
                                inspect(sheet.cssRules);
                            } catch {
                                /* Cross-origin font stylesheet. */
                            }
                        }
                        return {
                            viewport: {
                                width: innerWidth,
                                height: innerHeight,
                                clientWidth:
                                    document.documentElement.clientWidth,
                                visualWidth: visualViewport?.width,
                                visualHeight: visualViewport?.height,
                                visualOffsetLeft: visualViewport?.offsetLeft,
                                visualOffsetTop: visualViewport?.offsetTop,
                            },
                            scroll: { x: scrollX, y: scrollY },
                            center: {
                                x: rect.x + rect.width / 2,
                                y: rect.y + rect.height / 2,
                            },
                            delta: {
                                x: rect.x + rect.width / 2 - innerWidth / 2,
                                y: rect.y + rect.height / 2 - innerHeight / 2,
                            },
                            modal: element.matches(':modal'),
                            offsetParent:
                                (element as HTMLElement).offsetParent
                                    ?.tagName ?? null,
                            dialog: styles(element),
                            layout: {
                                sidebar: styles(
                                    document.querySelector('aside')!,
                                ),
                                header: styles(
                                    document.querySelector('header')!,
                                ),
                                workspace: styles(
                                    document.querySelector('#admin-main')!,
                                ),
                            },
                            ancestors,
                            matchedRules,
                        };
                    });
                    measurements.push({
                        width,
                        theme,
                        sidebarOpen,
                        scrollPosition: scroll,
                        scrollbarMode: classicScrollbars
                            ? 'classic'
                            : 'overlay',
                        ...measurement,
                    });
                    writeFileSync(
                        `${evidence}/authenticated-${phase}-${theme}.json`,
                        JSON.stringify(measurements, null, 2),
                    );
                    if (
                        sidebarOpen &&
                        [390, 1280, 1440].includes(width) &&
                        scroll === 'middle'
                    )
                        await page.screenshot({
                            path: `${evidence}/authenticated-${phase}-${width}-${theme}.png`,
                        });
                    expect.soft(measurement.modal).toBe(true);
                    if (classicScrollbars)
                        expect
                            .soft(
                                measurement.viewport.width -
                                    measurement.viewport.clientWidth,
                            )
                            .toBeGreaterThan(0);
                    expect
                        .soft(
                            Math.abs(measurement.delta.x),
                            JSON.stringify({
                                width,
                                theme,
                                sidebarOpen,
                                scroll,
                                delta: measurement.delta,
                            }),
                        )
                        .toBeLessThanOrEqual(2);
                    expect
                        .soft(Math.abs(measurement.delta.y))
                        .toBeLessThanOrEqual(2);
                    await page.keyboard.press('Escape');
                    await expect(dialog).toBeHidden();
                }
            }
        }
        expect(photoMutations).toBe(0);
    });
}

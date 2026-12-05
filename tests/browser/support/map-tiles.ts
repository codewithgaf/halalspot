import type { Page } from '@playwright/test';

// Deliberately labeled synthetic imagery for isolated UI tests/screenshots only.
export async function fixtureTiles(
    page: Page,
    pattern: string,
    available = true,
) {
    await page.route(pattern, async (route) => {
        if (!available) return route.abort('failed');
        await route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e9eee7"/><path d="M0 64H256M0 192H256M64 0V256M192 0V256" stroke="#fff" stroke-width="12"/><text x="12" y="125" fill="#506454" font-size="12">SYNTHETIC UI TEST TILE</text></svg>',
        });
    });
}

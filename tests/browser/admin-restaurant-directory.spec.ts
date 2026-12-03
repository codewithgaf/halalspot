import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

test.use({ permissions: ['local-network-access'] });

const directoryUrl = '/admin/restaurants';

type PublicationStatus = 'draft' | 'published' | 'archived';

type Restaurant = {
    id: number;
    name: string;
    city: string;
    publication_status: PublicationStatus;
    cover_photo_url: string | null;
};

// Sixteen drafts allow us to test pagination.
// One published restaurant allows status filtering.
// No archived restaurants allow empty-state testing.
const restaurants: Restaurant[] = [
    {
        id: 17,
        name: 'Crescent Kitchen',
        city: 'Iligan City',
        publication_status: 'published',
        cover_photo_url: null,
    },
    {
        id: 16,
        name: 'Crescent Restaurant',
        city: 'Iligan City',
        publication_status: 'draft',
        cover_photo_url: null,
    },
    ...Array.from({ length: 15 }, (_, index): Restaurant => ({
        id: 15 - index,
        name: `Demo Draft ${15 - index}`,
        city: 'Iligan City',
        publication_status: 'draft',
        cover_photo_url: null,
    })),
];

const stats = {
    totalRestaurants: 17,
    draftRestaurants: 16,
    publishedRestaurants: 1,
    archivedRestaurants: 0,
};

async function mockDirectory(page: Page) {
    const requests: URL[] = [];

    await page.route(/\/admin\/restaurants(?:\?[^#]*)?$/, async (route) => {
        expect(route.request().method()).toBe('GET');

        const url = new URL(route.request().url());

        const search = (url.searchParams.get('search') ?? '').trim();

        const status = url.searchParams.get('status') || null;

        const currentPage = Math.max(
            1,
            Number(url.searchParams.get('page') ?? '1') || 1,
        );

        const perPage = 15;

        // Model Laravel's server-side filtering.
        const matching = restaurants.filter((restaurant) => {
            const term = search.toLowerCase();

            const matchesSearch =
                restaurant.name.toLowerCase().includes(term) ||
                restaurant.city.toLowerCase().includes(term);

            const matchesStatus =
                status === null || restaurant.publication_status === status;

            return matchesSearch && matchesStatus;
        });

        const total = matching.length;

        const lastPage = Math.max(1, Math.ceil(total / perPage));

        const offset = (currentPage - 1) * perPage;

        const data = matching.slice(offset, offset + perPage);

        function paginationUrl(targetPage: number) {
            const params = new URLSearchParams();

            if (search) {
                params.set('search', search);
            }

            if (status) {
                params.set('status', status);
            }

            params.set('page', String(targetPage));

            return `${directoryUrl}?${params.toString()}`;
        }

        const payload = {
            component: 'admin/restaurants/index',
            props: {
                restaurants: {
                    data,
                    total,
                    current_page: currentPage,
                    last_page: lastPage,
                    per_page: perPage,
                    from: data.length > 0 ? offset + 1 : null,
                    to: data.length > 0 ? offset + data.length : null,
                    prev_page_url:
                        currentPage > 1 ? paginationUrl(currentPage - 1) : null,
                    next_page_url:
                        currentPage < lastPage
                            ? paginationUrl(currentPage + 1)
                            : null,
                },
                filters: {
                    search,
                    status,
                },
                // Global statistics never depend on filters.
                stats,
                errors: {},
                auth: {
                    user: null,
                    canSavePlaces: false,
                },
                name: 'HalalSpot',
                sidebarOpen: false,
            },
            url: `${url.pathname}${url.search}`,
            version: null,
            clearHistory: false,
            encryptHistory: false,
        };

        if (route.request().headers()['x-inertia']) {
            requests.push(url);

            await route.fulfill({
                json: payload,
                headers: {
                    'X-Inertia': 'true',
                },
            });

            return;
        }

        // Load the real application's asset bootstrapping.
        const shell = await page.request.get('/login');

        expect(shell.ok()).toBe(true);

        const html = (await shell.text()).replace(
            /<body\b[^>]*>[\s\S]*<\/body>/,
            () =>
                `<body class="font-sans antialiased"><script data-page="app" type="application/json">${JSON.stringify(payload).replaceAll('<', '\\u003c')}</script><div id="app"></div></body>`,
        );

        await route.fulfill({
            contentType: 'text/html',
            body: html,
        });
    });

    await page.goto(directoryUrl);

    await expect(
        page.getByRole('heading', {
            name: 'Restaurant directory',
            exact: true,
        }),
    ).toBeVisible();

    return {
        requests,
    };
}

test('statistics cards display global counts and filter restaurant records', async ({
    page,
}) => {
    const mock = await mockDirectory(page);

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    const publicationStatus = page.getByLabel('Publication status');

    const totalCard = statistics.getByRole('button', {
        name: /^Total restaurants/,
    });

    const draftCard = statistics.getByRole('button', {
        name: /^Private drafts/,
    });

    const publishedCard = statistics.getByRole('button', {
        name: /^Published/,
    });

    const archivedCard = statistics.getByRole('button', {
        name: /^Archived/,
    });

    // Verify the four global statistics.
    await expect(statistics.getByRole('button')).toHaveCount(4);

    await expect(totalCard.getByText('17', { exact: true })).toBeVisible();

    await expect(draftCard.getByText('16', { exact: true })).toBeVisible();

    await expect(publishedCard.getByText('1', { exact: true })).toBeVisible();

    await expect(archivedCard.getByText('0', { exact: true })).toBeVisible();

    // Initially, all publication statuses are selected.
    await expect(totalCard).toHaveAttribute('aria-pressed', 'true');

    await expect(publicationStatus).toHaveValue('');

    // The first page contains fifteen records.
    await expect(results.getByRole('listitem')).toHaveCount(15);

    // Filter private drafts.
    await draftCard.click();

    await expect(publicationStatus).toHaveValue('draft');

    await expect(draftCard).toHaveAttribute('aria-pressed', 'true');

    await expect(totalCard).toHaveAttribute('aria-pressed', 'false');

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Kitchen',
            exact: true,
        }),
    ).toHaveCount(0);

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    // Filter published restaurants.
    await publishedCard.click();

    await expect(publicationStatus).toHaveValue('published');

    await expect(publishedCard).toHaveAttribute('aria-pressed', 'true');

    await expect(results.getByRole('listitem')).toHaveCount(1);

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Kitchen',
            exact: true,
        }),
    ).toBeVisible();

    // Published restaurants cannot be edited as drafts.
    await expect(
        results.getByRole('link', {
            name: 'Edit Crescent Kitchen',
        }),
    ).toHaveCount(0);

    // Archived restaurants have no matching records.
    await archivedCard.click();

    await expect(publicationStatus).toHaveValue('archived');

    await expect(archivedCard).toHaveAttribute('aria-pressed', 'true');

    await expect(
        page.getByRole('heading', {
            name: 'No restaurants found',
        }),
    ).toBeVisible();

    // Global statistics must remain unchanged.
    await expect(totalCard.getByText('17', { exact: true })).toBeVisible();

    await expect(draftCard.getByText('16', { exact: true })).toBeVisible();

    await expect(publishedCard.getByText('1', { exact: true })).toBeVisible();

    await expect(archivedCard.getByText('0', { exact: true })).toBeVisible();

    // Restore all restaurants.
    await totalCard.click();

    await expect(publicationStatus).toHaveValue('');

    await expect(totalCard).toHaveAttribute('aria-pressed', 'true');

    await expect(results.getByRole('listitem')).toHaveCount(15);

    // Exactly four status-filter requests were submitted.
    expect(
        mock.requests.map((url) => url.searchParams.get('status') || null),
    ).toEqual(['draft', 'published', 'archived', null]);
});

test('statistics cards preserve applied search and synchronize with manual filters', async ({
    page,
}) => {
    const mock = await mockDirectory(page);

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const publicationStatus = page.getByLabel('Publication status');

    // Apply a search matching one draft and one published restaurant.
    await search.fill('Crescent');

    await page
        .getByRole('button', {
            name: 'Apply filters',
            exact: true,
        })
        .click();

    await expect(results.getByRole('listitem')).toHaveCount(2);

    // Apply the draft status through a statistics card.
    await statistics
        .getByRole('button', {
            name: /^Private drafts/,
        })
        .click();

    await expect(publicationStatus).toHaveValue('draft');

    await expect(search).toHaveValue('Crescent');

    await expect(results.getByRole('listitem')).toHaveCount(1);

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    // Verify the outgoing request preserves the applied search.
    const draftRequest = mock.requests.at(-1);

    expect(draftRequest?.searchParams.get('search')).toBe('Crescent');

    expect(draftRequest?.searchParams.get('status')).toBe('draft');

    // Apply a different status through the dropdown.
    await publicationStatus.selectOption('published');

    await page
        .getByRole('button', {
            name: 'Apply filters',
            exact: true,
        })
        .click();

    await expect(
        statistics.getByRole('button', {
            name: /^Published/,
        }),
    ).toHaveAttribute('aria-pressed', 'true');

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Kitchen',
            exact: true,
        }),
    ).toBeVisible();

    // Exactly one card represents the applied filter.
    await expect(
        statistics.getByRole('button', {
            pressed: true,
        }),
    ).toHaveCount(1);

    // Clear all applied filters.
    await page
        .getByRole('button', {
            name: 'Clear filters',
            exact: true,
        })
        .click();

    await expect(search).toHaveValue('');

    await expect(publicationStatus).toHaveValue('');

    await expect(
        statistics.getByRole('button', {
            name: /^Total restaurants/,
        }),
    ).toHaveAttribute('aria-pressed', 'true');

    await expect(results.getByRole('listitem')).toHaveCount(15);
});

test('statistics cards support keyboard interaction and reset pagination', async ({
    page,
}) => {
    const mock = await mockDirectory(page);

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
    });

    const pagination = page.getByRole('navigation', {
        name: 'Restaurant directory pagination',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    const totalCard = statistics.getByRole('button', {
        name: /^Total restaurants/,
    });

    const draftCard = statistics.getByRole('button', {
        name: /^Private drafts/,
    });

    // The existing active card should not send another
    // request while already on page one.
    await totalCard.click();

    expect(mock.requests).toHaveLength(0);

    // Navigate to the second page.
    await pagination
        .getByRole('link', {
            name: 'Next',
        })
        .click();

    await expect(pagination).toContainText('Page 2 of 2');

    await expect(results.getByRole('listitem')).toHaveCount(2);

    // Selecting the active card on page two resets pagination.
    await totalCard.focus();

    await expect(totalCard).toBeFocused();

    await page.keyboard.press('Enter');

    await expect(pagination).toContainText('Page 1 of 2');

    await expect(results.getByRole('listitem')).toHaveCount(15);

    expect(mock.requests.at(-1)?.searchParams.get('page')).toBeNull();

    // Verify that the next statistics card supports
    // normal keyboard navigation and activation.
    await totalCard.focus();

    await page.keyboard.press('Tab');

    await expect(draftCard).toBeFocused();

    await page.keyboard.press('Space');

    await expect(draftCard).toHaveAttribute('aria-pressed', 'true');

    await expect(totalCard).toHaveAttribute('aria-pressed', 'false');

    await expect(page.getByLabel('Publication status')).toHaveValue('draft');

    await expect(pagination).toContainText('Page 1 of 2');

    expect(mock.requests.at(-1)?.searchParams.get('status')).toBe('draft');

    expect(mock.requests.at(-1)?.searchParams.get('page')).toBeNull();
});

import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import type { PaginatedRestaurants } from '../../resources/js/components/admin/restaurants/types';

test.use({
    permissions: ['local-network-access'],
    viewport: {
        width: 390,
        height: 844,
    },
});

const directoryUrl = '/admin/restaurants';

type PublicationStatus = 'draft' | 'published' | 'archived';

type Restaurant = {
    id: number;
    name: string;
    city: string;
    publication_status: PublicationStatus;
    cover_photo_url: string | null;
    publication_url?: string | null;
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

type DirectoryMockOptions = {
    records?: Restaurant[];
    initialUrl?: string;
    pagination?: Partial<Omit<PaginatedRestaurants, 'data'>>;
    paginationUrl?: (targetPage: number, url: URL) => string;
    beforeResponse?: (url: URL) => Promise<void>;
    shouldFail?: (url: URL) => boolean;
};

async function mockDirectory(page: Page, options: DirectoryMockOptions = {}) {
    const requests: URL[] = [];
    const records = options.records ?? restaurants;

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
        const matching = records.filter((restaurant) => {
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
            if (options.paginationUrl) {
                return options.paginationUrl(targetPage, url);
            }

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
                    ...options.pagination,
                },
                filters: {
                    search,
                    status,
                },
                // Global statistics never depend on filters.
                stats: options.records
                    ? {
                          totalRestaurants: records.length,
                          draftRestaurants: records.filter(
                              (record) => record.publication_status === 'draft',
                          ).length,
                          publishedRestaurants: records.filter(
                              (record) =>
                                  record.publication_status === 'published',
                          ).length,
                          archivedRestaurants: records.filter(
                              (record) =>
                                  record.publication_status === 'archived',
                          ).length,
                      }
                    : stats,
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

            await options.beforeResponse?.(url);

            if (options.shouldFail?.(url)) {
                await route.abort('failed');

                return;
            }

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

    await page.goto(options.initialUrl ?? directoryUrl);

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

test('statistics cards preserve applied search and synchronize with automatic filters', async ({
    page,
}) => {
    const mock = await mockDirectory(page);
    await expect(
        page.getByRole('button', {
            name: 'Apply filters',
            exact: true,
        }),
    ).toHaveCount(0);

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

    // Automatically search for matching restaurants.
    await search.fill('Crescent');

    await expect(results.getByRole('listitem')).toHaveCount(2);

    await expect(
        page
            .getByRole('search', {
                name: 'Filter restaurant directory',
            })
            .getByRole('status'),
    ).toHaveText('2 results');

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

    // Changing the dropdown automatically applies the status.
    await publicationStatus.selectOption('published');

    await expect(publicationStatus).toHaveValue('published');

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

test('automatically searches restaurants after the debounce interval', async ({
    page,
}) => {
    const mock = await mockDirectory(page);

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
    });

    // The initial page contains fifteen restaurant records.
    await expect(results.getByRole('listitem')).toHaveCount(15);

    expect(mock.requests).toHaveLength(0);

    // Type a search query without clicking Apply filters.
    await search.pressSequentially('Crescent', {
        delay: 50,
    });

    // No request should be sent while the user is typing.
    expect(mock.requests).toHaveLength(0);

    // After typing stops, exactly one request should be sent.
    await expect.poll(() => mock.requests.length).toBe(1);

    // The request contains the complete search query.
    expect(mock.requests[0].searchParams.get('search')).toBe('Crescent');

    // The server returns one draft and one published restaurant.
    await expect(results.getByRole('listitem')).toHaveCount(2);

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Kitchen',
            exact: true,
        }),
    ).toBeVisible();

    // The search input must retain its value and focus.
    await expect(search).toHaveValue('Crescent');
    await expect(search).toBeFocused();

    // Searching must not change global restaurant statistics.
    await expect(
        statistics
            .getByRole('button', {
                name: /^Total restaurants/,
            })
            .getByText('17', { exact: true }),
    ).toBeVisible();

    // Clearing the search automatically restores all records.
    await search.fill('');

    await expect.poll(() => mock.requests.length).toBe(2);

    await expect(results.getByRole('listitem')).toHaveCount(15);

    await expect(search).toHaveValue('');
});

test('latest status selection wins while an earlier filter request is pending', async ({
    page,
}) => {
    let releaseResponse: () => void = () => {};

    const delayedResponse = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });

    const mock = await mockDirectory(page, {
        beforeResponse: async (url) => {
            if (url.searchParams.get('status') === 'draft') {
                await delayedResponse;
            }
        },
    });

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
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

    const publicationStatus = page.getByLabel('Publication status');

    try {
        await expect(totalCard).toHaveAttribute('aria-pressed', 'true');

        // Start a Draft request but hold its response.
        await draftCard.click();

        await expect.poll(() => mock.requests.length).toBe(1);

        expect(mock.requests[0].searchParams.get('status')).toBe('draft');

        // Change the intended filter before Draft completes.
        await totalCard.click();

        // Restore the delayed server response.
        releaseResponse();

        // The final state must represent the latest selection.
        await expect.poll(() => mock.requests.length).toBe(2);

        expect(
            mock.requests.at(-1)?.searchParams.get('status') || null,
        ).toBeNull();

        await expect(totalCard).toHaveAttribute('aria-pressed', 'true');

        await expect(draftCard).toHaveAttribute('aria-pressed', 'false');

        await expect(publicationStatus).toHaveValue('');

        await expect(
            results.getByRole('heading', {
                name: 'Crescent Kitchen',
                exact: true,
            }),
        ).toBeVisible();

        await expect(results.getByRole('listitem')).toHaveCount(15);
    } finally {
        releaseResponse();
    }
});

test('newer search input is preserved while an earlier search response is pending', async ({
    page,
}) => {
    let releaseResponse: () => void = () => {};

    const delayedResponse = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });

    // Install the clock before loading the application.
    await page.clock.install({
        time: new Date('2026-12-03T08:00:00'),
    });

    const mock = await mockDirectory(page, {
        beforeResponse: async (url) => {
            if (url.searchParams.get('search') === 'Crescent') {
                await delayedResponse;
            }
        },
    });

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    try {
        await expect(search).toBeVisible();

        await page.clock.pauseAt(new Date('2026-12-03T09:00:00'));

        // Dispatch the initial search.
        await search.fill('Crescent');

        await page.clock.runFor(350);

        await expect.poll(() => mock.requests.length).toBe(1);

        expect(mock.requests[0].searchParams.get('search')).toBe('Crescent');

        // Observe cancellation of the obsolete request.
        const cancelledRequest = page.waitForEvent('requestfailed', {
            predicate: (request) =>
                new URL(request.url()).searchParams.get('search') ===
                'Crescent',
            timeout: 5000,
        });

        // Change the search without advancing the debounce timer.
        await search.fill('Demo');

        await expect(search).toHaveValue('Demo');

        // The old request must be cancelled immediately,
        // before the next debounced request is dispatched.
        await cancelledRequest;

        expect(mock.requests).toHaveLength(1);

        releaseResponse();

        // Complete the new debounce interval.
        await page.clock.runFor(350);

        await expect.poll(() => mock.requests.length).toBe(2);

        expect(mock.requests.at(-1)?.searchParams.get('search')).toBe('Demo');

        await expect(search).toHaveValue('Demo');

        await expect(
            results.getByRole('heading', {
                name: 'Demo Draft 15',
                exact: true,
            }),
        ).toBeVisible();

        await expect(
            results.getByRole('heading', {
                name: 'Crescent Kitchen',
                exact: true,
            }),
        ).toHaveCount(0);

        await expect(results.getByRole('listitem')).toHaveCount(15);
    } finally {
        releaseResponse();

        await page.clock.resume();
    }
});

test('displays loading feedback while restaurant filters are updating', async ({
    page,
}) => {
    let releaseResponse: () => void = () => {};

    const delayedResponse = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });

    const mock = await mockDirectory(page, {
        beforeResponse: async (url) => {
            if (url.searchParams.get('search') === 'Crescent') {
                await delayedResponse;
            }
        },
    });

    const toolbar = page.getByRole('search', {
        name: 'Filter restaurant directory',
    });

    const feedback = toolbar.getByRole('status');

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    try {
        // Initially display the server-confirmed result count.
        await expect(feedback).toHaveText('17 results');

        await expect(results.getByRole('listitem')).toHaveCount(15);

        // Start a search and hold its server response.
        await search.fill('Crescent');

        await expect.poll(() => mock.requests.length).toBe(1);

        // Communicate that the request is active.
        await expect(feedback).toHaveText('Searching...');

        // Preserve previous results during loading.
        await expect(results.getByRole('listitem')).toHaveCount(15);

        // Keep the search field interactive.
        await expect(search).toBeEnabled();

        await expect(search).toHaveValue('Crescent');

        // Complete the server response.
        releaseResponse();

        await expect(feedback).toHaveText('2 results');

        await expect(results.getByRole('listitem')).toHaveCount(2);

        await expect(search).toHaveValue('Crescent');
    } finally {
        releaseResponse();
    }
});

test('preserves filters and allows retry after a network failure', async ({
    page,
}) => {
    let shouldFailSearch = true;

    const mock = await mockDirectory(page, {
        shouldFail: (url) =>
            shouldFailSearch && url.searchParams.get('search') === 'Crescent',
    });

    const toolbar = page.getByRole('search', {
        name: 'Filter restaurant directory',
    });

    const feedback = toolbar.getByRole('status');

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const publicationStatus = page.getByLabel('Publication status');

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    // Verify the initial server-confirmed results.
    await expect(feedback).toHaveText('17 results');

    await expect(results.getByRole('listitem')).toHaveCount(15);

    // Select Draft before simulating the failed search.
    await publicationStatus.selectOption('draft');

    await expect(feedback).toHaveText('16 results');

    // Simulate a failed network request.
    await search.fill('Crescent');

    await expect.poll(() => mock.requests.length).toBe(2);

    // Communicate that the displayed results are outdated.
    await expect(feedback).toHaveText('Previous results');

    await expect(toolbar.getByRole('alert')).toContainText(
        'Unable to update results',
    );

    // Preserve the administrator's intended filters.
    await expect(search).toHaveValue('Crescent');

    await expect(publicationStatus).toHaveValue('draft');

    // Preserve previously confirmed restaurant records.
    await expect(results.getByRole('listitem')).toHaveCount(15);

    const retry = toolbar.getByRole('button', {
        name: 'Retry search',
        exact: true,
    });

    await expect(retry).toBeEnabled();

    // Restore the connection.
    shouldFailSearch = false;

    // Retry the latest intended filters.
    await retry.click();

    await expect.poll(() => mock.requests.length).toBe(3);

    const retryRequest = mock.requests.at(-1);

    expect(retryRequest?.searchParams.get('search')).toBe('Crescent');

    expect(retryRequest?.searchParams.get('status')).toBe('draft');

    // Verify successful recovery.
    await expect(feedback).toHaveText('1 result');

    await expect(toolbar.getByRole('alert')).toHaveCount(0);

    await expect(retry).toHaveCount(0);

    await expect(results.getByRole('listitem')).toHaveCount(1);

    await expect(
        results.getByRole('heading', {
            name: 'Crescent Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    await expect(search).toHaveValue('Crescent');

    await expect(publicationStatus).toHaveValue('draft');
});

test('clearing filters cancels an active search and restores the default directory', async ({
    page,
}) => {
    let releaseResponse: () => void = () => {};

    const delayedResponse = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });

    const mock = await mockDirectory(page, {
        beforeResponse: async (url) => {
            if (url.searchParams.get('search') === 'Crescent') {
                await delayedResponse;
            }
        },
    });

    const toolbar = page.getByRole('search', {
        name: 'Filter restaurant directory',
    });

    const feedback = toolbar.getByRole('status');

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const publicationStatus = page.getByLabel('Publication status');

    const statistics = page.getByRole('region', {
        name: 'Restaurant directory statistics',
    });

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    const clear = toolbar.getByRole('button', {
        name: 'Clear filters',
        exact: true,
    });

    try {
        await expect(feedback).toHaveText('17 results');

        await expect(clear).toBeDisabled();

        // Start a search and hold its response.
        await search.fill('Crescent');

        await expect.poll(() => mock.requests.length).toBe(1);

        await expect(feedback).toHaveText('Searching...');

        await expect(clear).toBeEnabled();

        // Observe the obsolete request being cancelled.
        const cancelledRequest = page.waitForEvent('requestfailed', {
            predicate: (request) =>
                new URL(request.url()).searchParams.get('search') ===
                'Crescent',
        });

        // Clear filters while the search is active.
        await Promise.all([cancelledRequest, clear.click()]);

        // Release the obsolete response after cancellation.
        releaseResponse();

        await expect.poll(() => mock.requests.length).toBe(2);

        const latestRequest = mock.requests.at(-1);

        expect(latestRequest?.searchParams.get('search') || '').toBe('');

        expect(latestRequest?.searchParams.get('status') || '').toBe('');

        // Verify the default directory is restored.
        await expect(search).toHaveValue('');

        await expect(publicationStatus).toHaveValue('');

        await expect(feedback).toHaveText('17 results');

        await expect(results.getByRole('listitem')).toHaveCount(15);

        await expect(
            statistics.getByRole('button', {
                name: /^Total restaurants/,
            }),
        ).toHaveAttribute('aria-pressed', 'true');

        await expect(toolbar.getByRole('alert')).toHaveCount(0);

        await expect(clear).toBeDisabled();
    } finally {
        releaseResponse();
    }
});

test('pagination is unavailable while restaurant filters are updating', async ({
    page,
}) => {
    let releaseResponse: () => void = () => {};

    const delayedResponse = new Promise<void>((resolve) => {
        releaseResponse = resolve;
    });

    const mock = await mockDirectory(page, {
        beforeResponse: async (url) => {
            if (url.searchParams.get('search') === 'Demo') {
                await delayedResponse;
            }
        },
    });

    const pagination = page.getByRole('navigation', {
        name: 'Restaurant directory pagination',
    });

    const search = page.getByRole('searchbox', {
        name: 'Search name or city',
    });

    const feedback = page
        .getByRole('search', {
            name: 'Filter restaurant directory',
        })
        .getByRole('status');

    const next = pagination.getByRole('link', {
        name: 'Next',
        exact: true,
    });

    try {
        // Pagination is initially available.
        await expect(next).toBeVisible();

        // Begin filtering and hold the response.
        await search.fill('Demo');

        await expect.poll(() => mock.requests.length).toBe(1);

        await expect(feedback).toHaveText('Searching...');

        // Pagination must not navigate using outdated filters.
        await expect(next).toHaveCount(0);

        await expect(
            pagination.getByRole('button', {
                exact: true,
                name: 'Next',
            }),
        ).toBeDisabled();

        // Filtering remains interactive.
        await expect(search).toBeEnabled();

        releaseResponse();

        await expect(feedback).toHaveText('15 results');

        // Fifteen matching restaurants fit on one page.
        await expect(pagination).toHaveCount(0);

        // Clearing the search restores pagination.
        await search.fill('');

        await expect(feedback).toHaveText('17 results');

        await expect(next).toBeVisible();
    } finally {
        releaseResponse();
    }
});

test('desktop restaurant directory displays a semantic table with draft actions', async ({
    page,
}) => {
    // Arrange: use a desktop viewport.
    await page.setViewportSize({
        width: 1440,
        height: 900,
    });

    await mockDirectory(page);

    const results = page.getByRole('region', {
        name: 'Restaurant directory results',
    });

    // Verify the semantic desktop table.
    const table = results.getByRole('table', {
        name: 'Restaurants',
        exact: true,
    });

    await expect(table).toBeVisible();

    // Verify the table column headings.
    await expect(
        table.getByRole('columnheader', {
            name: 'Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        table.getByRole('columnheader', {
            name: 'Publication status',
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        table.getByRole('columnheader', {
            name: 'Actions',
            exact: true,
        }),
    ).toBeVisible();

    // Verify 15 restaurant rows and one header row.
    await expect(table.getByRole('row')).toHaveCount(16);

    // Verify a draft restaurant.
    const draftRow = table.getByRole('row').filter({
        hasText: 'Crescent Restaurant',
    });

    await expect(draftRow).toHaveCount(1);

    await expect(
        draftRow.getByText('Crescent Restaurant', {
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        draftRow.getByText('Iligan City', {
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        draftRow.getByText('Draft', {
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        draftRow.getByRole('link', {
            name: 'Edit Crescent Restaurant',
            exact: true,
        }),
    ).toBeVisible();

    // Verify a published restaurant.
    const publishedRow = table.getByRole('row').filter({
        hasText: 'Crescent Kitchen',
    });

    await expect(publishedRow).toHaveCount(1);

    await expect(
        publishedRow.getByText('Published', {
            exact: true,
        }),
    ).toBeVisible();

    await expect(
        publishedRow.getByRole('link', {
            name: /^Edit /,
        }),
    ).toHaveCount(0);

    // The mobile list must not be accessible on desktop.
    await expect(results.getByRole('listitem')).toHaveCount(0);
});

// Deliberately include long prose, an unbroken name, all publication statuses,
// and successful, missing and failed photos without changing lifecycle fixtures.
const visualRestaurants: Restaurant[] = [
    {
        id: 41,
        name: 'Crescent Family Restaurant with Traditional Dishes and a Very Long Restaurant Name for Small Screens',
        city: 'Iligan City',
        publication_status: 'draft',
        cover_photo_url: '/directory-test/cover.svg',
    },
    {
        id: 42,
        name: 'Short Draft',
        city: '',
        publication_status: 'draft',
        cover_photo_url: null,
    },
    {
        id: 43,
        name: 'Published Kitchen',
        city: 'Iligan City',
        publication_status: 'published',
        cover_photo_url: '/directory-test/missing.jpg',
    },
    {
        id: 44,
        name: 'Archived' + 'Restaurant'.repeat(20),
        city: 'Iligan City',
        publication_status: 'archived',
        cover_photo_url: null,
    },
];

async function mockVisualDirectory(page: Page) {
    await page.route('**/directory-test/cover.svg', (route) =>
        route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="#047857"/></svg>',
        }),
    );
    await page.route('**/directory-test/missing.jpg', (route) =>
        route.fulfill({ status: 404, body: 'Missing image' }),
    );
    await mockDirectory(page, { records: visualRestaurants });
    return page.getByRole('region', { name: 'Restaurant directory results' });
}

for (const appearance of ['light', 'dark'] as const) {
    test.describe(`image-first directory in ${appearance} mode`, () => {
        test.beforeEach(async ({ page }) => {
            await page.addInitScript((mode) => {
                localStorage.setItem('appearance', mode);
            }, appearance);
        });

        for (const width of [320, 390, 768, 1024, 1279]) {
            test(`two-column cards with full-width 16:10 covers at ${width}px`, async ({
                page,
            }) => {
                await page.setViewportSize({ width, height: 1000 });
                const results = await mockVisualDirectory(page);
                const cards = results.getByRole('listitem');
                await expect(cards).toHaveCount(4);
                await expect(results.getByRole('table')).toHaveCount(0);

                const boxes = await cards.evaluateAll((items) =>
                    items.map((item) => {
                        const { x, y, width, height } =
                            item.getBoundingClientRect();
                        return { x, y, width, height };
                    }),
                );
                expect(boxes[0].y).toBeCloseTo(boxes[1].y, 0);
                expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width);
                expect(boxes[2].x).toBeCloseTo(boxes[0].x, 0);
                expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
                for (const box of boxes) {
                    expect(box.width).toBeCloseTo(boxes[0].width, 0);
                }
                // Cards stretch to match their row, while rows size independently.
                for (let index = 0; index < boxes.length; index += 2) {
                    expect(boxes[index].y).toBeCloseTo(boxes[index + 1].y, 0);
                    expect(boxes[index].height).toBeCloseTo(
                        boxes[index + 1].height,
                        0,
                    );
                }

                const photo = cards.first().getByRole('img', {
                    name: `Cover photo of ${visualRestaurants[0].name}`,
                });
                await expect(photo).toBeVisible();
                await expect
                    .poll(() =>
                        photo.evaluate(
                            (img) => (img as HTMLImageElement).naturalWidth,
                        ),
                    )
                    .toBe(800);
                const cover = await photo.boundingBox();
                expect(cover).not.toBeNull();
                expect(cover!.x).toBeCloseTo(boxes[0].x + 1, 0);
                expect(cover!.width).toBeCloseTo(boxes[0].width - 2, 0);
                expect(cover!.width / cover!.height).toBeCloseTo(1.6, 2);
                await expect(photo).toHaveCSS('object-fit', 'cover');

                for (const [index, restaurant] of visualRestaurants.entries()) {
                    const heading = cards.nth(index).getByRole('heading', {
                        name: restaurant.name,
                        exact: true,
                    });
                    await expect(heading).toBeVisible();
                    expect(
                        await heading.evaluate(
                            (el) =>
                                el.scrollWidth <= el.clientWidth &&
                                el.scrollHeight <= el.clientHeight,
                        ),
                    ).toBe(true);
                    const headingBox = await heading.boundingBox();
                    expect(headingBox!.y).toBeGreaterThanOrEqual(
                        boxes[index].y + cover!.height,
                    );
                    expect(
                        headingBox!.x + headingBox!.width,
                    ).toBeLessThanOrEqual(boxes[index].x + boxes[index].width);
                    await expect(
                        cards.nth(index).getByText(
                            {
                                draft: 'Draft',
                                published: 'Published',
                                archived: 'Archived',
                            }[restaurant.publication_status],
                            { exact: true },
                        ),
                    ).toBeVisible();
                    await expect(
                        cards
                            .nth(index)
                            .getByText(
                                restaurant.city || 'City not specified',
                                { exact: true },
                            ),
                    ).toBeVisible();
                }
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <=
                            window.innerWidth,
                    ),
                ).toBe(true);
                await expect(page.locator('html')).toHaveClass(
                    appearance === 'dark' ? /dark/ : /^(?!.*\bdark\b)/,
                );
            });
        }

        for (const width of [390, 1280, 1440]) {
            test(`draft-only pencil links, keyboard focus and edit navigation at ${width}px`, async ({
                page,
            }) => {
                await page.setViewportSize({ width, height: 1000 });
                const results = await mockVisualDirectory(page);
                const desktop = width >= 1280;
                const items = desktop
                    ? results
                          .getByRole('row')
                          .filter({ has: page.getByRole('cell') })
                    : results.getByRole('listitem');
                await expect(items).toHaveCount(4);
                await expect(results.getByRole('table')).toHaveCount(
                    desktop ? 1 : 0,
                );
                const actions = results.getByRole('link', { name: /^Edit / });
                await expect(actions).toHaveCount(2);
                await expect(
                    results.getByText('Edit draft', { exact: true }),
                ).toHaveCount(0);

                for (const [index, restaurant] of visualRestaurants.entries()) {
                    const action = items.nth(index).getByRole('link', {
                        name: `Edit ${restaurant.name}`,
                        exact: true,
                    });
                    if (restaurant.publication_status !== 'draft') {
                        await expect(
                            items.nth(index).getByRole('link'),
                        ).toHaveCount(0);
                        continue;
                    }
                    await expect(action).toBeVisible();
                    await expect(action).toHaveAttribute(
                        'href',
                        `/admin/restaurants/${restaurant.id}/edit`,
                    );
                    await expect(
                        action.locator('svg.lucide-pencil'),
                    ).toHaveAttribute('aria-hidden', 'true');
                    expect((await action.innerText()).trim()).toBe('');
                    const target = await action.boundingBox();
                    expect(target!.width).toBeGreaterThanOrEqual(44);
                    expect(target!.height).toBeGreaterThanOrEqual(44);
                    if (!desktop) {
                        const cover = await items
                            .nth(index)
                            .locator(':scope > div')
                            .first()
                            .boundingBox();
                        expect(target!.y - cover!.y).toBeGreaterThanOrEqual(0);
                        expect(target!.y - cover!.y).toBeLessThanOrEqual(12);
                        expect(
                            cover!.x + cover!.width - target!.x - target!.width,
                        ).toBeGreaterThanOrEqual(0);
                        expect(
                            cover!.x + cover!.width - target!.x - target!.width,
                        ).toBeLessThanOrEqual(12);
                        expect(target!.y + target!.height).toBeLessThanOrEqual(
                            cover!.y + cover!.height,
                        );
                    }
                }

                // Reach the first edit link using real sequential keyboard input.
                await page
                    .getByRole('searchbox', { name: 'Search name or city' })
                    .focus();
                for (let step = 0; step < 10; step++) {
                    await page.keyboard.press('Tab');
                    if (
                        await actions
                            .first()
                            .evaluate((el) => el === document.activeElement)
                    )
                        break;
                }
                await expect(actions.first()).toBeFocused();
                await expect(actions.first()).toHaveCSS(
                    'outline-style',
                    'solid',
                );
                expect(
                    await actions
                        .first()
                        .evaluate((el) =>
                            parseFloat(getComputedStyle(el).outlineWidth),
                        ),
                ).toBeGreaterThanOrEqual(2);
                await expect(page.getByRole('tooltip')).toHaveText(
                    `Edit ${visualRestaurants[0].name}`,
                );
                await page.keyboard.press('Escape');
                await expect(page.getByRole('tooltip')).toHaveCount(0);
                await actions.first().hover();
                await expect(page.getByRole('tooltip')).toHaveText(
                    `Edit ${visualRestaurants[0].name}`,
                );

                const editUrl = '/admin/restaurants/41/edit';
                await page.route(`**${editUrl}`, (route) =>
                    route.fulfill({
                        headers: { 'X-Inertia': 'true' },
                        json: {
                            component: 'admin/restaurants/edit',
                            props: {
                                restaurant: {
                                    ...visualRestaurants[0],
                                    province: '',
                                    address: '',
                                    description: '',
                                    restaurant_category_id: null,
                                    cuisine_ids: [],
                                    classification: {
                                        category: null,
                                        cuisines: [],
                                    },
                                    photos: [],
                                },
                                cuisines: [],
                                restaurantCategories: [],
                                errors: {},
                                auth: { user: null, canSavePlaces: false },
                                name: 'HalalSpot',
                            },
                            url: editUrl,
                            version: null,
                            clearHistory: false,
                            encryptHistory: false,
                        },
                    }),
                );
                await page.keyboard.press('Enter');
                await expect(page).toHaveURL(editUrl);
                await expect(
                    page.getByRole('heading', {
                        name: 'Edit restaurant draft',
                        exact: true,
                    }),
                ).toBeVisible();
                await expect(page.getByLabel('Restaurant name')).toHaveValue(
                    visualRestaurants[0].name,
                );
                await expect(
                    page
                        .getByRole('navigation', {
                            name: desktop
                                ? 'Admin navigation'
                                : 'Admin mobile navigation',
                            exact: true,
                        })
                        .getByRole('link', {
                            name: desktop
                                ? 'Restaurant directory'
                                : 'Restaurants',
                            exact: true,
                        }),
                ).toHaveAttribute('aria-current', 'page');
            });
        }

        test('missing and failed photos retain accessible fallbacks in cards and the table', async ({
            page,
        }) => {
            const results = await mockVisualDirectory(page);
            for (const width of [390, 1440]) {
                await page.setViewportSize({ width, height: 1000 });
                const items =
                    width < 1280
                        ? results.getByRole('listitem')
                        : results
                              .getByRole('row')
                              .filter({ has: page.getByRole('cell') });
                await expect(
                    items.nth(1).getByRole('img', {
                        name: 'No photo uploaded',
                        exact: true,
                    }),
                ).toBeVisible();
                await expect(
                    items.nth(2).getByRole('img', {
                        name: 'Photo unavailable',
                        exact: true,
                    }),
                ).toBeVisible();
                const fallback = await items
                    .nth(2)
                    .getByRole('img', { name: 'Photo unavailable' })
                    .locator('..')
                    .boundingBox();
                expect(fallback!.width / fallback!.height).toBeCloseTo(
                    width < 1280 ? 1.6 : 1,
                    2,
                );
            }
        });
    });
}

for (const appearance of ['light', 'dark'] as const) {
    for (const width of [1280, 1440]) {
        test(`compact desktop photos and cover fallbacks at ${width}px in ${appearance} mode`, async ({
            page,
        }) => {
            await page.addInitScript((mode) => {
                localStorage.setItem('appearance', mode);
            }, appearance);
            await page.setViewportSize({ width, height: 1000 });
            const results = await mockVisualDirectory(page);
            const table = results.getByRole('table', {
                name: 'Restaurants',
                exact: true,
            });
            const rows = table
                .getByRole('row')
                .filter({ has: page.getByRole('cell') });
            const photo = rows.first().getByRole('img', {
                name: `Cover photo of ${visualRestaurants[0].name}`,
                exact: true,
            });
            await expect(photo).toBeVisible();
            await expect(photo).toHaveAttribute('loading', 'lazy');
            await expect(photo).toHaveCSS('object-fit', 'cover');
            await expect
                .poll(() =>
                    photo.evaluate(
                        (img) => (img as HTMLImageElement).naturalWidth,
                    ),
                )
                .toBe(800);
            await expect(
                rows.nth(1).getByRole('img', {
                    name: 'No photo uploaded',
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                rows.nth(2).getByRole('img', {
                    name: 'Photo unavailable',
                    exact: true,
                }),
            ).toBeVisible();

            // Successful, missing and failed photos must reserve the same space.
            for (let index = 0; index < visualRestaurants.length; index++) {
                const frame = rows.nth(index).getByRole('img').locator('..');
                await expect(frame).toHaveCSS('width', '48px');
                await expect(frame).toHaveCSS('height', '48px');
            }
            await expect(photo).toHaveCSS('width', '48px');
            await expect(photo).toHaveCSS('height', '48px');

            // Compact sizing belongs to the table, including after a resize.
            await page.setViewportSize({ width: 390, height: 1000 });
            const cards = results.getByRole('listitem');
            await expect(cards).toHaveCount(4);
            await expect(results.getByRole('table')).toHaveCount(0);
            for (let index = 0; index < visualRestaurants.length; index++) {
                const frame = await cards
                    .nth(index)
                    .getByRole('img')
                    .locator('..')
                    .boundingBox();
                const card = await cards.nth(index).boundingBox();
                expect(frame!.width).toBeCloseTo(card!.width - 2, 0);
                expect(frame!.width / frame!.height).toBeCloseTo(1.6, 2);
            }
            await page.setViewportSize({ width, height: 1000 });
            await expect(photo).toHaveCSS('width', '48px');
            await expect(photo).toHaveCSS('height', '48px');
        });
    }
}

for (const appearance of ['light', 'dark'] as const) {
    test.describe(`desktop directory interactions in ${appearance} mode`, () => {
        test.use({ viewport: { width: 1440, height: 1000 } });

        test.beforeEach(async ({ page }) => {
            await page.addInitScript((mode) => {
                localStorage.setItem('appearance', mode);
            }, appearance);
        });

        test('automatic desktop search and publication filters synchronize statistics', async ({
            page,
        }) => {
            const mock = await mockDirectory(page);
            const results = page.getByRole('region', {
                name: 'Restaurant directory results',
            });
            const table = results.getByRole('table', {
                name: 'Restaurants',
                exact: true,
            });
            const rows = table
                .getByRole('row')
                .filter({ has: page.getByRole('cell') });
            const statistics = page.getByRole('region', {
                name: 'Restaurant directory statistics',
            });
            const search = page.getByRole('searchbox', {
                name: 'Search name or city',
            });
            const status = page.getByLabel('Publication status');
            const feedback = page
                .getByRole('search', { name: 'Filter restaurant directory' })
                .getByRole('status');

            await expect(rows).toHaveCount(15);
            await search.pressSequentially('Crescent', { delay: 50 });
            expect(mock.requests).toHaveLength(0);
            await expect.poll(() => mock.requests.length).toBe(1);
            expect(mock.requests[0].searchParams.get('search')).toBe(
                'Crescent',
            );
            await expect(rows).toHaveCount(2);
            await expect(feedback).toHaveText('2 results');
            await expect(search).toBeFocused();

            await status.selectOption('draft');
            await expect(rows).toHaveCount(1);
            await expect(
                rows.first().getByText('Crescent Restaurant', { exact: true }),
            ).toBeVisible();
            await expect(
                statistics.getByRole('button', { name: /^Private drafts/ }),
            ).toHaveAttribute('aria-pressed', 'true');

            await status.selectOption('published');
            await expect(rows).toHaveCount(1);
            await expect(
                rows.first().getByText('Crescent Kitchen', { exact: true }),
            ).toBeVisible();
            await expect(
                rows.getByRole('link', { name: /^Edit / }),
            ).toHaveCount(0);
            await expect(
                statistics.getByRole('button', { name: /^Published/ }),
            ).toHaveAttribute('aria-pressed', 'true');
            await expect(
                statistics.getByRole('button', { pressed: true }),
            ).toHaveCount(1);

            await statistics.getByRole('button', { name: /^Archived/ }).click();
            await expect(status).toHaveValue('archived');
            await expect(
                page.getByRole('heading', {
                    name: 'No restaurants found',
                    exact: true,
                }),
            ).toBeVisible();
            await expect(feedback).toHaveText('0 results');

            await statistics
                .getByRole('button', { name: /^Total restaurants/ })
                .click();
            await expect(rows).toHaveCount(2);
            await expect(status).toHaveValue('');
            await expect(search).toHaveValue('Crescent');
            for (const [label, count] of [
                ['Total restaurants', '17'],
                ['Private drafts', '16'],
                ['Published', '1'],
                ['Archived', '0'],
            ]) {
                await expect(
                    statistics
                        .getByRole('button', { name: new RegExp(`^${label}`) })
                        .getByText(count, { exact: true }),
                ).toBeVisible();
            }
            expect(
                mock.requests.map((url) => [
                    url.searchParams.get('search'),
                    url.searchParams.get('status') || null,
                ]),
            ).toEqual([
                ['Crescent', null],
                ['Crescent', 'draft'],
                ['Crescent', 'published'],
                ['Crescent', 'archived'],
                ['Crescent', null],
            ]);

            await page
                .getByRole('button', { name: 'Clear filters', exact: true })
                .click();
            await expect(rows).toHaveCount(15);
            await expect(search).toHaveValue('');
            await expect(feedback).toHaveText('17 results');
            await expect(
                statistics.getByRole('button', { name: /^Total restaurants/ }),
            ).toHaveAttribute('aria-pressed', 'true');
        });

        test('desktop pagination preserves filters and status changes reset the page', async ({
            page,
        }) => {
            const mock = await mockDirectory(page);
            const results = page.getByRole('region', {
                name: 'Restaurant directory results',
            });
            const rows = results
                .getByRole('table')
                .getByRole('row')
                .filter({ has: page.getByRole('cell') });
            const search = page.getByRole('searchbox', {
                name: 'Search name or city',
            });
            const status = page.getByLabel('Publication status');
            const pagination = page.getByRole('navigation', {
                name: 'Restaurant directory pagination',
            });
            const statistics = page.getByRole('region', {
                name: 'Restaurant directory statistics',
            });

            await search.fill('Iligan');
            await expect.poll(() => mock.requests.length).toBe(1);
            await expect(
                page
                    .getByRole('search', {
                        name: 'Filter restaurant directory',
                    })
                    .getByRole('status'),
            ).toHaveText('17 results');
            await status.selectOption('draft');
            await expect(
                statistics.getByRole('button', { name: /^Private drafts/ }),
            ).toHaveAttribute('aria-pressed', 'true');
            await expect(rows).toHaveCount(15);
            await pagination
                .getByRole('link', { name: 'Next', exact: true })
                .click();
            await expect(pagination).toContainText('Page 2 of 2');
            await expect(rows).toHaveCount(1);
            await expect(
                rows.first().getByText('Demo Draft 1', { exact: true }),
            ).toBeVisible();
            expect(mock.requests.at(-1)?.searchParams.get('search')).toBe(
                'Iligan',
            );
            expect(mock.requests.at(-1)?.searchParams.get('status')).toBe(
                'draft',
            );
            expect(mock.requests.at(-1)?.searchParams.get('page')).toBe('2');
            await expect(search).toHaveValue('Iligan');
            await expect(status).toHaveValue('draft');

            await pagination
                .getByRole('link', { name: 'Previous', exact: true })
                .click();
            await expect(pagination).toContainText('Page 1 of 2');
            await expect(rows).toHaveCount(15);
            await pagination
                .getByRole('link', { name: 'Next', exact: true })
                .click();
            await expect(pagination).toContainText('Page 2 of 2');
            await status.selectOption('published');
            await expect(rows).toHaveCount(1);
            await expect(
                rows.first().getByText('Crescent Kitchen', { exact: true }),
            ).toBeVisible();
            await expect(pagination).toHaveCount(0);
            await expect(
                statistics.getByRole('button', { name: /^Published/ }),
            ).toHaveAttribute('aria-pressed', 'true');
            expect(mock.requests.at(-1)?.searchParams.get('page')).toBeNull();
            expect(mock.requests.at(-1)?.searchParams.get('search')).toBe(
                'Iligan',
            );
            expect(mock.requests.at(-1)?.searchParams.get('status')).toBe(
                'published',
            );
            expect(mock.requests).toHaveLength(6);
        });

        test('resizing preserves filtered pagination without requests or duplicate accessible actions', async ({
            page,
        }) => {
            await page.clock.install({ time: new Date('2026-12-03T08:00:00') });
            const mock = await mockDirectory(page);
            await page.clock.pauseAt(new Date('2026-12-03T09:00:00'));
            const search = page.getByRole('searchbox', {
                name: 'Search name or city',
            });
            const status = page.getByLabel('Publication status');
            const pagination = page.getByRole('navigation', {
                name: 'Restaurant directory pagination',
            });
            const results = page.getByRole('region', {
                name: 'Restaurant directory results',
            });
            const statistics = page.getByRole('region', {
                name: 'Restaurant directory statistics',
            });

            await search.fill('Iligan');
            await page.clock.runFor(350);
            await expect.poll(() => mock.requests.length).toBe(1);
            await status.selectOption('draft');
            await expect.poll(() => mock.requests.length).toBe(2);
            await expect(
                statistics.getByRole('button', { name: /^Private drafts/ }),
            ).toHaveAttribute('aria-pressed', 'true');
            await pagination
                .getByRole('link', { name: 'Next', exact: true })
                .click();
            await expect(pagination).toContainText('Page 2 of 2');
            const filteredUrl = page.url();
            expect(mock.requests).toHaveLength(3);

            for (const width of [1279, 1280, 390, 1440, 768, 320]) {
                await page.setViewportSize({ width, height: 1000 });
                // Advancing beyond the debounce window detects resize-induced visits.
                await page.clock.runFor(700);
                expect(mock.requests).toHaveLength(3);
                await expect(page).toHaveURL(filteredUrl);
                await expect(search).toHaveValue('Iligan');
                await expect(status).toHaveValue('draft');
                await expect(pagination).toContainText('Page 2 of 2');
                await expect(
                    statistics.getByRole('button', { name: /^Private drafts/ }),
                ).toHaveAttribute('aria-pressed', 'true');
                await expect(results.getByRole('table')).toHaveCount(
                    width >= 1280 ? 1 : 0,
                );
                await expect(results.getByRole('listitem')).toHaveCount(
                    width < 1280 ? 1 : 0,
                );
                await expect(results.getByRole('link')).toHaveCount(1);
                await expect(
                    results.getByRole('link', {
                        name: 'Edit Demo Draft 1',
                        exact: true,
                    }),
                ).toHaveAttribute('href', '/admin/restaurants/1/edit');
                await expect(
                    page.getByRole('searchbox', {
                        name: 'Search name or city',
                    }),
                ).toHaveCount(1);
                await expect(
                    page.getByRole('combobox', { name: 'Publication status' }),
                ).toHaveCount(1);
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <=
                            window.innerWidth,
                    ),
                ).toBe(true);
            }
            await page.clock.resume();
            // Real Tab navigation must skip the hidden presentation after resizing.
            await search.focus();
            await page.keyboard.press('Tab');
            await expect(status).toBeFocused();
            await page.keyboard.press('Tab');
            await expect(
                page.getByRole('button', {
                    name: 'Clear filters',
                    exact: true,
                }),
            ).toBeFocused();
            await page.keyboard.press('Tab');
            const edit = results.getByRole('link', {
                name: 'Edit Demo Draft 1',
                exact: true,
            });
            await expect(edit).toBeFocused();
            await expect(edit).toHaveCSS('outline-style', 'solid');
            await expect(page.getByRole('tooltip')).toHaveText(
                'Edit Demo Draft 1',
            );
            await page.keyboard.press('Escape');
            await expect(page.getByRole('tooltip')).toHaveCount(0);
            await page.keyboard.press('Tab');
            await expect(
                pagination.getByRole('link', { name: 'Previous', exact: true }),
            ).toBeFocused();
            expect(mock.requests).toHaveLength(3);
        });
    });
}

for (const appearance of ['light', 'dark'] as const) {
    for (const width of [320, 390, 768]) {
        test(`an exceptionally long name grows only its own row at ${width}px in ${appearance} mode`, async ({
            page,
        }, testInfo) => {
            await page.addInitScript((mode) => {
                localStorage.setItem('appearance', mode);
            }, appearance);
            await page.setViewportSize({ width, height: 1000 });

            // Match the original spacing audit: fifteen records and one name
            // extended to the form's 255-character maximum in the first row.
            const typicalRecords = restaurants
                .slice(0, 15)
                .map((restaurant) => ({ ...restaurant }));
            const exceptionalRecords = typicalRecords.map(
                (restaurant, index) => ({
                    ...restaurant,
                    name:
                        index === 0
                            ? 'Crescent Family Restaurant serving Traditional Dishes '
                                  .repeat(5)
                                  .slice(0, 255)
                            : restaurant.name,
                }),
            );
            const results = page.getByRole('region', {
                name: 'Restaurant directory results',
            });
            const cards = results.getByRole('listitem');
            const measure = () =>
                results.getByRole('list').evaluate((grid) => ({
                    gridHeight: grid.getBoundingClientRect().height,
                    cards: Array.from(grid.children).map((card) => {
                        const { x, y, width, height, bottom } =
                            card.getBoundingClientRect();
                        return {
                            x,
                            y,
                            width,
                            height,
                            bottomWhitespace:
                                bottom -
                                card.lastElementChild!.getBoundingClientRect()
                                    .bottom,
                        };
                    }),
                }));

            await mockDirectory(page, { records: typicalRecords });
            await expect(cards).toHaveCount(15);
            await page.evaluate(() => document.fonts.ready);
            const typical = await measure();
            await mockDirectory(page, { records: exceptionalRecords });
            await expect(cards).toHaveCount(15);
            await page.evaluate(() => document.fonts.ready);
            const exceptional = await measure();

            // Keep actual geometry as an audit artifact, including on RED runs.
            const auditPath = testInfo.outputPath('grid-spacing.json');
            await writeFile(
                auditPath,
                JSON.stringify(
                    {
                        appearance,
                        width,
                        viewportHeight: 1000,
                        typical,
                        exceptional,
                    },
                    null,
                    2,
                ),
            );
            await testInfo.attach('grid-spacing', {
                path: auditPath,
                contentType: 'application/json',
            });

            const firstRowGrowth =
                exceptional.cards[0].height - typical.cards[0].height;
            expect(firstRowGrowth).toBeGreaterThan(0);
            for (let index = 2; index < exceptional.cards.length; index++) {
                expect(
                    exceptional.cards[index].height,
                    `Card ${index + 1} in an unrelated row must retain its height`,
                ).toBeCloseTo(typical.cards[index].height, 0);
                expect(
                    exceptional.cards[index].y - typical.cards[index].y,
                ).toBeCloseTo(firstRowGrowth, 0);
            }
            expect(exceptional.gridHeight - typical.gridHeight).toBeCloseTo(
                firstRowGrowth,
                0,
            );

            for (const layout of [typical, exceptional]) {
                for (let index = 0; index < layout.cards.length; index += 2) {
                    const left = layout.cards[index];
                    const right = layout.cards[index + 1];
                    expect(left.x).toBeCloseTo(layout.cards[0].x, 0);
                    if (index > 0) {
                        const previousRow = layout.cards[index - 2];
                        expect(left.y).toBeGreaterThan(
                            previousRow.y + previousRow.height,
                        );
                    }
                    if (right) {
                        expect(right.y).toBeCloseTo(left.y, 0);
                        expect(right.height).toBeCloseTo(left.height, 0);
                        expect(right.width).toBeCloseTo(left.width, 0);
                        expect(right.x).toBeGreaterThan(left.x + left.width);
                    }
                }
            }
            const heading = cards.first().getByRole('heading', {
                name: exceptionalRecords[0].name,
                exact: true,
            });
            await expect(heading).toHaveText(exceptionalRecords[0].name);
            await expect(heading).toBeVisible();
            expect(
                await heading.evaluate(
                    (element) =>
                        element.scrollHeight <= element.clientHeight &&
                        element.scrollWidth <= element.clientWidth,
                ),
            ).toBe(true);
            const headingBox = await heading.boundingBox();
            expect(headingBox!.y + headingBox!.height).toBeLessThanOrEqual(
                exceptional.cards[0].y + exceptional.cards[0].height,
            );
            for (let index = 0; index < exceptionalRecords.length; index++) {
                const fallback = cards.nth(index).getByRole('img', {
                    name: 'No photo uploaded',
                    exact: true,
                });
                await expect(fallback).toBeVisible();
                const cover = await fallback.locator('..').boundingBox();
                expect(cover!.width).toBeCloseTo(
                    exceptional.cards[index].width - 2,
                    0,
                );
                expect(cover!.width / cover!.height).toBeCloseTo(1.6, 2);
            }
            await expect(results.getByRole('table')).toHaveCount(0);
            await expect(page.locator('html')).toHaveClass(
                appearance === 'dark' ? /dark/ : /^(?!.*\bdark\b)/,
            );
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
        });
    }
}

const paginationRecords: Restaurant[] = Array.from(
    { length: 83 },
    (_, index) => ({
        id: 1000 + index,
        name: `Café & Kitchen + ${index + 1}`,
        city: 'Iligan City',
        publication_status: 'draft',
        cover_photo_url: null,
    }),
);

const paginationName = 'Restaurant directory pagination';

for (const appearance of ['light', 'dark'] as const) {
    test.describe(`UX-003 pagination in ${appearance} mode`, () => {
        test.beforeEach(async ({ page }) => {
            await page.addInitScript(
                (mode) => localStorage.setItem('appearance', mode),
                appearance,
            );
        });

        for (const width of [
            320, 390, 767, 768, 1023, 1024, 1279, 1280, 1440,
        ]) {
            test(`result ranges and responsive controls at ${width}px`, async ({
                page,
            }, testInfo) => {
                await page.setViewportSize({ width, height: 1000 });
                await mockDirectory(page, { records: paginationRecords });
                await expect(
                    page.getByText('Showing 1–15 of 83 restaurants', {
                        exact: true,
                    }),
                ).toBeVisible();
                const nav = page.getByRole('navigation', {
                    name: paginationName,
                    exact: true,
                });
                await expect(nav).toHaveCount(1);
                await expect(
                    nav.getByRole('button', { name: 'Previous', exact: true }),
                ).toBeDisabled();
                const next = nav.getByRole('link', {
                    name: 'Next',
                    exact: true,
                });
                await expect(next).toHaveCount(1);
                expect((await next.innerText()).trim()).toBe('');
                await expect(
                    nav.getByRole('link', { name: 'Previous', exact: true }),
                ).toHaveCount(0);

                if (width < 768) {
                    await expect(
                        nav.getByText('Page 1 of 6', { exact: true }),
                    ).toBeVisible();
                    await expect(
                        nav.getByRole('link', { name: /^Page \d+$/ }),
                    ).toHaveCount(0);
                    await expect(
                        nav.getByRole('button', { name: /^Page \d+$/ }),
                    ).toHaveCount(0);
                } else {
                    await expect(
                        nav.getByRole('button', {
                            name: 'Page 1',
                            exact: true,
                        }),
                    ).toHaveAttribute('aria-current', 'page');
                    await expect(
                        nav.getByRole('button', {
                            name: 'Page 1',
                            exact: true,
                        }),
                    ).toBeDisabled();
                    await expect(
                        nav.getByRole('link', { name: 'Page 2', exact: true }),
                    ).toBeVisible();
                    await expect(
                        nav.getByRole('link', { name: 'Page 6', exact: true }),
                    ).toBeVisible();
                    await expect(
                        nav.getByText('…', { exact: true }),
                    ).toBeVisible();
                    await expect(
                        nav.getByText('Page 1 of 6', { exact: true }),
                    ).toBeHidden();
                }
                const targets = await nav.getByRole('link').all();
                for (const target of targets) {
                    const box = await target.boundingBox();
                    expect(box!.width).toBeGreaterThanOrEqual(44);
                    expect(box!.height).toBeGreaterThanOrEqual(44);
                }
                await expect(
                    page.getByRole('navigation', {
                        name: 'Admin navigation',
                        exact: true,
                    }),
                ).toHaveCount(width >= 1024 ? 1 : 0);
                await expect(
                    page.getByRole('navigation', {
                        name: 'Admin mobile navigation',
                        exact: true,
                    }),
                ).toHaveCount(width < 1024 ? 1 : 0);
                await next.focus();
                await expect(next).toHaveCSS('outline-style', 'solid');
                expect(
                    await next.evaluate((element) =>
                        parseFloat(getComputedStyle(element).outlineWidth),
                    ),
                ).toBeGreaterThanOrEqual(2);
                expect(
                    await page.evaluate(
                        () =>
                            document.documentElement.scrollWidth <=
                            window.innerWidth,
                    ),
                ).toBe(true);
                await expect(page.locator('html')).toHaveClass(
                    appearance === 'dark' ? /dark/ : /^(?!.*\bdark\b)/,
                );
                await page
                    .getByText('Showing 1–15 of 83 restaurants', {
                        exact: true,
                    })
                    .locator('..')
                    .screenshot({
                        path: testInfo.outputPath('pagination.png'),
                    });
            });
        }

        test('zero results hide the footer and single-page results retain only the range', async ({
            page,
        }) => {
            await mockDirectory(page, { records: [paginationRecords[0]] });
            await expect(
                page.getByText('Showing 1–1 of 1 restaurants', { exact: true }),
            ).toBeVisible();
            await expect(
                page.getByRole('navigation', { name: paginationName }),
            ).toHaveCount(0);
            await page
                .getByLabel('Publication status')
                .selectOption('published');
            await expect(
                page.getByRole('heading', {
                    name: 'No restaurants found',
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                page.getByText(/^Showing .* restaurants$/),
            ).toHaveCount(0);
            await expect(
                page.getByRole('navigation', { name: paginationName }),
            ).toHaveCount(0);
        });

        test('numbered links preserve encoded filters, extra parameters and partial final ranges', async ({
            page,
        }) => {
            await page.setViewportSize({ width: 1024, height: 1000 });
            const initialUrl = `${directoryUrl}?search=Caf%C3%A9%20%26%20Kitchen%20%2B&status=draft&sort=name%2Basc&tag=a%26b%3Dc`;
            const mock = await mockDirectory(page, {
                records: paginationRecords,
                initialUrl,
                paginationUrl: (targetPage, url) => {
                    const target = new URL(url);
                    target.searchParams.set('page', String(targetPage));
                    return target.href;
                },
            });
            const nav = page.getByRole('navigation', { name: paginationName });
            const lastPage = nav.getByRole('link', {
                name: 'Page 6',
                exact: true,
            });
            await expect(lastPage).toBeVisible();
            const target = new URL(
                (await lastPage.getAttribute('href'))!,
                page.url(),
            );
            expect(target.searchParams.get('page')).toBe('6');
            expect(target.searchParams.get('search')).toBe('Café & Kitchen +');
            expect(target.searchParams.get('status')).toBe('draft');
            expect(target.searchParams.get('sort')).toBe('name+asc');
            expect(target.searchParams.get('tag')).toBe('a&b=c');
            await lastPage.focus();
            await page.keyboard.press('Enter');
            await expect(
                page.getByText('Showing 76–83 of 83 restaurants', {
                    exact: true,
                }),
            ).toBeVisible();
            await expect(
                nav.getByRole('button', { name: 'Next', exact: true }),
            ).toBeDisabled();
            await expect(
                nav.getByRole('button', { name: 'Page 6', exact: true }),
            ).toHaveAttribute('aria-current', 'page');
            await expect(
                page.getByRole('searchbox', { name: 'Search name or city' }),
            ).toHaveValue('Café & Kitchen +');
            await expect(page.getByLabel('Publication status')).toHaveValue(
                'draft',
            );
            expect(mock.requests).toHaveLength(1);
            expect(mock.requests[0].searchParams.get('sort')).toBe('name+asc');
            const previous = nav.getByRole('link', {
                name: 'Previous',
                exact: true,
            });
            await expect(previous).toHaveAttribute(
                'href',
                mock.requests[0].href.replace('page=6', 'page=5'),
            );

            await page.clock.install();
            const finalUrl = page.url();
            for (const width of [767, 768, 1023, 1024, 320, 1440]) {
                await page.setViewportSize({ width, height: 1000 });
                await page.clock.runFor(700);
                await expect(page).toHaveURL(finalUrl);
                await expect(
                    page.getByText('Showing 76–83 of 83 restaurants', {
                        exact: true,
                    }),
                ).toBeVisible();
                expect(mock.requests).toHaveLength(1);
            }
            await nav
                .getByRole('button', { name: 'Page 6', exact: true })
                .click({ force: true });
            await page.clock.runFor(700);
            expect(mock.requests).toHaveLength(1);
        });

        test('all numbered navigation is unavailable during debounce, requests and network errors', async ({
            page,
        }) => {
            await page.setViewportSize({ width: 1280, height: 1000 });
            await page.clock.install({ time: new Date('2026-12-03T08:00:00') });
            let releaseResponse: () => void = () => {};
            const delayed = new Promise<void>((resolve) => {
                releaseResponse = resolve;
            });
            let shouldFail = true;
            const mock = await mockDirectory(page, {
                records: paginationRecords,
                beforeResponse: async (url) => {
                    if (url.searchParams.get('search')) await delayed;
                },
                shouldFail: (url) =>
                    shouldFail && !!url.searchParams.get('search'),
            });
            await page.clock.pauseAt(new Date('2026-12-03T09:00:00'));
            const nav = page.getByRole('navigation', { name: paginationName });
            const search = page.getByRole('searchbox', {
                name: 'Search name or city',
            });
            const feedback = page
                .getByRole('search', { name: 'Filter restaurant directory' })
                .getByRole('status');
            await expect(
                nav.getByRole('link', { name: 'Page 2', exact: true }),
            ).toBeVisible();
            try {
                await search.fill('Café');
                await expect(feedback).toHaveText('Waiting to search...');
                await expect(nav.getByRole('link')).toHaveCount(0);
                await expect(
                    nav.getByRole('button', { name: 'Page 2', exact: true }),
                ).toBeDisabled();
                await page.clock.runFor(350);
                await expect.poll(() => mock.requests.length).toBe(1);
                await expect(feedback).toHaveText('Searching...');
                await expect(nav.getByRole('link')).toHaveCount(0);
                releaseResponse();
                await expect(feedback).toHaveText('Previous results');
                await expect(nav.getByRole('link')).toHaveCount(0);
                await expect(
                    nav.getByRole('button', { name: 'Next', exact: true }),
                ).toBeDisabled();
                await expect(
                    page.getByText('Showing 1–15 of 83 restaurants', {
                        exact: true,
                    }),
                ).toBeVisible();
                shouldFail = false;
                await page
                    .getByRole('button', { name: 'Retry search', exact: true })
                    .click();
                await expect.poll(() => mock.requests.length).toBe(2);
                await expect(feedback).toHaveText('83 results');
                await expect(
                    nav.getByRole('link', { name: 'Page 2', exact: true }),
                ).toBeVisible();
            } finally {
                releaseResponse();
                await page.clock.resume();
            }
        });
    });
}

for (const [current, last, expected] of [
    [1, 2, [1, 2]],
    [3, 5, [1, 2, 3, 4, 5]],
    [1, 6, [1, 2, 6]],
    [3, 6, [1, 2, 3, 4, 6]],
    [50, 100, [1, 49, 50, 51, 100]],
    [100, 100, [1, 99, 100]],
    [500000, 1000000, [1, 499999, 500000, 500001, 1000000]],
] as const) {
    test(`UX-003 bounded page numbers at ${current} of ${last}`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 768, height: 1000 });
        await mockDirectory(page, {
            pagination: {
                current_page: current,
                last_page: last,
                total: last * 15,
                from: (current - 1) * 15 + 1,
                to: current * 15,
                prev_page_url:
                    current > 1
                        ? `${directoryUrl}?status=draft&page=${current - 1}`
                        : null,
                next_page_url:
                    current < last
                        ? `${directoryUrl}?status=draft&page=${current + 1}`
                        : null,
            },
        });
        const nav = page.getByRole('navigation', { name: paginationName });
        const numbers = nav
            .getByRole('link', { name: /^Page \d+$/ })
            .or(nav.getByRole('button', { name: /^Page \d+$/ }));
        await expect(numbers).toHaveCount(expected.length);
        expect(
            await numbers.evaluateAll((items) =>
                items.map((item) =>
                    Number(
                        item.getAttribute('aria-label')!.replace('Page ', ''),
                    ),
                ),
            ),
        ).toEqual(expected);
        await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
        await expect(
            nav.getByRole('button', { name: `Page ${current}`, exact: true }),
        ).toHaveAttribute('aria-current', 'page');
        const gaps = expected
            .slice(1)
            .filter((value, index) => value - expected[index] > 1).length;
        await expect(nav.getByText('…', { exact: true })).toHaveCount(gaps);
        for (const gap of await nav.getByText('…', { exact: true }).all()) {
            expect(
                await gap.evaluate(
                    (element) =>
                        element.closest('a, button, [tabindex]') !== null,
                ),
            ).toBe(false);
        }
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= window.innerWidth,
            ),
        ).toBe(true);
    });
}

for (const template of [
    null,
    '',
    'http://[',
    'https://outside.example/admin/restaurants?page=2',
    '//outside.example/admin/restaurants?page=2',
    'javascript:alert(1)',
]) {
    test(`UX-003 rejects unavailable or unsafe numbered URL template ${String(template)}`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 1000 });
        await mockDirectory(page, {
            pagination: {
                current_page: 1,
                last_page: 6,
                total: 83,
                prev_page_url: null,
                next_page_url: template,
            },
        });
        const nav = page.getByRole('navigation', { name: paginationName });
        await expect(
            nav.getByRole('button', { name: 'Page 2', exact: true }),
        ).toBeDisabled();
        await expect(nav.getByRole('link', { name: /^Page \d+$/ })).toHaveCount(
            0,
        );
        await expect(nav.getByRole('link')).toHaveCount(0);
        await expect(
            page.getByText('Showing 1–15 of 83 restaurants', { exact: true }),
        ).toBeVisible();
    });
}

for (const prefix of ['/admin/restaurants', 'restaurants', '']) {
    test(`UX-003 relative numbered URLs modify only the page parameter using ${prefix || 'query-only'} templates`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 1000 });
        await mockDirectory(page, {
            pagination: {
                current_page: 6,
                last_page: 6,
                total: 83,
                from: 76,
                to: 83,
                prev_page_url: `${prefix}?search=Caf%C3%A9+%26+Kitchen+%2B&status=draft&extra=%26%3D%2B&page=5#results`,
                next_page_url: null,
            },
        });
        const first = page
            .getByRole('navigation', { name: paginationName })
            .getByRole('link', { name: 'Page 1', exact: true });
        await expect(first).toBeVisible();
        const target = new URL((await first.getAttribute('href'))!, page.url());
        expect(target.pathname).toBe(directoryUrl);
        expect(target.hash).toBe('#results');
        expect([...target.searchParams]).toEqual([
            ['search', 'Café & Kitchen +'],
            ['status', 'draft'],
            ['extra', '&=+'],
            ['page', '1'],
        ]);
    });
}

test('UX-003 sidebar has one restaurant entry, active routes and preserved workspace exits', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await mockDirectory(page, {
        initialUrl: `${directoryUrl}?search=Crescent&status=draft`,
    });
    const sidebar = page.locator('aside');
    await expect(
        sidebar.getByText('Coming later', { exact: true }),
    ).toHaveCount(0);
    await expect(sidebar.getByText('Soon', { exact: true })).toHaveCount(0);
    await expect(sidebar.getByText('Restaurants', { exact: true })).toHaveCount(
        0,
    );
    const navigation = page.getByRole('navigation', {
        name: 'Admin navigation',
        exact: true,
    });
    await expect(navigation.getByRole('link')).toHaveCount(3);
    await expect(
        navigation.getByRole('link', { name: 'Overview', exact: true }),
    ).toHaveAttribute('href', '/admin');
    await expect(
        navigation.getByRole('link', { name: 'User directory', exact: true }),
    ).toHaveAttribute('href', '/admin/users');
    await expect(
        navigation.getByRole('link', {
            name: 'Restaurant directory',
            exact: true,
        }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
        sidebar.getByText('Protected admin workspace', { exact: true }),
    ).toBeVisible();
    await expect(
        sidebar.getByRole('link', {
            name: 'Go to User Dashboard',
            exact: true,
        }),
    ).toHaveAttribute('href', '/dashboard');
    const explore = sidebar.getByRole('link', {
        name: 'Visit HalalSpot',
        exact: true,
    });
    await expect(explore).toHaveAttribute('href', '/');
    await expect(explore).toHaveCSS('min-height', '44px');

    await page.route('**/admin/restaurants/create', (route) =>
        route.fulfill({
            headers: { 'X-Inertia': 'true' },
            json: {
                component: 'admin/restaurants/create',
                props: {
                    provinces: [],
                    cuisines: [],
                    restaurantCategories: [],
                    errors: {},
                    auth: { user: null, canSavePlaces: false },
                    name: 'HalalSpot',
                },
                url: '/admin/restaurants/create',
                version: null,
                clearHistory: false,
                encryptHistory: false,
            },
        }),
    );
    await page
        .getByRole('link', { name: 'Create restaurant', exact: true })
        .click();
    await expect(
        page.getByRole('heading', { name: 'Create restaurant', exact: true }),
    ).toBeVisible();
    await expect(
        navigation.getByRole('link', {
            name: 'Restaurant directory',
            exact: true,
        }),
    ).toHaveAttribute('aria-current', 'page');
    await page.setViewportSize({ width: 1023, height: 1000 });
    await expect(navigation).toHaveCount(0);
    const mobile = page.getByRole('navigation', {
        name: 'Admin mobile navigation',
        exact: true,
    });
    await expect(
        mobile.getByRole('link', { name: 'Restaurants', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(mobile.getByRole('link')).toHaveCount(4);
    await expect(
        page.getByRole('button', { name: /Open.*navigation|Open.*menu/i }),
    ).toHaveCount(0);
});

for (const appearance of ['light', 'dark'] as const) {
    test(`UX-003 very large page counts keep mobile arrows aligned in ${appearance} mode`, async ({
        page,
    }) => {
        await page.addInitScript(
            (mode) => localStorage.setItem('appearance', mode),
            appearance,
        );
        const current = 500000000000;
        const last = 1000000000000;
        const mock = await mockDirectory(page, {
            pagination: {
                current_page: current,
                last_page: last,
                total: last * 15,
                from: (current - 1) * 15 + 1,
                to: current * 15,
                prev_page_url: `${directoryUrl}?page=${current - 1}`,
                next_page_url: `${directoryUrl}?page=${current + 1}`,
            },
        });
        const nav = page.getByRole('navigation', { name: paginationName });
        for (const width of [320, 390, 767, 768, 1024]) {
            await page.setViewportSize({ width, height: 1000 });
            if (width < 768) {
                await expect(
                    nav.getByText(
                        `Page ${current.toLocaleString('en-US')} of ${last.toLocaleString('en-US')}`,
                        { exact: true },
                    ),
                ).toBeVisible();
                const previous = await nav
                    .getByRole('link', { name: 'Previous', exact: true })
                    .boundingBox();
                const next = await nav
                    .getByRole('link', { name: 'Next', exact: true })
                    .boundingBox();
                expect(previous!.y).toBeCloseTo(next!.y, 0);
                await expect(
                    nav.getByRole('link', { name: /^Page \d+$/ }),
                ).toHaveCount(0);
            } else {
                await expect(
                    nav.getByRole('button', {
                        name: `Page ${current}`,
                        exact: true,
                    }),
                ).toHaveAttribute('aria-current', 'page');
                await expect(
                    nav.getByRole('link', { name: /^Page \d+$/ }),
                ).toHaveCount(4);
            }
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth,
                ),
            ).toBe(true);
        }
        expect(mock.requests).toHaveLength(0);
    });
}

test('UX-003 falls back to a valid previous URL when the next URL is unsafe', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 1000 });
    const previous = '?search=Caf%C3%A9&status=draft&extra=keep%2Bme&page=2';
    await mockDirectory(page, {
        pagination: {
            current_page: 3,
            last_page: 6,
            total: 83,
            from: 31,
            to: 45,
            prev_page_url: previous,
            next_page_url: 'https://outside.example/admin/restaurants?page=4',
        },
    });
    const nav = page.getByRole('navigation', { name: paginationName });
    await expect(
        nav.getByRole('link', { name: 'Previous', exact: true }),
    ).toHaveAttribute('href', previous);
    await expect(
        nav.getByRole('button', { name: 'Next', exact: true }),
    ).toBeDisabled();
    const link = nav.getByRole('link', { name: 'Page 4', exact: true });
    await expect(link).toBeVisible();
    const target = new URL((await link.getAttribute('href'))!, page.url());
    expect(target.pathname).toBe(directoryUrl);
    expect([...target.searchParams]).toEqual([
        ['search', 'Café'],
        ['status', 'draft'],
        ['extra', 'keep+me'],
        ['page', '4'],
    ]);
});

test('UX-003 rejects same-origin blob URLs for all pagination destinations', async ({
    page,
    baseURL,
}) => {
    await page.setViewportSize({ width: 1280, height: 1000 });
    const origin = new URL(baseURL!).origin;
    const blobUrl = `blob:${origin}/00000000-0000-4000-8000-000000000000`;
    // Blob URLs inherit an origin, so an origin check alone is insufficient.
    expect(new URL(blobUrl).origin).toBe(origin);
    const mock = await mockDirectory(page, {
        pagination: {
            current_page: 3,
            last_page: 6,
            total: 83,
            from: 31,
            to: 45,
            prev_page_url: blobUrl,
            next_page_url: blobUrl,
        },
    });
    const nav = page.getByRole('navigation', { name: paginationName });
    await expect(nav.getByRole('link')).toHaveCount(0);
    for (const label of [
        'Previous',
        'Next',
        'Page 1',
        'Page 2',
        'Page 3',
        'Page 4',
        'Page 6',
    ]) {
        await expect(
            nav.getByRole('button', { name: label, exact: true }),
        ).toBeDisabled();
    }
    await expect(
        page.getByText('Showing 31–45 of 83 restaurants', { exact: true }),
    ).toBeVisible();
    expect(mock.requests).toHaveLength(0);
});

for (const appearance of ['light', 'dark'] as const) {
    for (const width of [320, 768, 1280]) {
        test(`UAT-F01 explicit publication actions in ${appearance} at ${width}px`, async ({
            page,
        }, testInfo) => {
            await page.addInitScript(
                (mode) => localStorage.setItem('appearance', mode),
                appearance,
            );
            await page.setViewportSize({ width, height: 1000 });
            const records: Restaurant[] = [
                'draft',
                'published',
                'archived',
            ].map((status, index) => ({
                id: index + 100,
                name: `Navigation ${status}`,
                city: 'City of Iligan',
                publication_status: status as PublicationStatus,
                publication_url: `/admin/restaurants/${index + 100}/publication`,
                cover_photo_url: null,
            }));
            records.push({
                id: 200,
                name: 'Restricted publication',
                city: 'City of Iligan',
                publication_status: 'draft',
                publication_url: null,
                cover_photo_url: null,
            });
            await mockDirectory(page, { records });
            for (const restaurant of records.slice(0, 3)) {
                const action = page.getByRole('link', {
                    name: `Review publication for ${restaurant.name}`,
                    exact: true,
                });
                await expect(action).toBeVisible();
                await expect(action).toHaveAttribute(
                    'href',
                    restaurant.publication_url!,
                );
                await expect(action).toContainText('Review publication');
                await expect(action).toHaveCSS('min-height', '44px');
            }
            await page.screenshot({
                path: testInfo.outputPath('directory-publication-action.png'),
                fullPage: true,
            });
            await expect(
                page.getByRole('link', {
                    name: 'Review publication for Restricted publication',
                    exact: true,
                }),
            ).toHaveCount(0);
            await expect(
                page.getByRole('link', {
                    name: 'Edit Navigation published',
                    exact: true,
                }),
            ).toHaveCount(0);
            await expect(
                page.getByRole('link', {
                    name: 'Edit Navigation archived',
                    exact: true,
                }),
            ).toHaveCount(0);
            expect(
                await page.evaluate(
                    () => document.documentElement.scrollWidth <= innerWidth,
                ),
            ).toBe(true);
        });
    }
}

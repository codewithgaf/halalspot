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

type DirectoryMockOptions = {
    beforeResponse?: (url: URL) => Promise<void>;
    shouldFail?: (url: URL) => boolean;
};

async function mockDirectory(page: Page, options: DirectoryMockOptions = {}) {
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
            pagination.getByText('Next', {
                exact: true,
            }),
        ).toHaveAttribute('aria-disabled', 'true');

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

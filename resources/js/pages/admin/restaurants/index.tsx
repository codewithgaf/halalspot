import { Link, Head, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
    RestaurantDirectoryProps,
    RestaurantFilterPhase,
    RestaurantPublicationStatus,
} from '@/components/admin/restaurants/types';
import { RestaurantStats } from '@/components/admin/restaurants/restaurant-stats';
import { RestaurantList } from '@/components/admin/restaurants/restaurant-list';
import { RestaurantFilters } from '@/components/admin/restaurants/restaurant-filters';
import { RestaurantPagination } from '@/components/admin/restaurants/restaurant-pagination';

const SEARCH_DEBOUNCE_MS = 350;

export default function RestaurantDirectory({
    restaurants,
    filters,
    stats,
    canReviewReports = false,
}: RestaurantDirectoryProps) {
    const [search, setSearch] = useState(filters.search);

    const [status, setStatus] = useState<RestaurantPublicationStatus | null>(
        filters.status,
    );
    const [filterPhase, setFilterPhase] =
        useState<RestaurantFilterPhase>('idle');

    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const activeRequest = useRef<{ cancel: () => void } | null>(null);

    const requestSequence = useRef(0);

    useEffect(() => {
        setSearch(filters.search);
        setStatus(filters.status);
    }, [filters.search, filters.status]);

    useEffect(() => {
        return () => {
            if (searchTimer.current !== null) {
                clearTimeout(searchTimer.current);
                searchTimer.current = null;
            }

            requestSequence.current += 1;

            const request = activeRequest.current;

            activeRequest.current = null;

            request?.cancel();
        };
    }, []);

    function cancelPendingSearch() {
        if (searchTimer.current !== null) {
            clearTimeout(searchTimer.current);
            searchTimer.current = null;
        }
    }

    function cancelActiveRequest() {
        const request = activeRequest.current;

        activeRequest.current = null;

        request?.cancel();
    }

    function applyFilters(
        nextSearch: string,
        nextStatus: RestaurantPublicationStatus | null,
        force = false,
    ) {
        cancelPendingSearch();

        const normalizedSearch = nextSearch.trim();

        const hadActiveRequest = activeRequest.current !== null;

        if (
            !force &&
            !hadActiveRequest &&
            filters.search === normalizedSearch &&
            filters.status === nextStatus &&
            restaurants.current_page === 1
        ) {
            setFilterPhase('idle');

            return;
        }

        const requestId = ++requestSequence.current;

        cancelActiveRequest();

        setFilterPhase('loading');

        router.get(
            '/admin/restaurants',
            {
                search: normalizedSearch,
                status: nextStatus ?? '',
            },
            {
                replace: true,
                preserveScroll: true,
                preserveState: true,

                onCancelToken: (cancelToken) => {
                    if (requestSequence.current === requestId) {
                        activeRequest.current = cancelToken;
                    } else {
                        cancelToken.cancel();
                    }
                },

                onNetworkError: () => {
                    if (requestSequence.current === requestId) {
                        setFilterPhase('error');
                    }

                    return false;
                },

                onFinish: () => {
                    if (requestSequence.current === requestId) {
                        activeRequest.current = null;

                        setFilterPhase((currentPhase) =>
                            currentPhase === 'error' ? 'error' : 'idle',
                        );
                    }
                },
            },
        );
    }

    function handleSearchChange(nextSearch: string) {
        setSearch(nextSearch);

        cancelPendingSearch();

        requestSequence.current += 1;

        cancelActiveRequest();

        setFilterPhase('debouncing');

        searchTimer.current = setTimeout(() => {
            searchTimer.current = null;

            applyFilters(nextSearch, status);
        }, SEARCH_DEBOUNCE_MS);
    }

    function handleStatusChange(
        nextStatus: RestaurantPublicationStatus | null,
    ) {
        setStatus(nextStatus);

        applyFilters(search, nextStatus);
    }

    function clearFilters() {
        setSearch('');
        setStatus(null);

        applyFilters('', null);
    }

    function retryFilters() {
        applyFilters(search, status, true);
    }

    return (
        <>
            <Head title="Admin · Restaurant Directory" />

            <div className="space-y-6">
                <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase dark:text-emerald-400">
                            Administration / Restaurants
                        </p>

                        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
                            Restaurant directory
                        </h1>

                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                            Manage restaurant listings and private drafts.
                        </p>
                    </div>

                    <Link
                        href="/admin/restaurants/create"
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-emerald-700 px-5 text-sm font-bold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 sm:self-auto"
                    >
                        <Plus className="size-4" aria-hidden="true" />
                        Create restaurant
                    </Link>
                </header>

                <nav
                    aria-label="Restaurant trust management"
                    className="flex flex-wrap gap-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
                >
                    <Link
                        href="/admin/halal-attention"
                        className="inline-flex min-h-11 items-center underline"
                    >
                        Evidence attention and renewals
                    </Link>
                    {canReviewReports && (
                        <Link
                            href="/admin/halal-reports"
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Private halal reports
                        </Link>
                    )}
                </nav>

                <RestaurantStats
                    stats={stats}
                    activeStatus={filters.status}
                    onStatusChange={handleStatusChange}
                />

                <RestaurantFilters
                    search={search}
                    status={status}
                    total={restaurants.total}
                    phase={filterPhase}
                    onSearchChange={handleSearchChange}
                    onStatusChange={handleStatusChange}
                    onApply={() => applyFilters(search, status)}
                    onClear={clearFilters}
                    onRetry={retryFilters}
                />

                <RestaurantList restaurants={restaurants.data} />

                <RestaurantPagination
                    restaurants={restaurants}
                    disabled={filterPhase !== 'idle'}
                />
            </div>
        </>
    );
}

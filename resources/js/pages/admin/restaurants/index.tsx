import { Link, Head, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import type {
    RestaurantDirectoryProps,
    RestaurantPublicationStatus,
} from '@/components/admin/restaurants/types';
import { RestaurantStats } from '@/components/admin/restaurants/restaurant-stats';
import { RestaurantList } from '@/components/admin/restaurants/restaurant-list';
import { RestaurantFilters } from '@/components/admin/restaurants/restaurant-filters';
import { RestaurantPagination } from '@/components/admin/restaurants/restaurant-pagination';

export default function RestaurantDirectory({
    restaurants,
    filters,
    stats,
}: RestaurantDirectoryProps) {
    function handleStatusChange(status: RestaurantPublicationStatus | null) {
        if (filters.status === status && restaurants.current_page === 1) {
            return;
        }

        router.get(
            '/admin/restaurants',
            {
                search: filters.search,
                status: status ?? '',
            },
            {
                replace: true,
                preserveScroll: true,
                preserveState: true,
            },
        );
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

                <RestaurantStats
                    stats={stats}
                    activeStatus={filters.status}
                    onStatusChange={handleStatusChange}
                />

                <RestaurantFilters filters={filters} />
                <RestaurantList restaurants={restaurants.data} />
                <RestaurantPagination restaurants={restaurants} />
            </div>
        </>
    );
}

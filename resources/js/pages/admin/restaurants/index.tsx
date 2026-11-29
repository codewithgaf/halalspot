import { Head } from '@inertiajs/react';
import type { RestaurantDirectoryProps } from '@/components/admin/restaurants/types';
import { RestaurantStats } from '@/components/admin/restaurants/restaurant-stats';
import { RestaurantList } from '@/components/admin/restaurants/restaurant-list';
import { RestaurantFilters } from '@/components/admin/restaurants/restaurant-filters';
import { RestaurantPagination } from '@/components/admin/restaurants/restaurant-pagination';

export default function RestaurantDirectory({
    restaurants,
    filters,
    stats,
}: RestaurantDirectoryProps) {
    return (
        <>
            <Head title="Admin · Restaurant Directory" />

            <div className="space-y-6">
                <header>
                    <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase dark:text-emerald-400">
                        Administration / Restaurants
                    </p>

                    <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
                        Restaurant directory
                    </h1>

                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                        Manage restaurant listings and private drafts.
                    </p>
                </header>

                <RestaurantStats stats={stats} />
                <RestaurantFilters filters={filters} />
                <RestaurantList restaurants={restaurants.data} />
                <RestaurantPagination restaurants={restaurants} />
            </div>
        </>
    );
}

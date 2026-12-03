import { Store } from 'lucide-react';
import type { DirectoryRestaurant } from './types';
import { RestaurantCards } from './restaurant-cards';
import { RestaurantTable } from './restaurant-table';

type Props = {
    restaurants: DirectoryRestaurant[];
};

export function RestaurantList({ restaurants }: Props) {
    if (restaurants.length === 0) {
        return (
            <section
                role="status"
                className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-white/15 dark:bg-[#17241f]"
            >
                <Store
                    aria-hidden="true"
                    className="mx-auto size-10 text-slate-400"
                />

                <h2 className="mt-4 text-lg font-bold">No restaurants found</h2>

                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Try adjusting your search or publication status filters.
                </p>
            </section>
        );
    }

    return (
        <section aria-label="Restaurant directory results">
            <div className="hidden xl:block">
                <RestaurantTable restaurants={restaurants} />
            </div>
            <div className="xl:hidden">
                <RestaurantCards restaurants={restaurants} />
            </div>
        </section>
    );
}

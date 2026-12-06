import { Link } from '@inertiajs/react';
import type { DirectoryRestaurant } from './types';

export function RestaurantPublicationAction({
    restaurant,
}: {
    restaurant: DirectoryRestaurant;
}) {
    if (!restaurant.publication_url) return null;

    return (
        <Link
            href={restaurant.publication_url}
            aria-label={`Review publication for ${restaurant.name}`}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-emerald-600/25 px-3 py-2 text-center text-xs font-semibold text-emerald-700 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-emerald-400/30 dark:text-emerald-400 dark:hover:bg-emerald-950"
        >
            Review publication
        </Link>
    );
}

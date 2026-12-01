import { MapPin, Store } from 'lucide-react';
import type { DirectoryRestaurant, RestaurantPublicationStatus } from './types';
import { RestaurantPhotoThumbnail } from './restaurant-photo-thumbnail';
import { Link } from '@inertiajs/react';

type Props = {
    restaurants: DirectoryRestaurant[];
};

const statusStyles: Record<RestaurantPublicationStatus, string> = {
    draft: 'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300',
    published:
        'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300',
    archived:
        'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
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
            <ul className="space-y-3">
                {restaurants.map((restaurant) => (
                    <li
                        key={restaurant.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-[#17241f]"
                    >
                        <div className="flex items-start gap-4 sm:items-center">
                            <RestaurantPhotoThumbnail
                                src={restaurant.cover_photo_url}
                                restaurantName={restaurant.name}
                            />

                            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                    <h2 className="wrap-break-words text-base font-bold text-slate-900 dark:text-white">
                                        {restaurant.name}
                                    </h2>

                                    <p className="mt-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                                        <MapPin
                                            className="size-4 shrink-0"
                                            aria-hidden="true"
                                        />
                                        {restaurant.city ||
                                            'City not specified'}
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <span
                                        className={`inline-flex w-fit items-center rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${statusStyles[restaurant.publication_status]}`}
                                    >
                                        {restaurant.publication_status}
                                    </span>

                                    {restaurant.publication_status ===
                                        'draft' && (
                                        <Link
                                            href={`/admin/restaurants/${restaurant.id}/edit`}
                                            aria-label={`Edit ${restaurant.name}`}
                                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
                                        >
                                            Edit draft
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

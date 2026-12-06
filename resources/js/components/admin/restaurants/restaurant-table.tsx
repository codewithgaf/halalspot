import { RestaurantPublicationAction } from './restaurant-publication-action';
import { RestaurantHalalStatus } from './restaurant-halal-status';
import { Link } from '@inertiajs/react';
import { MapPin } from 'lucide-react';
import { RestaurantPhotoThumbnail } from './restaurant-photo-thumbnail';
import { RestaurantDraftAction } from './restaurant-draft-action';
import { RestaurantPublicationStatus } from './restaurant-publication-status';
import type { DirectoryRestaurant } from './types';

type Props = {
    restaurants: DirectoryRestaurant[];
};

export function RestaurantTable({ restaurants }: Props) {
    return (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#17241f]">
            <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Restaurants</caption>

                <thead className="border-b border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5">
                    <tr>
                        <th
                            scope="col"
                            className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300"
                        >
                            Restaurant
                        </th>

                        <th
                            scope="col"
                            className="w-44 px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-300"
                        >
                            Publication status
                        </th>

                        <th
                            scope="col"
                            className="w-56 px-4 py-3 text-right text-xs font-semibold text-slate-600 dark:text-slate-300"
                        >
                            Actions
                        </th>
                    </tr>
                </thead>

                <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {restaurants.map((restaurant) => (
                        <tr
                            key={restaurant.id}
                            className="transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                        >
                            <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                    <RestaurantPhotoThumbnail
                                        src={restaurant.cover_photo_url}
                                        restaurantName={restaurant.name}
                                        variant="compact"
                                    />

                                    <div className="min-w-0">
                                        <p className="font-semibold wrap-anywhere text-slate-900 dark:text-white">
                                            {restaurant.publication_url ? (
                                                <Link
                                                    href={
                                                        restaurant.publication_url
                                                    }
                                                    className="underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-500"
                                                >
                                                    {restaurant.name}
                                                </Link>
                                            ) : (
                                                restaurant.name
                                            )}
                                        </p>

                                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                            <MapPin
                                                className="size-3.5 shrink-0"
                                                aria-hidden="true"
                                            />

                                            <span className="wrap-anywhere">
                                                {restaurant.city ||
                                                    'City not specified'}
                                            </span>
                                        </p>
                                    </div>
                                </div>
                            </td>

                            <td className="px-4 py-3">
                                <RestaurantPublicationStatus
                                    status={restaurant.publication_status}
                                />
                                {restaurant.effective_halal_status && (
                                    <RestaurantHalalStatus
                                        status={
                                            restaurant.effective_halal_status
                                        }
                                    />
                                )}
                            </td>

                            <td className="px-4 py-3 text-right">
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                    <RestaurantPublicationAction
                                        restaurant={restaurant}
                                    />
                                    <RestaurantDraftAction
                                        restaurant={restaurant}
                                    />
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

import { MapPin } from 'lucide-react';
import { RestaurantDraftAction } from './restaurant-draft-action';
import { RestaurantPhotoThumbnail } from './restaurant-photo-thumbnail';
import { RestaurantPublicationStatus } from './restaurant-publication-status';
import type { DirectoryRestaurant } from './types';

type Props = {
    restaurants: DirectoryRestaurant[];
};

export function RestaurantCards({ restaurants }: Props) {
    return (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4">
            {restaurants.map((restaurant) => (
                <li
                    key={restaurant.id}
                    className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#17241f]"
                >
                    <div className="relative">
                        <RestaurantPhotoThumbnail
                            src={restaurant.cover_photo_url}
                            restaurantName={restaurant.name}
                            variant="cover"
                        />
                        <RestaurantDraftAction
                            restaurant={restaurant}
                            className="absolute top-2 right-2"
                        />
                    </div>

                    <div className="space-y-3 p-3 sm:p-4">
                        <h2 className="text-sm font-bold wrap-anywhere text-slate-900 sm:text-base dark:text-white">
                            {restaurant.name}
                        </h2>
                        <p className="flex items-start gap-1.5 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                            <MapPin
                                className="mt-0.5 size-3.5 shrink-0"
                                aria-hidden="true"
                            />
                            <span className="min-w-0 wrap-anywhere">
                                {restaurant.city || 'City not specified'}
                            </span>
                        </p>
                        <RestaurantPublicationStatus
                            status={restaurant.publication_status}
                        />
                    </div>
                </li>
            ))}
        </ul>
    );
}

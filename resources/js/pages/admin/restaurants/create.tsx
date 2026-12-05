import type { MapPresentation } from '@/types/halalspot/directions';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { RestaurantCreateForm } from '@/components/admin/restaurants/restaurant-create-form';
import type { ClassificationOption } from '@/components/admin/restaurants/restaurant-classification-section';

type CreateRestaurantProps = {
    map?: MapPresentation | null;
    provinces: string[];
    cuisines: ClassificationOption[];
    restaurantCategories: ClassificationOption[];
};

export default function CreateRestaurant({
    map,
    provinces,
    cuisines,
    restaurantCategories,
}: CreateRestaurantProps) {
    return (
        <>
            <Head title="Admin · Create Restaurant" />

            <div className="mx-auto w-full max-w-6xl space-y-6">
                <header className="space-y-2">
                    <Link
                        href="/admin/restaurants"
                        className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-500 dark:text-emerald-400"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Back to restaurants
                    </Link>

                    <div className="space-y-1">
                        <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase dark:text-emerald-400">
                            Administration / Restaurants
                        </p>

                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                                Create restaurant
                            </h1>
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                                <LockKeyhole
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                Private draft
                            </span>
                        </div>

                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Add restaurant details, classification and photos.
                            Save your progress as a private draft.
                        </p>
                    </div>
                </header>

                <RestaurantCreateForm
                    map={map}
                    provinces={provinces}
                    cuisines={cuisines}
                    categories={restaurantCategories}
                />
            </div>
        </>
    );
}

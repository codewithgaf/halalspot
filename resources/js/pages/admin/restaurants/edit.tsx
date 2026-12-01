import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import {
    RestaurantEditForm,
    type EditableRestaurant,
} from '@/components/admin/restaurants/restaurant-edit-form';

type Props = {
    restaurant: EditableRestaurant;
};

export default function EditRestaurant({ restaurant }: Props) {
    return (
        <>
            <Head title={`Admin · Edit ${restaurant.name}`} />

            <div className="w-full max-w-4xl space-y-6">
                <header className="space-y-3">
                    <Link
                        href="/admin/restaurants"
                        className="inline-flex min-h-9 items-center gap-2 text-sm font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Back to restaurants
                    </Link>

                    <div>
                        <p className="text-xs font-bold tracking-widest text-emerald-700 uppercase dark:text-emerald-400">
                            Administration / Restaurants
                        </p>

                        <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                            Edit restaurant draft
                        </h1>

                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                            {restaurant.name}
                        </p>
                    </div>
                </header>

                <RestaurantEditForm restaurant={restaurant} />
            </div>
        </>
    );
}

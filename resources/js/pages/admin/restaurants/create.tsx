import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { RestaurantCreateForm } from '@/components/admin/restaurants/restaurant-create-form';

type CreateRestaurantProps = {
    provinces: string[];
};

export default function CreateRestaurant({ provinces }: CreateRestaurantProps) {
    return (
        <>
            <Head title="Admin · Create Restaurant" />

            <div className="w-full space-y-6">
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

                        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                            Create restaurant
                        </h1>

                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Add a new restaurant to HalalSpot.
                        </p>
                    </div>
                </header>

                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                    <LockKeyhole
                        className="mt-0.5 size-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                    />

                    <p className="text-sm text-emerald-950 dark:text-emerald-100">
                        New restaurants are saved as private drafts and will not
                        appear in public discovery until published. Halal
                        certification is managed separately.
                    </p>
                </div>

                <RestaurantCreateForm provinces={provinces} />
            </div>
        </>
    );
}

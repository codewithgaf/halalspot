import {
    RestaurantWorkspaceNavigation,
    type RestaurantWorkspaceLinks,
} from '@/components/admin/restaurants/restaurant-workspace-navigation';
import type { MapPresentation } from '@/types/halalspot/directions';
import { Head, Link } from '@inertiajs/react';
import { useRef, useState } from 'react';
import {
    RestaurantLocationConfirmation,
    type LocationConfirmationProps,
} from '@/components/admin/restaurants/restaurant-location-confirmation';
import type { ClassificationOption } from '@/components/admin/restaurants/restaurant-classification-section';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import {
    RestaurantEditForm,
    type EditableRestaurant,
} from '@/components/admin/restaurants/restaurant-edit-form';

type Props = {
    workspaceLinks?: RestaurantWorkspaceLinks;
    map?: MapPresentation | null;
    restaurant: EditableRestaurant;
    cuisines: ClassificationOption[];
    restaurantCategories: ClassificationOption[];
} & Partial<LocationConfirmationProps>;

export default function EditRestaurant(props: Props) {
    return <EditWorkspace key={props.restaurant.id} {...props} />;
}

function EditWorkspace({
    restaurant,
    cuisines,
    restaurantCategories,
    map,
    workspaceLinks,
    canConfirmLocation = false,
    locationReadiness,
    locationHistory,
}: Props) {
    const navigationBlocked = useRef(false);
    const [busy, setBusy] = useState(false);
    const [dirty, setDirty] = useState(false);
    return (
        <>
            <Head title={`Admin · Edit ${restaurant.name}`} />

            <div className="mx-auto w-full max-w-6xl space-y-6">
                <header className="space-y-3">
                    <Link
                        href="/admin/restaurants"
                        aria-disabled={busy}
                        onClick={(event) => {
                            if (navigationBlocked.current)
                                event.preventDefault();
                        }}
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

                        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                            <LockKeyhole
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            Private draft
                        </span>
                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                            Update restaurant details and classification. Your
                            changes remain private.
                        </p>
                    </div>
                </header>

                <RestaurantWorkspaceNavigation
                    links={workspaceLinks}
                    current="details"
                    busy={busy}
                    onNavigate={(event) => {
                        if (navigationBlocked.current) event.preventDefault();
                    }}
                />

                {locationReadiness && (
                    <div className="space-y-2 rounded-xl border bg-background p-4 text-sm">
                        <p>{locationReadiness.message}</p>
                        <a
                            href="#location-confirmation-heading"
                            aria-disabled={busy}
                            onClick={(event) => {
                                if (navigationBlocked.current)
                                    event.preventDefault();
                            }}
                            className="inline-flex min-h-11 items-center font-semibold text-emerald-700 underline dark:text-emerald-400"
                        >
                            Review location confirmation
                        </a>
                    </div>
                )}
                <RestaurantEditForm
                    map={map}
                    restaurant={restaurant}
                    cuisines={cuisines}
                    categories={restaurantCategories}
                    externalBusy={busy}
                    onDirtyChange={setDirty}
                    onBusyChange={(value) => {
                        navigationBlocked.current = value;
                        setBusy(value);
                    }}
                />
                {locationReadiness && locationHistory && (
                    <RestaurantLocationConfirmation
                        key={`${restaurant.id}-${restaurant.lifecycle_revision}`}
                        restaurant={restaurant}
                        canConfirmLocation={canConfirmLocation}
                        locationReadiness={locationReadiness}
                        locationHistory={locationHistory}
                        busy={busy}
                        dirty={dirty}
                        onBusyChange={(value) => {
                            navigationBlocked.current = value;
                            setBusy(value);
                        }}
                    />
                )}
            </div>
        </>
    );
}

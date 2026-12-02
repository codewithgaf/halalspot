import { Link, router, useForm } from '@inertiajs/react';
import { LockKeyhole, MapPin, Save, Store } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { RestaurantPhotoUpload } from './restaurant-photo-upload';
import { RestaurantPhotoRemove } from './restaurant-photo-remove';

export type RestaurantPhoto = {
    id: number;
    url: string;
    position: number;
    is_cover: boolean;
};

export type EditableRestaurant = {
    id: number;
    name: string;
    city: string;
    province: string | null;
    description: string | null;
    address: string | null;
    photos: RestaurantPhoto[];
};

type Props = {
    restaurant: EditableRestaurant;
};

type EditFormData = {
    name: string;
    description: string;
    address: string;
};

const inputStyles =
    'mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white';

export function RestaurantEditForm({ restaurant }: Props) {
    const form = useForm<EditFormData>({
        name: restaurant.name,
        description: restaurant.description ?? '',
        address: restaurant.address ?? '',
    });

    const [coverUpdatingId, setCoverUpdatingId] = useState<number | null>(null);

    function setCover(photoId: number) {
        if (coverUpdatingId !== null || form.processing) return;

        setCoverUpdatingId(photoId);

        router.patch(
            `/admin/restaurants/${restaurant.id}/photos/${photoId}/cover`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onFinish: () => setCoverUpdatingId(null),
            },
        );
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (form.processing) return;

        form.patch(`/admin/restaurants/${restaurant.id}`, {
            preserveScroll: true,
        });
    }

    return (
        <form
            onSubmit={submit}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-[#17241f]"
        >
            <section className="space-y-5">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                        <Store
                            className="size-5 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                        />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold">
                            Restaurant details
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Update the restaurant's information.
                        </p>
                    </div>
                </div>

                <div>
                    <label
                        htmlFor="edit-name"
                        className="text-sm font-semibold"
                    >
                        Restaurant name
                        <span className="ml-1 text-red-600">*</span>
                    </label>
                    <input
                        id="edit-name"
                        type="text"
                        required
                        maxLength={255}
                        value={form.data.name}
                        onChange={(event) => {
                            form.setData('name', event.target.value);
                            form.clearErrors('name');
                        }}
                        aria-invalid={Boolean(form.errors.name)}
                        aria-describedby={
                            form.errors.name ? 'edit-name-error' : undefined
                        }
                        className={inputStyles}
                    />
                    {form.errors.name && (
                        <p
                            id="edit-name-error"
                            role="alert"
                            className="mt-2 text-sm text-red-600"
                        >
                            {form.errors.name}
                        </p>
                    )}
                </div>

                <div>
                    <div className="flex justify-between gap-2">
                        <label
                            htmlFor="edit-description"
                            className="text-sm font-semibold"
                        >
                            Description
                        </label>
                        <span className="text-xs text-slate-500">
                            {form.data.description.length}/5000
                        </span>
                    </div>
                    <textarea
                        id="edit-description"
                        rows={4}
                        maxLength={5000}
                        value={form.data.description}
                        onChange={(event) => {
                            form.setData('description', event.target.value);
                            form.clearErrors('description');
                        }}
                        aria-invalid={Boolean(form.errors.description)}
                        aria-describedby={
                            form.errors.description
                                ? 'edit-description-error'
                                : undefined
                        }
                        className={inputStyles}
                    />
                    {form.errors.description && (
                        <p
                            id="edit-description-error"
                            role="alert"
                            className="mt-2 text-sm text-red-600"
                        >
                            {form.errors.description}
                        </p>
                    )}
                </div>

                <div>
                    <label
                        htmlFor="edit-address"
                        className="text-sm font-semibold"
                    >
                        Street address
                    </label>
                    <input
                        id="edit-address"
                        type="text"
                        maxLength={1000}
                        value={form.data.address}
                        onChange={(event) => {
                            form.setData('address', event.target.value);
                            form.clearErrors('address');
                        }}
                        aria-invalid={Boolean(form.errors.address)}
                        aria-describedby={
                            form.errors.address
                                ? 'edit-address-error'
                                : undefined
                        }
                        className={inputStyles}
                    />
                    {form.errors.address && (
                        <p
                            id="edit-address-error"
                            role="alert"
                            className="mt-2 text-sm text-red-600"
                        >
                            {form.errors.address}
                        </p>
                    )}
                </div>
            </section>

            {/* Photos */}
            <section
                aria-labelledby="existing-restaurant-photos-heading"
                className="space-y-4 border-t border-slate-200 pt-6 dark:border-white/10"
            >
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2
                            id="existing-restaurant-photos-heading"
                            className="text-lg font-bold"
                        >
                            Existing restaurant photos
                        </h2>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            Photos already saved for this restaurant.
                        </p>
                    </div>

                    <span className="text-sm text-slate-500 dark:text-slate-400">
                        {restaurant.photos.length} of 5 photos
                    </span>
                </div>

                {restaurant.photos.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                        No photos uploaded yet.
                    </p>
                ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {restaurant.photos.map((photo) => (
                            <figure
                                key={photo.id}
                                className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/15"
                            >
                                <img
                                    src={photo.url}
                                    alt={`Restaurant photo ${photo.position}`}
                                    loading="lazy"
                                    className="aspect-square w-full object-cover"
                                />

                                <figcaption className="p-3 text-xs font-semibold">
                                    {photo.is_cover
                                        ? 'Cover photo'
                                        : `Photo ${photo.position}`}
                                </figcaption>
                                {!photo.is_cover && (
                                    <div className="px-3 pb-3">
                                        <button
                                            type="button"
                                            aria-label={`Set photo ${photo.position} as cover`}
                                            disabled={
                                                coverUpdatingId !== null ||
                                                form.processing
                                            }
                                            onClick={() => setCover(photo.id)}
                                            className="min-h-11 w-full rounded-lg border border-emerald-600 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                                        >
                                            {coverUpdatingId === photo.id
                                                ? 'Updating cover...'
                                                : 'Set as cover'}
                                        </button>
                                    </div>
                                )}
                                {/* Remove must be outside the cover button. */}
                                <div className="px-3 pb-3">
                                    <RestaurantPhotoRemove
                                        restaurantId={restaurant.id}
                                        photoId={photo.id}
                                        position={photo.position}
                                    />
                                </div>
                            </figure>
                        ))}
                    </div>
                )}
                <RestaurantPhotoUpload
                    restaurantId={restaurant.id}
                    existingPhotoCount={restaurant.photos.length}
                    disabled={form.processing}
                />
            </section>

            {/* Location */}
            <section className="space-y-4 border-t border-slate-200 pt-6 dark:border-white/10">
                <div className="flex items-center gap-3">
                    <MapPin
                        className="size-5 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                    <h2 className="text-lg font-bold">Current location</h2>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
                    <p className="text-sm font-semibold">
                        {restaurant.city}
                        {restaurant.province ? `, ${restaurant.province}` : ''}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                        Location editing will be available in a future step.
                    </p>
                </div>
            </section>

            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
                <LockKeyhole
                    className="size-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                    aria-hidden="true"
                />
                <p className="text-sm text-emerald-950 dark:text-emerald-100">
                    This restaurant remains a private draft. Changes do not
                    publish the restaurant or verify its halal certification.
                </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end dark:border-white/10">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-6 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:hover:bg-white/5"
                >
                    Cancel
                </Link>

                <button
                    type="submit"
                    disabled={form.processing}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <Save className="size-4" aria-hidden="true" />
                    {form.processing ? 'Saving...' : 'Save changes'}
                </button>
            </div>
        </form>
    );
}

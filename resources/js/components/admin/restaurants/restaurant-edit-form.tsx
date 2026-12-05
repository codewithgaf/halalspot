import LocalityAutocomplete, {
    type City,
} from '@/components/locality-autocomplete';
import { Link, router, useForm } from '@inertiajs/react';
import { MapPin } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { RestaurantDetailsSection } from './restaurant-details-section';
import {
    RestaurantClassificationSection,
    type ClassificationOption,
    type PersistedClassification,
} from './restaurant-classification-section';
import { RestaurantPhotoUpload } from './restaurant-photo-upload';
import { RestaurantPhotoRemove } from './restaurant-photo-remove';
import {
    RestaurantPhotoCard,
    RestaurantPhotoCoverLabel,
    photoCoverControlStyles,
} from './restaurant-photo-card';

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
    locality_code?: string | null;
    locality?: City | null;
    latitude?: string | null;
    longitude?: string | null;
    province: string | null;
    description: string | null;
    address: string | null;
    restaurant_category_id: number | null;
    cuisine_ids: number[];
    classification: {
        category: PersistedClassification | null;
        cuisines: PersistedClassification[];
    };
    photos: RestaurantPhoto[];
};
type Props = {
    restaurant: EditableRestaurant;
    cuisines: ClassificationOption[];
    categories: ClassificationOption[];
    onBusyChange: (busy: boolean) => void;
};
type EditFormData = {
    locality_code: string | null;
    latitude: string;
    longitude: string;
    name: string;
    description: string;
    address: string;
    restaurant_category_id: number | null;
    cuisine_ids: number[];
};
const cardStyles =
    'min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]';
const inputStyles =
    'mt-2 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white';

export function RestaurantEditForm({
    restaurant,
    cuisines,
    categories,
    onBusyChange,
}: Props) {
    // Frozen for this restaurant identity. Photo/validation refreshes must neither
    // reset the user's edits nor silently rebase their omission decisions.
    const [baseline] = useState(() => ({
        category: restaurant.restaurant_category_id,
        cuisines: [...restaurant.cuisine_ids],
    }));
    const form = useForm<EditFormData>({
        locality_code: restaurant.locality_code ?? null,
        latitude: restaurant.latitude ?? '',
        longitude: restaurant.longitude ?? '',
        name: restaurant.name,
        description: restaurant.description ?? '',
        address: restaurant.address ?? '',
        restaurant_category_id: baseline.category,
        cuisine_ids: [...baseline.cuisines],
    });
    const operation = useRef<'details' | 'photo' | null>(null);
    const [pending, setPending] = useState<'details' | 'photo' | null>(null);
    const busy = pending !== null;
    const formRef = useRef<HTMLFormElement>(null);
    const focusErrorPending = useRef(false);
    const focusPhotoPending = useRef(false);
    const [submissionError, setSubmissionError] = useState('');
    const [photoError, setPhotoError] = useState('');
    const [coverUpdatingId, setCoverUpdatingId] = useState<number | null>(null);

    useEffect(() => {
        if (busy) return;
        if (focusErrorPending.current) {
            focusErrorPending.current = false;
            formRef.current
                ?.querySelector<HTMLElement>('[aria-invalid="true"]')
                ?.focus();
        } else if (focusPhotoPending.current) {
            focusPhotoPending.current = false;
            formRef.current
                ?.querySelector<HTMLElement>(
                    '[aria-labelledby="existing-restaurant-photos-heading"] button:not(:disabled), input[type="file"]:not(:disabled)',
                )
                ?.focus();
        }
    }, [busy, form.errors, restaurant.photos]);

    function beginOperation(kind: 'details' | 'photo') {
        if (operation.current !== null) return false;
        operation.current = kind;
        setPending(kind);
        onBusyChange(true);
        return true;
    }
    function beginPhoto() {
        return beginOperation('photo');
    }
    function finishOperation() {
        operation.current = null;
        setPending(null);
        onBusyChange(false);
    }
    function setCover(photoId: number) {
        if (!beginPhoto()) return;
        setCoverUpdatingId(photoId);
        setPhotoError('');
        router.patch(
            `/admin/restaurants/${restaurant.id}/photos/${photoId}/cover`,
            {},
            {
                preserveScroll: true,
                preserveState: true,
                onError: () =>
                    setPhotoError(
                        'Unable to change the cover photo. Please try again.',
                    ),
                onHttpException: () => {
                    setPhotoError(
                        'Unable to change the cover photo. Return to the directory if this draft is no longer editable.',
                    );
                    return false;
                },
                onNetworkError: () => {
                    setPhotoError(
                        'Connection interrupted. Please try changing the cover again.',
                    );
                    return false;
                },
                onFinish: () => {
                    setCoverUpdatingId(null);
                    finishOperation();
                },
            },
        );
    }
    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!beginOperation('details')) return;
        setSubmissionError('');
        form.transform(
            ({
                restaurant_category_id,
                cuisine_ids,
                locality_code,
                latitude,
                longitude,
                ...details
            }) => ({
                ...details,
                ...(locality_code !== (restaurant.locality_code ?? null)
                    ? { locality_code }
                    : {}),
                ...(latitude !== (restaurant.latitude ?? '') ||
                longitude !== (restaurant.longitude ?? '')
                    ? { latitude, longitude }
                    : {}),
                ...(restaurant_category_id === baseline.category
                    ? {}
                    : { restaurant_category_id }),
                ...(cuisine_ids.length === baseline.cuisines.length &&
                baseline.cuisines.every((id) => cuisine_ids.includes(id))
                    ? {}
                    : { cuisine_ids }),
            }),
        );
        form.patch(`/admin/restaurants/${restaurant.id}`, {
            preserveScroll: true,
            onError: () => {
                focusErrorPending.current = true;
            },
            onHttpException: (response) => {
                setSubmissionError(
                    response.status === 409 || response.status === 403
                        ? 'This draft can no longer be edited or your access has changed. Return to the restaurant directory and refresh before continuing.'
                        : 'Unable to save changes. Please try again.',
                );
                return false;
            },
            onNetworkError: () => {
                setSubmissionError(
                    'Connection interrupted. Please check your connection and try again.',
                );
                return false;
            },
            onFinish: finishOperation,
        });
    }
    const retainedCategory =
        restaurant.classification.category?.id === baseline.category
            ? restaurant.classification.category
            : null;
    const retainedCuisines = restaurant.classification.cuisines.filter(
        (option) => baseline.cuisines.includes(option.id),
    );

    return (
        <form
            ref={formRef}
            onSubmit={submit}
            aria-busy={busy}
            className="space-y-6"
        >
            <fieldset
                disabled={busy}
                className="grid min-w-0 gap-6 xl:grid-cols-2"
            >
                <RestaurantDetailsSection
                    idPrefix="edit-"
                    name={form.data.name}
                    description={form.data.description}
                    nameError={form.errors.name}
                    descriptionError={form.errors.description}
                    onNameChange={(value) => {
                        form.setData('name', value);
                        form.clearErrors('name');
                    }}
                    onDescriptionChange={(value) => {
                        form.setData('description', value);
                        form.clearErrors('description');
                    }}
                />
                <RestaurantClassificationSection
                    cuisines={cuisines}
                    categories={categories}
                    categoryId={form.data.restaurant_category_id}
                    cuisineIds={form.data.cuisine_ids}
                    retainedCategory={retainedCategory}
                    retainedCuisines={retainedCuisines}
                    categoryError={form.errors.restaurant_category_id}
                    cuisineError={Object.entries(form.errors)
                        .filter(
                            ([key]) =>
                                key === 'cuisine_ids' ||
                                key.startsWith('cuisine_ids.'),
                        )
                        .map(([, message]) => message)
                        .join(' ')}
                    onCategoryChange={(id) => {
                        form.setData('restaurant_category_id', id);
                        form.clearErrors('restaurant_category_id');
                    }}
                    onCuisinesChange={(ids) => {
                        form.setData('cuisine_ids', ids);
                        form.clearErrors('cuisine_ids');
                        for (let index = 0; index < 5; index++)
                            form.clearErrors(`cuisine_ids.${index}`);
                    }}
                />
                <section
                    aria-labelledby="edit-location-heading"
                    className={cardStyles}
                >
                    <div className="flex items-center gap-3">
                        <MapPin
                            className="size-5 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                        />
                        <h2
                            id="edit-location-heading"
                            className="text-lg font-bold"
                        >
                            Restaurant location
                        </h2>
                    </div>
                    <dl className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm dark:border-white/10 dark:bg-white/5">
                        <div>
                            <dt className="font-semibold">
                                City or municipality (read only)
                            </dt>
                            <dd className="break-words">{restaurant.city}</dd>
                        </div>
                        <div>
                            <dt className="font-semibold">
                                Province (read only)
                            </dt>
                            <dd className="break-words">
                                {restaurant.province ??
                                    'No province / independent city'}
                            </dd>
                        </div>
                    </dl>
                    <LocalityAutocomplete
                        initialCity={restaurant.locality ?? null}
                        label="Change Philippine city or municipality"
                        error={form.errors.locality_code}
                        onSelect={(city) =>
                            form.setData('locality_code', city?.code ?? null)
                        }
                        helpText="Changing locality or coordinates requires evidence and geographic reassessment. A locality selection alone is not geographic verification."
                    />
                    <div className="grid gap-4 sm:grid-cols-2">
                        {(['latitude', 'longitude'] as const).map((field) => (
                            <label
                                key={field}
                                className="block text-sm font-semibold capitalize"
                            >
                                {field}
                                <input
                                    type="number"
                                    step="any"
                                    min={field === 'latitude' ? -90 : -180}
                                    max={field === 'latitude' ? 90 : 180}
                                    value={form.data[field]}
                                    onChange={(event) =>
                                        form.setData(field, event.target.value)
                                    }
                                    aria-invalid={Boolean(form.errors[field])}
                                    className={inputStyles}
                                />
                                {form.errors[field] && (
                                    <p
                                        role="alert"
                                        className="text-sm text-red-700 dark:text-red-400"
                                    >
                                        {form.errors[field]}
                                    </p>
                                )}
                            </label>
                        ))}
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
                                className="mt-2 text-sm text-red-700 dark:text-red-400"
                            >
                                {form.errors.address}
                            </p>
                        )}
                    </div>
                </section>
                {/* Photos */}
                <section
                    aria-labelledby="existing-restaurant-photos-heading"
                    className={`${cardStyles} xl:col-span-2`}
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

                    <p className="text-sm text-slate-600 dark:text-slate-300">
                        Photo uploads, removals and cover changes are saved
                        separately from restaurant details.
                    </p>
                    {photoError && (
                        <p
                            role="alert"
                            className="text-sm text-red-700 dark:text-red-400"
                        >
                            {photoError}
                        </p>
                    )}
                    {restaurant.photos.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500 dark:border-white/15 dark:text-slate-400">
                            No photos uploaded yet.
                        </p>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            {restaurant.photos.map((photo) => (
                                <RestaurantPhotoCard
                                    key={photo.id}
                                    src={photo.url}
                                    alt={`Restaurant photo ${photo.position}`}
                                    loading="lazy"
                                    caption={`Photo ${photo.position}`}
                                    isCover={photo.is_cover}
                                    removalControl={
                                        <RestaurantPhotoRemove
                                            restaurantId={restaurant.id}
                                            photoId={photo.id}
                                            position={photo.position}
                                            isCover={photo.is_cover}
                                            photoCount={
                                                restaurant.photos.length
                                            }
                                            disabled={busy}
                                            onMutationStart={beginPhoto}
                                            onMutationFinish={finishOperation}
                                            onRemoved={() => {
                                                focusPhotoPending.current = true;
                                            }}
                                        />
                                    }
                                    coverControl={
                                        photo.is_cover ? (
                                            <span
                                                className={photoCoverControlStyles(
                                                    true,
                                                )}
                                            >
                                                <RestaurantPhotoCoverLabel
                                                    isCover
                                                />
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                aria-label={`Set photo ${photo.position} as cover`}
                                                disabled={busy}
                                                onClick={() =>
                                                    setCover(photo.id)
                                                }
                                                className={photoCoverControlStyles(
                                                    false,
                                                )}
                                            >
                                                {coverUpdatingId ===
                                                photo.id ? (
                                                    'Updating...'
                                                ) : (
                                                    <RestaurantPhotoCoverLabel
                                                        isCover={false}
                                                    />
                                                )}
                                            </button>
                                        )
                                    }
                                />
                            ))}
                        </div>
                    )}
                    <RestaurantPhotoUpload
                        restaurantId={restaurant.id}
                        existingPhotos={restaurant.photos}
                        disabled={busy}
                        onMutationStart={beginPhoto}
                        onMutationFinish={finishOperation}
                    />
                </section>
            </fieldset>
            <div className={cardStyles}>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    This restaurant remains a private draft. Changes do not
                    publish the restaurant or verify its halal certification.
                    Cancel does not undo saved photo changes.
                </p>
                {submissionError && (
                    <p
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-400"
                    >
                        {submissionError}
                    </p>
                )}
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                    <Link
                        href="/admin/restaurants"
                        aria-disabled={busy}
                        onClick={(event) => {
                            if (operation.current !== null)
                                event.preventDefault();
                        }}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-6 text-sm font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:hover:bg-white/5"
                    >
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        disabled={busy}
                        className="min-h-11 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {pending === 'details' ? 'Saving...' : 'Save changes'}
                    </button>
                </div>
            </div>
        </form>
    );
}

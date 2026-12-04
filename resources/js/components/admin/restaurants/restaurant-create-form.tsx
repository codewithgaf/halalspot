import { Link, useForm } from '@inertiajs/react';
import { MapPin, Store } from 'lucide-react';
import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
} from 'react';
import {
    RestaurantClassificationSection,
    type ClassificationOption,
} from '@/components/admin/restaurants/restaurant-classification-section';
import {
    RestaurantPhotosSection,
    type SelectedRestaurantPhoto,
} from '@/components/admin/restaurants/restaurant-photos-section';
import LocalityAutocomplete from '@/components/locality-autocomplete';

const inputStyles =
    'mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white dark:placeholder:text-slate-500';

const INDEPENDENT_CITIES = '__independent__';
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type RestaurantCreateFormProps = {
    provinces: string[];
    cuisines: ClassificationOption[];
    categories: ClassificationOption[];
};

type RestaurantFormData = {
    restaurant_category_id: number | null;
    cuisine_ids: number[];
    cuisine_ids_present: boolean;
    name: string;
    description: string;
    locality_code: string;
    address: string;
    photos: File[];
    cover_photo_index: number | null;
};

export function RestaurantCreateForm({
    provinces,
    cuisines,
    categories,
}: RestaurantCreateFormProps) {
    const form = useForm<RestaurantFormData>({
        restaurant_category_id: null,
        cuisine_ids: [],
        cuisine_ids_present: true,
        name: '',
        description: '',
        locality_code: '',
        address: '',
        photos: [],
        cover_photo_index: null,
    });

    const formRef = useRef<HTMLFormElement>(null);
    const submissionPending = useRef(false);
    const focusErrorPending = useRef(false);
    const [submissionError, setSubmissionError] = useState('');
    const [selectedProvince, setSelectedProvince] = useState('');
    const [localityError, setLocalityError] = useState('');
    const [photoError, setPhotoError] = useState('');
    const [photos, setPhotos] = useState<SelectedRestaurantPhoto[]>([]);
    const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null);
    const previewUrlsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        // Wait for React to render errors and re-enable the fieldset. Focusing
        // from the request callback can race with the processing-state update.
        if (!form.processing && focusErrorPending.current) {
            focusErrorPending.current = false;
            formRef.current
                ?.querySelector<HTMLElement>('[aria-invalid="true"]')
                ?.focus();
        }
    }, [form.processing, form.errors]);

    useEffect(() => {
        const urls = previewUrlsRef.current;

        return () => {
            for (const url of urls) {
                URL.revokeObjectURL(url);
            }
            urls.clear();
        };
    }, []);

    function updatePhotos(
        next: SelectedRestaurantPhoto[],
        nextCoverId: string | null,
    ) {
        setPhotos(next);
        setCoverPhotoId(nextCoverId);
        form.setData((data) => ({
            ...data,
            photos: next.map((photo) => photo.file),
            cover_photo_index:
                next.length === 0
                    ? null
                    : next.findIndex((photo) => photo.id === nextCoverId),
        }));
        form.clearErrors('photos', 'cover_photo_index');
        for (let index = 0; index < MAX_PHOTOS; index++) {
            form.clearErrors(`photos.${index}`);
        }
        setPhotoError('');
    }

    function handlePhotoSelection(event: ChangeEvent<HTMLInputElement>) {
        const files = Array.from(event.target.files ?? []);
        event.target.value = '';

        if (form.processing || files.length === 0) return;

        if (photos.length + files.length > MAX_PHOTOS) {
            setPhotoError(`You can select up to ${MAX_PHOTOS} photos.`);
            return;
        }

        if (
            files.some(
                (file) =>
                    !ALLOWED_PHOTO_TYPES.has(file.type) ||
                    file.size === 0 ||
                    file.size > MAX_PHOTO_BYTES,
            )
        ) {
            setPhotoError(
                'Select JPG, PNG, or WebP images, each no larger than 5 MB.',
            );
            return;
        }

        const added = files.map((file) => {
            const previewUrl = URL.createObjectURL(file);
            previewUrlsRef.current.add(previewUrl);

            return {
                id: crypto.randomUUID(),
                file,
                previewUrl,
            };
        });

        const next = [...photos, ...added];
        updatePhotos(next, coverPhotoId ?? next[0].id);
    }

    function removePhoto(id: string) {
        if (form.processing) return;

        const removed = photos.find((photo) => photo.id === id);
        const next = photos.filter((photo) => photo.id !== id);
        const nextCoverId =
            coverPhotoId === id ? (next[0]?.id ?? null) : coverPhotoId;

        updatePhotos(next, nextCoverId);

        if (removed) {
            URL.revokeObjectURL(removed.previewUrl);
            previewUrlsRef.current.delete(removed.previewUrl);
        }
    }

    function selectCover(id: string) {
        if (form.processing) return;

        updatePhotos(photos, id);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (form.processing || submissionPending.current) return;

        if (!form.data.locality_code) {
            setLocalityError(
                'Please select a city or municipality from the suggestions.',
            );
            formRef.current
                ?.querySelector<HTMLInputElement>('[role=combobox]')
                ?.focus();
            return;
        }

        if (photos.length > 0 && form.data.cover_photo_index === null) {
            setPhotoError('Please choose a cover photo.');
            return;
        }

        setLocalityError('');
        setPhotoError('');

        submissionPending.current = true;
        setSubmissionError('');
        // An absent gallery has no cover. Sending null through FormData becomes
        // an empty scalar, which correctly fails the server's integer rule.
        form.transform(({ cover_photo_index, ...data }) =>
            data.photos.length === 0 ? data : { ...data, cover_photo_index },
        );
        form.post('/admin/restaurants', {
            forceFormData: true,
            preserveScroll: true,
            onError: () => {
                focusErrorPending.current = true;
            },
            onHttpException: () => {
                setSubmissionError(
                    'Unable to save the draft. Please try again.',
                );
                return false;
            },
            onNetworkError: () => {
                setSubmissionError(
                    'Connection interrupted. Please check your connection and try again.',
                );
                return false;
            },
            onFinish: () => {
                submissionPending.current = false;
            },
        });
    }

    return (
        <form
            ref={formRef}
            onSubmit={submit}
            aria-busy={form.processing}
            className="space-y-6"
        >
            <fieldset
                disabled={form.processing}
                className="grid min-w-0 gap-6 xl:grid-cols-2"
            >
                <section
                    aria-labelledby="details-heading"
                    className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]"
                >
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                            <Store
                                className="size-5 text-emerald-700 dark:text-emerald-400"
                                aria-hidden="true"
                            />
                        </div>
                        <div>
                            <h2
                                id="details-heading"
                                className="text-lg font-bold"
                            >
                                Restaurant details
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                Tell visitors about this restaurant.
                            </p>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="name" className="text-sm font-semibold">
                            Restaurant name
                            <span
                                aria-hidden="true"
                                className="ml-1 text-red-700 dark:text-red-400"
                            >
                                *
                            </span>
                        </label>
                        <input
                            id="name"
                            type="text"
                            required
                            maxLength={255}
                            autoComplete="off"
                            placeholder="e.g. Al Barakah Restaurant"
                            value={form.data.name}
                            onChange={(event) => {
                                form.setData('name', event.target.value);
                                form.clearErrors('name');
                            }}
                            aria-invalid={Boolean(form.errors.name)}
                            aria-describedby={
                                form.errors.name ? 'name-error' : undefined
                            }
                            className={inputStyles}
                        />
                        {form.errors.name && (
                            <p
                                id="name-error"
                                role="alert"
                                className="mt-2 text-sm text-red-700 dark:text-red-400"
                            >
                                {form.errors.name}
                            </p>
                        )}
                    </div>

                    <div>
                        <div className="flex justify-between gap-2">
                            <label
                                htmlFor="description"
                                className="text-sm font-semibold"
                            >
                                Description (optional)
                            </label>
                            <span className="text-xs text-slate-600 dark:text-slate-400">
                                {form.data.description.length}/5000
                            </span>
                        </div>
                        <textarea
                            id="description"
                            rows={4}
                            maxLength={5000}
                            placeholder="Describe the cuisine, ambiance and dining experience..."
                            value={form.data.description}
                            onChange={(event) => {
                                form.setData('description', event.target.value);
                                form.clearErrors('description');
                            }}
                            aria-invalid={Boolean(form.errors.description)}
                            aria-describedby={
                                form.errors.description
                                    ? 'description-error'
                                    : undefined
                            }
                            className={inputStyles}
                        />
                        {form.errors.description && (
                            <p
                                id="description-error"
                                role="alert"
                                className="mt-2 text-sm text-red-700 dark:text-red-400"
                            >
                                {form.errors.description}
                            </p>
                        )}
                    </div>
                </section>

                <RestaurantClassificationSection
                    cuisines={cuisines}
                    categories={categories}
                    categoryId={form.data.restaurant_category_id}
                    cuisineIds={form.data.cuisine_ids}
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
                    aria-labelledby="location-heading"
                    className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:row-span-2 dark:border-white/10 dark:bg-[#17241f]"
                >
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                            <MapPin
                                className="size-5 text-emerald-700 dark:text-emerald-400"
                                aria-hidden="true"
                            />
                        </div>
                        <div>
                            <h2
                                id="location-heading"
                                className="text-lg font-bold"
                            >
                                Restaurant location
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-400">
                                Select the restaurant's city or municipality.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label
                            htmlFor="restaurant-province"
                            className="text-sm font-semibold"
                        >
                            Province or independent city group
                        </label>
                        <select
                            id="restaurant-province"
                            value={selectedProvince}
                            onChange={(event) => {
                                setSelectedProvince(event.target.value);
                                form.setData('locality_code', '');
                                form.clearErrors('locality_code');
                                setLocalityError('');
                            }}
                            className={inputStyles}
                        >
                            <option value="">All Philippine locations</option>
                            {provinces.map((province) => (
                                <option key={province} value={province}>
                                    {province}
                                </option>
                            ))}
                            <option value={INDEPENDENT_CITIES}>
                                Independent cities / No province
                            </option>
                        </select>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            Narrow your search by province, or select
                            independent cities such as Iligan City.
                        </p>
                    </div>

                    <LocalityAutocomplete
                        key={selectedProvince}
                        initialCity={null}
                        provinceFilter={selectedProvince}
                        required
                        placeholder="Search for the restaurant city"
                        helpText="Choose a recognized Philippine city or municipality for this restaurant."
                        label="Restaurant city or municipality"
                        error={form.errors.locality_code || localityError}
                        onSelect={(city) => {
                            form.setData('locality_code', city?.code ?? '');
                            form.clearErrors('locality_code');
                            setLocalityError('');
                        }}
                    />

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                        Province and region are automatically determined from
                        the selected locality.
                    </p>

                    <div>
                        <label
                            htmlFor="address"
                            className="text-sm font-semibold"
                        >
                            Street address (optional)
                        </label>
                        <input
                            id="address"
                            type="text"
                            maxLength={1000}
                            placeholder="Building, street, barangay..."
                            value={form.data.address}
                            onChange={(event) => {
                                form.setData('address', event.target.value);
                                form.clearErrors('address');
                            }}
                            aria-invalid={Boolean(form.errors.address)}
                            aria-describedby={
                                form.errors.address
                                    ? 'address-error'
                                    : undefined
                            }
                            className={inputStyles}
                        />
                        {form.errors.address && (
                            <p
                                id="address-error"
                                role="alert"
                                className="mt-2 text-sm text-red-700 dark:text-red-400"
                            >
                                {form.errors.address}
                            </p>
                        )}
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                        Map location selection will be available in a later
                        update.
                    </p>
                </section>

                <RestaurantPhotosSection
                    photos={photos}
                    coverPhotoId={coverPhotoId}
                    processing={form.processing}
                    errorMessages={[
                        ...new Set(
                            [
                                photoError,
                                ...Object.entries(form.errors)
                                    .filter(
                                        ([key]) =>
                                            key === 'photos' ||
                                            key.startsWith('photos.') ||
                                            key === 'cover_photo_index',
                                    )
                                    .map(([, message]) => message),
                            ].filter(Boolean),
                        ),
                    ]}
                    onPhotoSelection={handlePhotoSelection}
                    onRemove={removePhoto}
                    onSelectCover={selectCover}
                />
            </fieldset>
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                    This saves a private draft. It does not publish the
                    restaurant or verify halal certification.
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
                        onClick={(event) => {
                            if (form.processing) event.preventDefault();
                        }}
                        aria-disabled={form.processing}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 px-6 text-sm font-semibold transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:hover:bg-white/5"
                    >
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        disabled={form.processing}
                        className="min-h-11 rounded-xl bg-emerald-700 px-6 text-sm font-bold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {form.processing ? 'Saving...' : 'Save private draft'}
                    </button>
                </div>
            </div>
        </form>
    );
}

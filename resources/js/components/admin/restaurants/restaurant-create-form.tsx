import { Link, useForm } from '@inertiajs/react';
import { ImagePlus, MapPin, MapPinned, Store } from 'lucide-react';
import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
} from 'react';
import LocalityAutocomplete from '@/components/locality-autocomplete';

const inputStyles =
    'mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white dark:placeholder:text-slate-500';

const INDEPENDENT_CITIES = '__independent__';
const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type RestaurantCreateFormProps = {
    provinces: string[];
};

type RestaurantFormData = {
    name: string;
    description: string;
    locality_code: string;
    address: string;
    photos: File[];
    cover_photo_index: number | null;
};

type SelectedPhoto = {
    id: string;
    file: File;
    previewUrl: string;
};

export function RestaurantCreateForm({ provinces }: RestaurantCreateFormProps) {
    const form = useForm<RestaurantFormData>({
        name: '',
        description: '',
        locality_code: '',
        address: '',
        photos: [],
        cover_photo_index: null,
    });

    const [selectedProvince, setSelectedProvince] = useState('');
    const [localityError, setLocalityError] = useState('');
    const [photoError, setPhotoError] = useState('');
    const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
    const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null);
    const previewUrlsRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        const urls = previewUrlsRef.current;

        return () => {
            for (const url of urls) {
                URL.revokeObjectURL(url);
            }
            urls.clear();
        };
    }, []);

    function updatePhotos(next: SelectedPhoto[], nextCoverId: string | null) {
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
        if (form.processing) return;

        if (!form.data.locality_code) {
            setLocalityError(
                'Please select a city or municipality from the suggestions.',
            );
            return;
        }

        if (photos.length > 0 && form.data.cover_photo_index === null) {
            setPhotoError('Please choose a cover photo.');
            return;
        }

        setLocalityError('');
        setPhotoError('');

        form.post('/admin/restaurants', {
            forceFormData: true,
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
                            Tell visitors about this restaurant.
                        </p>
                    </div>
                </div>

                <div>
                    <label htmlFor="name" className="text-sm font-semibold">
                        Restaurant name
                        <span className="ml-1 text-red-600">*</span>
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
                            className="mt-2 text-sm text-red-600"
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
                            Description
                        </label>
                        <span className="text-xs text-slate-400">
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
                            className="mt-2 text-sm text-red-600"
                        >
                            {form.errors.description}
                        </p>
                    )}
                </div>
            </section>

            <section className="space-y-4 border-t border-slate-200 pt-7 dark:border-white/10">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                        <ImagePlus
                            className="size-5 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                        />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold">Restaurant photos</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Photos help visitors recognize the restaurant.
                        </p>
                    </div>
                </div>

                <div className="space-y-4">
                    <label
                        htmlFor="restaurant-photos"
                        className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center transition-colors focus-within:border-emerald-500 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-500 hover:border-emerald-500 dark:border-white/15 dark:bg-white/5"
                    >
                        <ImagePlus
                            className="mb-3 size-9 text-slate-400"
                            aria-hidden="true"
                        />
                        <span className="text-sm font-semibold">
                            Choose restaurant photos
                        </span>
                        <span
                            id="restaurant-photos-help"
                            className="mt-1 text-xs text-slate-500 dark:text-slate-400"
                        >
                            JPG, PNG, or WebP · Up to 5 photos · 5 MB each
                        </span>
                        <input
                            id="restaurant-photos"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            disabled={form.processing}
                            onChange={handlePhotoSelection}
                            aria-describedby="restaurant-photos-help"
                            aria-invalid={Boolean(
                                photoError || form.errors.photos,
                            )}
                            className="sr-only"
                        />
                    </label>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {photos.length} of {MAX_PHOTOS} photos selected
                    </p>

                    {(photoError ||
                        form.errors.photos ||
                        form.errors.cover_photo_index) && (
                        <p role="alert" className="text-sm text-red-600">
                            {photoError ||
                                form.errors.photos ||
                                form.errors.cover_photo_index}
                        </p>
                    )}

                    {Object.entries(form.errors)
                        .filter(([key]) => key.startsWith('photos.'))
                        .map(([key, message]) => (
                            <p
                                key={key}
                                role="alert"
                                className="text-sm text-red-600"
                            >
                                {message}
                            </p>
                        ))}

                    {photos.length > 0 && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                            {photos.map((photo) => (
                                <div
                                    key={photo.id}
                                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/15"
                                >
                                    <img
                                        src={photo.previewUrl}
                                        alt={`Preview of ${photo.file.name}`}
                                        className="aspect-square w-full object-cover"
                                    />
                                    <div className="space-y-2 p-2">
                                        <p
                                            className="truncate text-xs text-slate-600 dark:text-slate-300"
                                            title={photo.file.name}
                                        >
                                            {photo.file.name}
                                        </p>
                                        <label className="flex items-center gap-2 text-xs">
                                            <input
                                                type="radio"
                                                name="restaurant-cover-photo"
                                                checked={
                                                    coverPhotoId === photo.id
                                                }
                                                disabled={form.processing}
                                                onChange={() =>
                                                    selectCover(photo.id)
                                                }
                                            />
                                            Cover photo
                                        </label>
                                        <button
                                            type="button"
                                            disabled={form.processing}
                                            onClick={() =>
                                                removePhoto(photo.id)
                                            }
                                            aria-label={`Remove ${photo.file.name}`}
                                            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            <section className="space-y-5 border-t border-slate-200 pt-7 dark:border-white/10">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                        <MapPin
                            className="size-5 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                        />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold">Location details</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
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
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        Narrow your search by province, or select independent
                        cities such as Iligan City.
                    </p>
                </div>

                <LocalityAutocomplete
                    key={selectedProvince}
                    initialCity={null}
                    provinceFilter={selectedProvince}
                    required
                    label="Restaurant city or municipality"
                    error={form.errors.locality_code || localityError}
                    onSelect={(city) => {
                        form.setData('locality_code', city?.code ?? '');
                        form.clearErrors('locality_code');
                        setLocalityError('');
                    }}
                />

                <p className="text-xs text-slate-500 dark:text-slate-400">
                    Province and region are automatically determined from the
                    selected locality.
                </p>

                <div>
                    <label htmlFor="address" className="text-sm font-semibold">
                        Street address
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
                            form.errors.address ? 'address-error' : undefined
                        }
                        className={inputStyles}
                    />
                    {form.errors.address && (
                        <p
                            id="address-error"
                            role="alert"
                            className="mt-2 text-sm text-red-600"
                        >
                            {form.errors.address}
                        </p>
                    )}
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-white/15 dark:bg-white/5">
                    <MapPinned
                        className="mx-auto size-8 text-slate-400"
                        aria-hidden="true"
                    />
                    <h3 className="mt-2 text-sm font-semibold">Map Locator</h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Interactive map location selection is coming later.
                    </p>
                </div>
            </section>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end dark:border-white/10">
                <Link
                    href="/admin/restaurants"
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
        </form>
    );
}

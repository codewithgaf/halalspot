import { useForm } from '@inertiajs/react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { SelectedRestaurantPhoto } from './restaurant-photos-section';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    RestaurantPhotoCard,
    photoRemoveButtonStyles,
} from './restaurant-photo-card';

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type UploadFormData = {
    photos: File[];
};

type Props = {
    restaurantId: number;
    existingPhotoCount: number;
    disabled?: boolean;
    onMutationStart?: () => boolean;
    onMutationFinish?: () => void;
};

export function RestaurantPhotoUpload({
    restaurantId,
    existingPhotoCount,
    disabled = false,
    onMutationStart,
    onMutationFinish,
}: Props) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const pending = useRef(false);
    const [requestError, setRequestError] = useState('');

    const [selectionError, setSelectionError] = useState('');

    const [pendingPhotos, setPendingPhotos] = useState<
        SelectedRestaurantPhoto[]
    >([]);

    const previewUrlsRef = useRef<Set<string>>(new Set());
    const removalButtons = useRef(new Map<string, HTMLButtonElement>());
    const uploadHeadingRef = useRef<HTMLHeadingElement>(null);

    const upload = useForm<UploadFormData>({
        photos: [],
    });
    useEffect(() => {
        const urls = previewUrlsRef.current;

        return () => {
            for (const url of urls) {
                URL.revokeObjectURL(url);
            }

            urls.clear();
        };
    }, []);

    const photoErrors = Object.entries(upload.errors)
        .filter(([field]) => field === 'photos' || field.startsWith('photos.'))
        .map(([, message]) => String(message));

    const remainingSlots = Math.max(0, MAX_PHOTOS - existingPhotoCount);

    const selectedCount = pendingPhotos.length;
    const exceedsLimit = selectedCount > remainingSlots;
    const validationErrors = [
        ...photoErrors,
        ...(selectionError ? [selectionError] : []),
        ...(exceedsLimit
            ? [`You can upload only ${remainingSlots} more photo(s).`]
            : []),
    ];

    const errorMessages = [
        ...validationErrors,
        ...(requestError ? [requestError] : []),
    ];

    const errorId = `restaurant-photo-upload-errors-${restaurantId}`;

    const cannotUpload =
        disabled || upload.processing || selectedCount === 0 || exceedsLimit;

    function submitPhotos() {
        if (cannotUpload || pending.current) return;
        if (onMutationStart && !onMutationStart()) return;
        pending.current = true;
        setRequestError('');

        upload.post(`/admin/restaurants/${restaurantId}/photos`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                for (const url of previewUrlsRef.current) {
                    URL.revokeObjectURL(url);
                }

                previewUrlsRef.current.clear();

                setPendingPhotos([]);
                setSelectionError('');

                upload.reset('photos');

                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
            onHttpException: () => {
                setRequestError(
                    'Unable to upload photos. Return to the directory if this draft is no longer editable.',
                );
                return false;
            },
            onNetworkError: () => {
                setRequestError(
                    'Connection interrupted. Please try uploading again.',
                );
                return false;
            },
            onFinish: () => {
                pending.current = false;
                onMutationFinish?.();
            },
        });
    }

    function updatePendingPhotos(next: SelectedRestaurantPhoto[]) {
        setPendingPhotos(next);

        upload.setData(
            'photos',
            next.map((photo) => photo.file),
        );

        upload.clearErrors();
        setSelectionError('');
        setRequestError('');
    }
    function restorePickerFocus() {
        const picker = fileInputRef.current;

        if (picker && !picker.disabled) {
            picker.focus();
            return;
        }

        uploadHeadingRef.current?.focus();
    }

    function removePendingPhoto(id: string) {
        if (disabled || upload.processing || pending.current) {
            return;
        }

        const index = pendingPhotos.findIndex((photo) => photo.id === id);

        if (index === -1) return;

        const removed = pendingPhotos[index];

        const nextFocus = pendingPhotos[index + 1] ?? pendingPhotos[index - 1];

        updatePendingPhotos(pendingPhotos.filter((photo) => photo.id !== id));

        URL.revokeObjectURL(removed.previewUrl);

        previewUrlsRef.current.delete(removed.previewUrl);
        const nextButton = nextFocus
            ? removalButtons.current.get(nextFocus.id)
            : undefined;

        if (nextButton && !nextButton.disabled) {
            nextButton.focus();
        } else {
            restorePickerFocus();
        }
    }

    function clearPendingPhotos() {
        if (disabled || upload.processing || pending.current) {
            return;
        }

        for (const url of previewUrlsRef.current) {
            URL.revokeObjectURL(url);
        }

        previewUrlsRef.current.clear();

        updatePendingPhotos([]);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }

        restorePickerFocus();
    }

    function handlePhotoSelection(event: ChangeEvent<HTMLInputElement>) {
        const files = Array.from(event.target.files ?? []);

        event.target.value = '';

        if (
            disabled ||
            upload.processing ||
            pending.current ||
            files.length === 0
        ) {
            return;
        }

        if (pendingPhotos.length + files.length > remainingSlots) {
            setSelectionError(
                `You can select up to ${remainingSlots} more photo(s).`,
            );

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
            setSelectionError(
                'Select JPG, PNG, or WebP images, each no larger than 5 MiB.',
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

        updatePendingPhotos([...pendingPhotos, ...added]);
    }

    return (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
            <div className="space-y-1">
                <h3
                    ref={uploadHeadingRef}
                    tabIndex={-1}
                    className="text-sm font-semibold"
                >
                    Add more restaurant photos
                </h3>

                <p className="text-sm text-slate-600 dark:text-slate-300">
                    {existingPhotoCount} of 5 photos
                </p>

                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {remainingSlots} photo slots remaining. JPG, PNG, or WebP.
                    Maximum 5 MiB each.
                </p>
            </div>

            <div>
                <label
                    htmlFor={`restaurant-photo-upload-${restaurantId}`}
                    className={`flex min-h-36 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-4 text-center transition-colors focus-within:border-emerald-500 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-500 dark:border-white/15 dark:bg-white/5 ${
                        disabled || upload.processing || remainingSlots === 0
                            ? 'cursor-not-allowed opacity-50'
                            : 'cursor-pointer hover:border-emerald-500'
                    }`}
                >
                    <ImagePlus
                        className="mb-3 size-9 text-slate-400"
                        aria-hidden="true"
                    />

                    <span className="text-sm font-semibold">
                        Add restaurant photos
                    </span>

                    <span
                        id={`restaurant-photo-upload-help-${restaurantId}`}
                        className="mt-1 text-xs text-slate-600 dark:text-slate-400"
                    >
                        JPG, PNG, or WebP · Maximum 5 MiB each
                    </span>

                    <input
                        ref={fileInputRef}
                        id={`restaurant-photo-upload-${restaurantId}`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={
                            disabled ||
                            upload.processing ||
                            remainingSlots === 0
                        }
                        onChange={handlePhotoSelection}
                        aria-label="Add restaurant photos"
                        aria-describedby={`restaurant-photo-upload-help-${restaurantId} ${errorId}`}
                        aria-invalid={validationErrors.length > 0}
                        className="sr-only"
                    />
                </label>
            </div>

            {selectedCount > 0 && (
                <section
                    aria-labelledby="pending-photos-heading"
                    className="min-w-0 space-y-3"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4
                            id="pending-photos-heading"
                            className="text-sm font-semibold"
                        >
                            Selected for upload
                        </h4>

                        <p role="status" className="text-xs">
                            {selectedCount} photo(s) selected
                        </p>
                    </div>

                    <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {pendingPhotos.map((photo) => (
                            <RestaurantPhotoCard
                                key={photo.id}
                                src={photo.previewUrl}
                                alt={`Preview of ${photo.file.name}`}
                                caption={photo.file.name}
                                isCover={false}
                                removalControl={
                                    <Button
                                        ref={(button) => {
                                            if (button) {
                                                removalButtons.current.set(
                                                    photo.id,
                                                    button,
                                                );
                                            } else {
                                                removalButtons.current.delete(
                                                    photo.id,
                                                );
                                            }
                                        }}
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        disabled={disabled || upload.processing}
                                        aria-label={`Remove pending photo ${photo.file.name}`}
                                        onClick={() =>
                                            removePendingPhoto(photo.id)
                                        }
                                        className={photoRemoveButtonStyles}
                                    >
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                }
                                coverControl={
                                    <span className="flex min-h-11 items-center justify-center rounded-lg border border-slate-200 px-1 py-2 text-center text-xs text-slate-600 dark:border-white/15 dark:text-slate-300">
                                        Not uploaded yet
                                    </span>
                                }
                            />
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            {existingPhotoCount + selectedCount} of {MAX_PHOTOS}{' '}
                            slots after upload
                        </p>

                        <button
                            type="button"
                            disabled={disabled || upload.processing}
                            onClick={clearPendingPhotos}
                            className="min-h-11 text-sm font-medium text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400"
                        >
                            Clear selection
                        </button>
                    </div>
                </section>
            )}

            <div id={errorId}>
                {errorMessages.map((message, index) => (
                    <p
                        key={`${index}-${message}`}
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-400"
                    >
                        {message}
                    </p>
                ))}
            </div>

            {upload.progress && (
                <div className="space-y-1">
                    <p className="text-xs">
                        Uploading: {upload.progress.percentage}%
                    </p>

                    <progress
                        value={upload.progress.percentage}
                        max={100}
                        className="w-full"
                        aria-label="Photo upload progress"
                    />
                </div>
            )}

            <button
                type="button"
                disabled={cannotUpload}
                onClick={submitPhotos}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {upload.processing ? 'Uploading...' : 'Upload photos'}
            </button>
        </div>
    );
}

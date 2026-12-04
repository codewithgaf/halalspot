import { useForm } from '@inertiajs/react';
import { useRef, useState } from 'react';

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

    const upload = useForm<UploadFormData>({
        photos: [],
    });

    const photoErrors = Object.entries(upload.errors)
        .filter(([field]) => field === 'photos' || field.startsWith('photos.'))
        .map(([, message]) => String(message));

    const remainingSlots = Math.max(0, 5 - existingPhotoCount);
    const selectedCount = upload.data.photos.length;
    const exceedsLimit = selectedCount > remainingSlots;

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

    return (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
            <div className="space-y-1">
                <h3 className="text-sm font-semibold">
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
                    className="block text-sm font-medium"
                >
                    Add restaurant photos
                </label>

                <input
                    ref={fileInputRef}
                    id={`restaurant-photo-upload-${restaurantId}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    disabled={
                        disabled || upload.processing || remainingSlots === 0
                    }
                    onChange={(event) => {
                        upload.setData(
                            'photos',
                            Array.from(event.target.files ?? []),
                        );

                        upload.clearErrors();
                    }}
                    className="mt-2 block w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:font-semibold file:text-emerald-800 disabled:opacity-50 dark:border-white/15 dark:bg-[#12251d] dark:text-white"
                />
            </div>

            {selectedCount > 0 && (
                <p className="text-sm" role="status">
                    {selectedCount} photo(s) selected
                </p>
            )}

            {exceedsLimit && (
                <p role="alert" className="text-sm text-red-600">
                    You can upload only {remainingSlots} more photo(s).
                </p>
            )}

            {[...photoErrors, ...(requestError ? [requestError] : [])].map(
                (message, index) => (
                    <p
                        key={`${index}-${message}`}
                        role="alert"
                        className="text-sm text-red-600"
                    >
                        {message}
                    </p>
                ),
            )}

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

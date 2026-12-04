import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';

type Props = {
    restaurantId: number;
    photoId: number;
    position: number;
    disabled?: boolean;
    onMutationStart?: () => boolean;
    onMutationFinish?: () => void;
    onRemoved?: () => void;
};

export function RestaurantPhotoRemove({
    restaurantId,
    photoId,
    position,
    disabled = false,
    onMutationStart,
    onMutationFinish,
    onRemoved,
}: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);

    function confirmRemoval() {
        if (disabled || pending.current) return;
        if (onMutationStart && !onMutationStart()) return;
        pending.current = true;

        setDeleting(true);
        setError('');

        router.delete(`/admin/restaurants/${restaurantId}/photos/${photoId}`, {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                dialogRef.current?.close();
                onRemoved?.();
            },
            onError: () => {
                setError('Unable to remove photo. Please try again.');
            },
            onHttpException: () => {
                setError(
                    'Unable to remove photo. Return to the directory if this draft is no longer editable.',
                );
                return false;
            },
            onNetworkError: () => {
                setError(
                    'Connection interrupted. Please try removing the photo again.',
                );
                return false;
            },
            onFinish: () => {
                pending.current = false;
                setDeleting(false);
                onMutationFinish?.();
            },
        });
    }

    return (
        <>
            <button
                type="button"
                disabled={disabled || deleting}
                onClick={() => {
                    if (disabled || pending.current) return;
                    setError('');
                    dialogRef.current?.showModal();
                }}
                className="min-h-11 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
            >
                Remove photo {position}
            </button>

            <dialog
                ref={dialogRef}
                aria-labelledby={`remove-photo-title-${photoId}`}
                onCancel={(event) => {
                    if (deleting) event.preventDefault();
                }}
                className="w-[min(92vw,28rem)] rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-[#17241f] dark:text-white"
            >
                <h2
                    id={`remove-photo-title-${photoId}`}
                    className="text-lg font-bold"
                >
                    Remove restaurant photo?
                </h2>

                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                    This photo will be permanently removed. This action cannot
                    be undone.
                </p>

                {error && (
                    <p role="alert" className="mt-3 text-sm text-red-600">
                        {error}
                    </p>
                )}

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        disabled={deleting}
                        onClick={() => dialogRef.current?.close()}
                        className="min-h-11 rounded-lg border px-4 py-2"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        disabled={deleting}
                        onClick={confirmRemoval}
                        className="min-h-11 rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                    >
                        {deleting ? 'Removing...' : 'Remove photo'}
                    </button>
                </div>
            </dialog>
        </>
    );
}

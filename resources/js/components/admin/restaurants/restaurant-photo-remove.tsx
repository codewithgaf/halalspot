import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { photoRemoveButtonStyles } from './restaurant-photo-card';

type Props = {
    restaurantId: number;
    photoId: number;
    position: number;
    isCover: boolean;
    photoCount: number;
    disabled?: boolean;
    onMutationStart?: () => boolean;
    onMutationFinish?: () => void;
    onRemoved?: () => void;
};

export function RestaurantPhotoRemove({
    restaurantId,
    photoId,
    position,
    isCover,
    photoCount,
    disabled = false,
    onMutationStart,
    onMutationFinish,
    onRemoved,
}: Props) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [operation, setOperation] = useState<
        'deleting' | 'reconciling' | null
    >(null);
    const [uncertain, setUncertain] = useState(false);
    const [error, setError] = useState('');
    const pending = useRef(false);
    const processing = operation !== null;
    const contextualWarning =
        photoCount === 1
            ? 'No cover photo will remain until you upload another photo.'
            : isCover
              ? 'The first remaining photo will become the cover.'
              : null;

    function begin(kind: 'deleting' | 'reconciling') {
        if (disabled || pending.current) return false;
        if (onMutationStart && !onMutationStart()) return false;
        pending.current = true;
        setOperation(kind);
        setError('');
        return true;
    }

    function finish() {
        pending.current = false;
        setOperation(null);
        onMutationFinish?.();
    }

    function reconciliationFailed() {
        setUncertain(true);
        setError(
            'Unable to confirm the photo status. Check your connection and try checking again before retrying removal.',
        );
    }

    function reconcileGallery() {
        if (!begin('reconciling')) return;
        // reload preserves component state/scroll and requests fresh props without
        // rebasing the parent form. A successful check never retries DELETE itself.
        router.reload({
            only: ['restaurant'],
            fresh: true,
            onSuccess: (page) => {
                const restaurant = page.props.restaurant;
                if (
                    !restaurant ||
                    typeof restaurant !== 'object' ||
                    !('id' in restaurant) ||
                    restaurant.id !== restaurantId ||
                    !('photos' in restaurant) ||
                    !Array.isArray(restaurant.photos) ||
                    !restaurant.photos.every(
                        (photo) =>
                            photo &&
                            typeof photo === 'object' &&
                            typeof photo.id === 'number',
                    )
                ) {
                    reconciliationFailed();
                    return;
                }
                if (restaurant.photos.some((photo) => photo.id === photoId)) {
                    setUncertain(false);
                    setError(
                        'The photo is still in the gallery. You can retry removal.',
                    );
                } else {
                    dialogRef.current?.close();
                    onRemoved?.();
                }
            },
            onError: reconciliationFailed,
            onCancel: reconciliationFailed,
            onHttpException: () => {
                reconciliationFailed();
                return false;
            },
            onNetworkError: () => {
                reconciliationFailed();
                return false;
            },
            onFinish: finish,
        });
    }

    function confirmRemoval() {
        if (uncertain) {
            reconcileGallery();
            return;
        }
        if (!begin('deleting')) return;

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
                setUncertain(true);
                setError(
                    'Unable to confirm removal. Check the photo status before retrying. Return to the directory if this draft is no longer editable.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Removal may have completed. Check the photo status before retrying.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Removal was interrupted. Check the photo status before retrying.',
                );
            },
            onFinish: finish,
        });
    }

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Remove photo ${position}`}
                aria-haspopup="dialog"
                disabled={disabled || processing}
                onClick={() => {
                    if (disabled || pending.current) return;
                    if (!uncertain) setError('');
                    dialogRef.current?.showModal();
                }}
                className={photoRemoveButtonStyles}
            >
                <X className="size-4" aria-hidden="true" />
            </Button>

            <dialog
                ref={dialogRef}
                aria-labelledby={`remove-photo-title-${photoId}`}
                aria-describedby={[
                    `remove-photo-description-${photoId}`,
                    contextualWarning
                        ? `remove-photo-context-${photoId}`
                        : null,
                    error ? `remove-photo-error-${photoId}` : null,
                ]
                    .filter(Boolean)
                    .join(' ')}
                aria-busy={processing}
                onCancel={(event) => {
                    if (pending.current) event.preventDefault();
                }}
                onKeyDown={(event) => {
                    if (event.key !== 'Tab') return;
                    const controls =
                        event.currentTarget.querySelectorAll<HTMLButtonElement>(
                            'button:not(:disabled)',
                        );
                    if (controls.length === 0) {
                        event.preventDefault();
                        return;
                    }
                    const first = controls[0];
                    const last = controls[controls.length - 1];
                    if (event.shiftKey && document.activeElement === first) {
                        event.preventDefault();
                        last.focus();
                    } else if (
                        !event.shiftKey &&
                        document.activeElement === last
                    ) {
                        event.preventDefault();
                        first.focus();
                    }
                }}
                // Auto margins center within the layout viewport, excluding a
                // classic scrollbar gutter. Anchor to viewport units instead.
                className="fixed inset-auto top-[50dvh] left-[50vw] m-0 max-h-[calc(100dvh-2rem)] w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-[#17241f] dark:text-white"
            >
                <div className="mb-4 inline-flex size-12 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400">
                    <Trash2 className="size-6" aria-hidden="true" />
                </div>
                <h2
                    id={`remove-photo-title-${photoId}`}
                    className="text-lg font-bold"
                >
                    Remove restaurant photo?
                </h2>

                <p
                    id={`remove-photo-description-${photoId}`}
                    className="mt-3 text-sm text-slate-600 dark:text-slate-300"
                >
                    This photo will be permanently removed. This action cannot
                    be undone.
                </p>

                {contextualWarning && (
                    <p
                        id={`remove-photo-context-${photoId}`}
                        className="mt-3 text-sm text-slate-600 dark:text-slate-300"
                    >
                        {contextualWarning}
                    </p>
                )}

                {error && (
                    <p
                        id={`remove-photo-error-${photoId}`}
                        role="alert"
                        className="mt-3 text-sm text-red-700 dark:text-red-400"
                    >
                        {error}
                    </p>
                )}

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={() => {
                            if (!pending.current) dialogRef.current?.close();
                        }}
                        className="min-h-11 rounded-lg border px-4 py-2"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        disabled={processing}
                        onClick={confirmRemoval}
                        className="min-h-11 rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:opacity-50"
                    >
                        {operation === 'deleting'
                            ? 'Removing...'
                            : operation === 'reconciling'
                              ? 'Checking...'
                              : uncertain
                                ? 'Check photo status'
                                : 'Remove photo'}
                    </button>
                </div>
            </dialog>
        </>
    );
}

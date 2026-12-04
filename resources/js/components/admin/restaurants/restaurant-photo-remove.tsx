import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { photoRemoveButtonStyles } from './restaurant-photo-card';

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
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={`Remove photo ${position}`}
                aria-haspopup="dialog"
                disabled={disabled || deleting}
                onClick={() => {
                    if (disabled || pending.current) return;
                    setError('');
                    dialogRef.current?.showModal();
                }}
                className={photoRemoveButtonStyles}
            >
                <X className="size-4" aria-hidden="true" />
            </Button>

            <dialog
                ref={dialogRef}
                aria-labelledby={`remove-photo-title-${photoId}`}
                aria-describedby={`remove-photo-description-${photoId}`}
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

                {error && (
                    <p role="alert" className="mt-3 text-sm text-red-600">
                        {error}
                    </p>
                )}

                <div className="mt-6 flex justify-end gap-3">
                    <button
                        type="button"
                        disabled={deleting}
                        onClick={() => {
                            if (!pending.current) dialogRef.current?.close();
                        }}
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

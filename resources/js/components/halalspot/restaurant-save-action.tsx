import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { useSavedPlaces } from '@/contexts/saved-places-context';
import { useBookmarkActions } from '@/hooks/halalspot/use-bookmark-actions';
import type { PublicPlace } from '@/types/halalspot/public-place';
import GuestSaveDialog from './guest-save-dialog';

export function RestaurantSaveAction({ place }: { place: PublicPlace }) {
    const { auth } = usePage().props;
    const { savedIds, isLoading, error } = useSavedPlaces();
    const [guest, setGuest] = useState<PublicPlace | null>(null);
    const {
        handleBookmarkClick,
        pendingAction,
        actionError,
        clearActionError,
    } = useBookmarkActions(setGuest);
    const saved = auth.canSavePlaces && savedIds.has(place.id);
    return (
        <div className="space-y-3">
            <button
                type="button"
                disabled={
                    pendingAction !== null ||
                    (auth.canSavePlaces && (isLoading || error !== null))
                }
                aria-pressed={
                    auth.canSavePlaces && !isLoading && !error
                        ? saved
                        : undefined
                }
                onClick={() => handleBookmarkClick(place)}
                className="min-h-11 rounded-xl border border-brand px-5 font-semibold text-brand disabled:opacity-50"
            >
                {pendingAction
                    ? 'Updating saved place…'
                    : saved
                      ? `Unsave ${place.name}`
                      : `Save ${place.name}`}
            </button>
            {actionError && (
                <p role="alert" className="text-sm text-destructive">
                    {actionError}{' '}
                    <button
                        type="button"
                        onClick={clearActionError}
                        className="min-h-11 px-2 underline"
                    >
                        Dismiss
                    </button>
                </p>
            )}
            {guest && (
                <GuestSaveDialog place={guest} onClose={() => setGuest(null)} />
            )}
        </div>
    );
}

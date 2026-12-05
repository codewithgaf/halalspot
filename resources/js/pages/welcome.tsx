import { Head, Link, usePage } from '@inertiajs/react';
import { useCallback, useState } from 'react';

import GuestSaveDialog from '@/components/halalspot/guest-save-dialog';
import HomepageHero from '@/components/halalspot/homepage-hero';
import PageContainer from '@/components/halalspot/page-container';
import PublicPlaceCard from '@/components/halalspot/public-place-card';
import { useBookmarkActions } from '@/hooks/halalspot/use-bookmark-actions';
import PublicLayout from '@/layouts/public-layout';
import { DiscoveryFiltersForm } from '@/components/halalspot/discovery-filters';
import { useDiscovery } from '@/hooks/halalspot/use-discovery';
import type {
    DiscoveryFilters,
    DiscoveryPagination,
} from '@/types/halalspot/discovery';
import type { PublicPlace } from '@/types/halalspot/public-place';

const DEFAULT_FILTERS: DiscoveryFilters = {
    q: '',
    locality: '1030900000',
    category: null,
    cuisine: null,
    halal: null,
};

type WelcomeProps = {
    places: PublicPlace[];
    discoveryFilters?: DiscoveryFilters;
    pagination?: DiscoveryPagination;
    categories?: { id: number; name: string }[];
    cuisines?: { id: number; name: string }[];
};

/**
 * PublicLayout mounts SavedPlacesProvider.
 *
 * WelcomeContent is its child, so it can safely
 * use the bookmark actions hook.
 */
export default function Welcome(props: WelcomeProps) {
    return (
        <PublicLayout>
            <WelcomeContent {...props} />
        </PublicLayout>
    );
}

function WelcomeContent({
    places,
    discoveryFilters,
    pagination,
    categories = [],
    cuisines = [],
}: WelcomeProps) {
    const { auth } = usePage().props;

    const filters = discoveryFilters ?? DEFAULT_FILTERS;
    const discovery = useDiscovery(filters);
    const [guestPlace, setGuestPlace] = useState<PublicPlace | null>(null);

    const closeGuestDialog = useCallback(() => {
        setGuestPlace(null);
    }, []);

    const {
        handleBookmarkClick,
        pendingAction,
        actionError,
        clearActionError,
    } = useBookmarkActions(setGuestPlace);

    const total = pagination?.total ?? places.length;

    return (
        <>
            <Head title="Discover Halal Places" />

            <HomepageHero
                appliedQuery={filters.q}
                onSearch={(q) => discovery.update({ q })}
            />

            <PageContainer>
                <section aria-label="Restaurant results" className="py-8">
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-xl font-bold text-foreground">
                                Explore restaurants
                            </h2>

                            <p className="mt-1 text-sm text-muted-foreground">
                                Discover restaurants with current accepted halal
                                evidence.
                            </p>
                        </div>

                        <p
                            className="text-sm text-muted-foreground"
                            aria-live="polite"
                        >
                            {total} {total === 1 ? 'restaurant' : 'restaurants'}{' '}
                            found
                        </p>
                    </div>

                    <DiscoveryFiltersForm
                        filters={discovery.selection}
                        categories={categories}
                        cuisines={cuisines}
                        onChange={discovery.update}
                    />
                    {discovery.phase === 'loading' && (
                        <p role="status" className="mb-4 text-sm">
                            Updating restaurant results…
                        </p>
                    )}
                    {discovery.phase === 'error' && (
                        <div
                            role="alert"
                            className="mb-4 rounded-xl border border-destructive p-4 text-sm"
                        >
                            Unable to update results. The previous results are
                            still displayed.{' '}
                            <button
                                type="button"
                                onClick={discovery.retry}
                                className="min-h-11 px-3 font-semibold underline"
                            >
                                Retry search
                            </button>
                        </div>
                    )}
                    {actionError && (
                        <div
                            role="alert"
                            className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive"
                        >
                            <p>{actionError}</p>

                            <button
                                type="button"
                                onClick={clearActionError}
                                className="mt-2 min-h-11 font-semibold underline underline-offset-4"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {auth.user && !auth.canSavePlaces && (
                        <div className="mb-4 rounded-xl border border-border bg-muted/30 p-4 text-sm text-foreground">
                            <p>
                                Verify your email address to start saving
                                restaurants to your collection.
                            </p>

                            <Link
                                href="/email/verify"
                                className="mt-2 inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4"
                            >
                                Verify email
                            </Link>
                        </div>
                    )}

                    {places.length === 0 ? (
                        <div className="rounded-2xl border border-border bg-background px-6 py-12 text-center">
                            <h3 className="text-lg font-semibold text-foreground">
                                No restaurants found
                            </h3>

                            <p className="mt-2 text-sm text-muted-foreground">
                                Try another restaurant name or city.
                            </p>
                        </div>
                    ) : (
                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {places.map((place) => (
                                <PublicPlaceCard
                                    key={place.id}
                                    place={place}
                                    onSaveRequest={handleBookmarkClick}
                                    isPending={
                                        pendingAction?.placeId === place.id
                                    }
                                    isBookmarkDisabled={pendingAction !== null}
                                />
                            ))}
                        </div>
                    )}

                    {pagination && (
                        <nav
                            aria-label="Restaurant result pages"
                            className="mt-6 flex flex-wrap items-center justify-between gap-4"
                        >
                            <p className="text-sm text-muted-foreground">
                                {pagination.from ?? 0}–{pagination.to ?? 0} of{' '}
                                {pagination.total} restaurants
                            </p>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    disabled={
                                        !pagination.prev_page_url ||
                                        discovery.phase === 'loading'
                                    }
                                    onClick={() =>
                                        discovery.navigate(
                                            discovery.selection,
                                            pagination.current_page - 1,
                                        )
                                    }
                                    className="min-h-11 rounded-lg border px-4 disabled:opacity-50"
                                >
                                    Previous restaurants
                                </button>
                                <button
                                    type="button"
                                    disabled={
                                        !pagination.next_page_url ||
                                        discovery.phase === 'loading'
                                    }
                                    onClick={() =>
                                        discovery.navigate(
                                            discovery.selection,
                                            pagination.current_page + 1,
                                        )
                                    }
                                    className="min-h-11 rounded-lg border px-4 disabled:opacity-50"
                                >
                                    Next restaurants
                                </button>
                            </div>
                        </nav>
                    )}
                    {pendingAction && (
                        <p
                            role="status"
                            aria-live="polite"
                            className="mt-4 text-sm text-muted-foreground"
                        >
                            {pendingAction.action === 'save'
                                ? 'Saving restaurant...'
                                : 'Removing restaurant...'}
                        </p>
                    )}
                </section>
            </PageContainer>

            {guestPlace && (
                <GuestSaveDialog
                    place={guestPlace}
                    onClose={closeGuestDialog}
                />
            )}
        </>
    );
}

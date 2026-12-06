import { Button } from '@/components/ui/button';
import InputError from '@/components/input-error';
import type { EditableRestaurant } from './restaurant-edit-form';
import { Link, useForm } from '@inertiajs/react';
import { useRef, useState, type FormEvent } from 'react';

export type LocationConfirmationProps = {
    canConfirmLocation: boolean;
    locationReadiness: { state: string; message: string };
    locationHistory: {
        data: {
            id: number;
            confirmed_by: number | null;
            confirmation_method: string | null;
            source_key: string;
            source_version: string;
            source_reference: string;
            verified_at: string;
            expires_at: string;
            invalidated_at: string | null;
            invalidated_by: number | null;
            location_snapshot: {
                name: string;
                address: string;
                locality_code: string;
                latitude: string;
                longitude: string;
            } | null;
        }[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};

export function RestaurantLocationConfirmation({
    restaurant,
    canConfirmLocation,
    locationReadiness,
    locationHistory,
    busy,
    dirty,
    onBusyChange,
}: LocationConfirmationProps & {
    restaurant: EditableRestaurant;
    busy: boolean;
    dirty: boolean;
    onBusyChange: (busy: boolean) => void;
}) {
    const form = useForm({
        expected_revision: restaurant.lifecycle_revision,
        expected_scope: restaurant.trust_scope_fingerprint,
        confirmation_method: '',
        source_reference: '',
        location_confirmed: false,
        reassess_by: '',
    });
    const pending = useRef(false);
    const [uncertain, setUncertain] = useState(false);
    function submit(event: FormEvent) {
        event.preventDefault();
        if (busy || dirty || pending.current || uncertain) return;
        pending.current = true;
        onBusyChange(true);
        form.post(`/admin/restaurants/${restaurant.id}/location-confirmation`, {
            preserveScroll: true,
            onHttpException: () => {
                setUncertain(true);
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                return false;
            },
            onCancel: () => setUncertain(true),
            onFinish: () => {
                pending.current = false;
                onBusyChange(false);
            },
        });
    }
    const fieldStyle =
        'mt-2 min-h-11 w-full min-w-0 rounded-lg border border-input bg-background p-3 text-foreground';
    return (
        <section
            aria-labelledby="location-confirmation-heading"
            className="min-w-0 space-y-5 rounded-2xl border bg-background p-5 sm:p-6"
        >
            <h2
                id="location-confirmation-heading"
                className="text-xl font-bold"
            >
                Location confirmation
            </h2>
            <p role="status">{locationReadiness.message}</p>
            <p className="text-sm text-muted-foreground">
                Confirm the saved restaurant location using reliable supporting
                information. A map marker alone is insufficient. This records an
                administrator review, not government-certified containment or
                independent boundary verification.
            </p>
            <dl className="space-y-2 text-sm wrap-anywhere">
                <div>
                    <dt className="font-semibold">
                        Saved establishment and address
                    </dt>
                    <dd>
                        {restaurant.name} ·{' '}
                        {restaurant.address || 'Address required'}
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold">Saved locality</dt>
                    <dd>
                        {restaurant.city} ·{' '}
                        {restaurant.locality_code ||
                            'Official locality required'}
                    </dd>
                </div>
                <div>
                    <dt className="font-semibold">Saved marker coordinates</dt>
                    <dd>
                        {restaurant.latitude ?? 'Latitude required'},{' '}
                        {restaurant.longitude ?? 'Longitude required'}
                    </dd>
                </div>
            </dl>
            {canConfirmLocation ? (
                <form onSubmit={submit} className="space-y-4">
                    {dirty && (
                        <p role="status" className="text-sm font-semibold">
                            Save your restaurant details, then reopen the draft
                            before confirming. Unsaved marker or address changes
                            cannot be confirmed.
                        </p>
                    )}
                    <fieldset
                        disabled={busy || dirty || uncertain}
                        className="min-w-0 space-y-4"
                    >
                        <label className="block">
                            Confirmation method
                            <select
                                aria-label="Confirmation method"
                                required
                                value={form.data.confirmation_method}
                                onChange={(event) =>
                                    form.setData(
                                        'confirmation_method',
                                        event.target.value,
                                    )
                                }
                                className={fieldStyle}
                            >
                                <option value="">
                                    Select supporting information
                                </option>
                                <option value="physical_visit">
                                    Physical visit
                                </option>
                                <option value="business_listing">
                                    Reliable business listing
                                </option>
                                <option value="official_local_information">
                                    Official local information
                                </option>
                                <option value="establishment_information">
                                    Confirmed establishment information
                                </option>
                            </select>
                            <InputError
                                message={form.errors.confirmation_method}
                            />
                        </label>
                        <label className="block">
                            Location source or reference
                            <textarea
                                aria-label="Location source or reference"
                                required
                                minLength={20}
                                maxLength={1000}
                                value={form.data.source_reference}
                                onChange={(event) =>
                                    form.setData(
                                        'source_reference',
                                        event.target.value,
                                    )
                                }
                                className={fieldStyle}
                                aria-describedby="location-source-help"
                            />
                            <span
                                id="location-source-help"
                                className="mt-1 block text-sm text-muted-foreground"
                            >
                                Identify what you checked and how it connects
                                this establishment, address, locality and
                                marker. If uncertain, leave the draft private.
                            </span>
                            <InputError
                                message={form.errors.source_reference}
                            />
                        </label>
                        <label className="block">
                            Location reassessment date
                            <input
                                type="date"
                                aria-label="Location reassessment date"
                                required
                                value={form.data.reassess_by}
                                onChange={(event) =>
                                    form.setData(
                                        'reassess_by',
                                        event.target.value,
                                    )
                                }
                                className={fieldStyle}
                                aria-describedby="location-date-help"
                            />
                            <span
                                id="location-date-help"
                                className="mt-1 block text-sm text-muted-foreground"
                            >
                                Choose a justified date from today onward.
                                Confirmation expires at the end of that date in
                                Asia/Manila; no date is chosen automatically.
                            </span>
                            <InputError message={form.errors.reassess_by} />
                        </label>
                        <label className="flex items-start gap-3 text-sm">
                            <input
                                type="checkbox"
                                required
                                checked={form.data.location_confirmed}
                                onChange={(event) =>
                                    form.setData(
                                        'location_confirmed',
                                        event.target.checked,
                                    )
                                }
                                className="mt-1 size-5 shrink-0"
                            />
                            <span>
                                I checked reliable supporting information and
                                confirm that the saved establishment, physical
                                address, selected Philippine locality and map
                                marker correspond.
                            </span>
                        </label>
                        <InputError message={form.errors.location_confirmed} />
                        <InputError
                            message={
                                form.errors.expected_revision ||
                                form.errors.expected_scope
                            }
                        />
                        <Button type="submit" className="min-h-11">
                            {form.processing
                                ? 'Confirming…'
                                : 'Confirm saved location'}
                        </Button>
                    </fieldset>
                    {uncertain && (
                        <p role="alert" className="text-sm text-destructive">
                            The location may have changed or the outcome is
                            uncertain. Reload this draft and check location
                            history before retrying.
                        </p>
                    )}
                </form>
            ) : (
                <p className="text-sm text-muted-foreground">
                    An active administrator with location-confirmation
                    permission and MFA must complete this review.
                </p>
            )}
            <details className="min-w-0 space-y-3 text-sm">
                <summary className="min-h-11 cursor-pointer font-semibold">
                    Location confirmation history
                </summary>
                {locationHistory.data.length === 0 && (
                    <p>No location confirmation or provider proof recorded.</p>
                )}
                <ol className="space-y-3">
                    {locationHistory.data.map((proof) => (
                        <li
                            key={proof.id}
                            className="space-y-2 rounded-lg border p-3 wrap-anywhere"
                        >
                            <p>
                                {proof.source_key === 'administrator-location'
                                    ? `Administrator confirmation · reviewer #${proof.confirmed_by}`
                                    : `Provider proof · ${proof.source_key}`}{' '}
                                · {proof.source_version}
                            </p>
                            <p>
                                Recorded: {proof.verified_at} · Expires:{' '}
                                {proof.expires_at}
                            </p>
                            <p>
                                {proof.confirmation_method?.replaceAll(
                                    '_',
                                    ' ',
                                )}{' '}
                                · {proof.source_reference}
                            </p>
                            {proof.invalidated_at && (
                                <p>
                                    Permanently invalidated:{' '}
                                    {proof.invalidated_at} · administrator #
                                    {proof.invalidated_by}
                                </p>
                            )}
                            {proof.location_snapshot && (
                                <details>
                                    <summary>
                                        Saved scope at confirmation
                                    </summary>
                                    <p>
                                        {proof.location_snapshot.name} ·{' '}
                                        {proof.location_snapshot.address} ·{' '}
                                        {proof.location_snapshot.locality_code}{' '}
                                        · {proof.location_snapshot.latitude},{' '}
                                        {proof.location_snapshot.longitude}
                                    </p>
                                </details>
                            )}
                        </li>
                    ))}
                </ol>
                <nav aria-label="Location history pages" className="flex gap-4">
                    {locationHistory.prev_page_url && (
                        <Link
                            href={locationHistory.prev_page_url}
                            aria-disabled={busy || dirty}
                            onClick={(event) => {
                                if (busy || dirty) event.preventDefault();
                            }}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Previous location history
                        </Link>
                    )}
                    {locationHistory.next_page_url && (
                        <Link
                            href={locationHistory.next_page_url}
                            aria-disabled={busy || dirty}
                            onClick={(event) => {
                                if (busy || dirty) event.preventDefault();
                            }}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Next location history
                        </Link>
                    )}
                </nav>
            </details>
        </section>
    );
}

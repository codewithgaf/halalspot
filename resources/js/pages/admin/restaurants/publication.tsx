import {
    RestaurantWorkspaceNavigation,
    type RestaurantWorkspaceLinks,
} from '@/components/admin/restaurants/restaurant-workspace-navigation';
import { Head, Link, useForm } from '@inertiajs/react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import InputError from '@/components/input-error';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

type Props = {
    workspaceLinks?: RestaurantWorkspaceLinks;
    restaurant: {
        id: number;
        name: string;
        slug: string;
        publication_status: 'draft' | 'published' | 'archived';
        lifecycle_revision: number;
    };
    locationReadiness?: { state: string; message: string };
    evidenceReadiness?: { state: string; message: string };
    readinessErrors: Record<string, string>;
    history: {
        data: {
            action: string;
            previous_status: string;
            new_status: string;
            reason: string;
            actor_id: number | null;
            created_at: string;
        }[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};
export default function RestaurantPublication({
    restaurant,
    readinessErrors,
    evidenceReadiness,
    locationReadiness,
    workspaceLinks,
    history,
}: Props) {
    return (
        <>
            <Head title={`Admin · Publication · ${restaurant.name}`} />
            <div className="mx-auto max-w-3xl space-y-6">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center underline"
                >
                    Back to restaurants
                </Link>
                <h1 className="text-2xl font-bold wrap-break-word">
                    Publication: {restaurant.name}
                </h1>
                <p>
                    Publication status:{' '}
                    <strong>{restaurant.publication_status}</strong>
                </p>
                <p className="text-sm text-muted-foreground">
                    Publication and halal classification are separate.
                    Publishing requires current acceptable evidence and current
                    Philippine location confirmation or approved provider proof.
                </p>
                <RestaurantWorkspaceNavigation
                    links={workspaceLinks}
                    current="publication"
                />
                {restaurant.publication_status !== 'draft' && (
                    <p className="text-sm text-muted-foreground">
                        Restaurant details can be edited only in a private
                        draft.
                    </p>
                )}
                <div className="flex flex-wrap gap-4">
                    {restaurant.publication_status === 'published' &&
                        Object.keys(readinessErrors).length === 0 && (
                            <Link
                                href={`/restaurants/${restaurant.slug}`}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                View public restaurant
                            </Link>
                        )}
                </div>
                <section
                    aria-labelledby="readiness-heading"
                    className="space-y-3 rounded-xl border bg-background p-5"
                >
                    <h2 id="readiness-heading" className="text-xl font-bold">
                        Publication readiness
                    </h2>
                    <dl className="space-y-3 text-sm">
                        <div>
                            <dt className="font-semibold">
                                Restaurant information
                            </dt>
                            <dd>
                                {[
                                    'place_type',
                                    'place',
                                    'country_code',
                                    'locality_code',
                                    'coordinates',
                                ].some((key) => key in readinessErrors)
                                    ? 'Incomplete — review restaurant details below.'
                                    : 'Complete'}
                            </dd>
                        </div>
                        <div>
                            <dt className="font-semibold">
                                Location confirmation
                            </dt>
                            <dd>
                                {locationReadiness?.message ??
                                    (readinessErrors.geography
                                        ? 'Location confirmation required.'
                                        : 'Current location requirement satisfied.')}
                            </dd>
                        </div>
                        {evidenceReadiness && (
                            <div>
                                <dt className="font-semibold">
                                    Current halal documentation:{' '}
                                    {evidenceReadiness.state.replaceAll(
                                        '_',
                                        ' ',
                                    )}
                                </dt>
                                <dd>{evidenceReadiness.message}</dd>
                            </div>
                        )}
                        <div>
                            <dt className="font-semibold">Overall readiness</dt>
                            <dd>
                                {Object.keys(readinessErrors).length > 0
                                    ? 'Not ready to publish'
                                    : 'Requirements satisfied — checked again when publishing.'}
                            </dd>
                        </div>
                    </dl>
                    {Object.keys(readinessErrors).length > 0 ? (
                        <ul className="list-inside list-disc space-y-2 text-sm">
                            {Object.entries(readinessErrors).map(
                                ([key, message]) => (
                                    <li key={key}>
                                        {message}{' '}
                                        {key === 'halal_evidence' &&
                                        workspaceLinks?.evidence ? (
                                            <Link
                                                href={workspaceLinks.evidence}
                                                className="font-semibold text-emerald-700 underline dark:text-emerald-400"
                                            >
                                                Review halal evidence
                                            </Link>
                                        ) : [
                                              'place',
                                              'country_code',
                                              'locality_code',
                                              'coordinates',
                                              'geography',
                                          ].includes(key) &&
                                          workspaceLinks?.details ? (
                                            <Link
                                                href={workspaceLinks.details}
                                                className="font-semibold text-emerald-700 underline dark:text-emerald-400"
                                            >
                                                Review restaurant details
                                            </Link>
                                        ) : null}
                                    </li>
                                ),
                            )}
                        </ul>
                    ) : (
                        <p>
                            Current server checks are satisfied. Eligibility is
                            rechecked when publishing.
                        </p>
                    )}
                </section>
                <div className="flex flex-wrap gap-3">
                    {(restaurant.publication_status === 'draft'
                        ? ['publish', 'archive']
                        : restaurant.publication_status === 'published'
                          ? ['unpublish', 'archive']
                          : ['restore']
                    ).map((action) => (
                        <LifecycleAction
                            key={`${action}-${restaurant.lifecycle_revision}`}
                            restaurant={restaurant}
                            action={action}
                            disabled={
                                action === 'publish' &&
                                Object.keys(readinessErrors).length > 0
                            }
                        />
                    ))}
                </div>
                <section className="space-y-3">
                    <h2 className="text-xl font-bold">Publication history</h2>
                    {history.data.length === 0 && (
                        <p>No lifecycle events recorded yet.</p>
                    )}
                    <ol className="space-y-3">
                        {history.data.map((event, index) => (
                            <li
                                key={index}
                                className="rounded-xl border p-4 text-sm"
                            >
                                <p>
                                    {event.action} · {event.previous_status} →{' '}
                                    {event.new_status} · {event.created_at}
                                </p>
                                <p>{event.reason}</p>
                            </li>
                        ))}
                    </ol>
                    <nav
                        aria-label="Publication history pages"
                        className="flex gap-4"
                    >
                        {history.prev_page_url && (
                            <Link
                                href={history.prev_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Previous history
                            </Link>
                        )}
                        {history.next_page_url && (
                            <Link
                                href={history.next_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Next history
                            </Link>
                        )}
                    </nav>
                </section>
            </div>
        </>
    );
}
function LifecycleAction({
    restaurant,
    action,
    disabled,
}: {
    restaurant: Props['restaurant'];
    action: string;
    disabled: boolean;
}) {
    const form = useForm({
        action,
        expected_revision: restaurant.lifecycle_revision,
        reason: '',
    });
    const pending = useRef(false);
    const [open, setOpen] = useState(false);
    const [uncertain, setUncertain] = useState(false);
    const [error, setError] = useState('');
    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || uncertain) return;
        pending.current = true;
        form.patch(`/admin/restaurants/${restaurant.id}/publication`, {
            preserveScroll: true,
            onSuccess: () => setOpen(false),
            onHttpException: () => {
                setUncertain(true);
                setError(
                    'Restaurant changed or the outcome is uncertain. Reload publication history before retrying.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Reload publication history to confirm the outcome.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Action interrupted. Reload publication history before retrying.',
                );
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    return (
        <Dialog
            open={open}
            onOpenChange={(value) => {
                if (!pending.current) setOpen(value);
            }}
        >
            <DialogTrigger asChild>
                <Button
                    variant={action === 'publish' ? 'default' : 'outline'}
                    disabled={disabled}
                    className="capitalize"
                >
                    {action === 'restore' ? 'Restore to draft' : action}
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="capitalize">
                        {action} restaurant?
                    </DialogTitle>
                    <DialogDescription>
                        {action === 'publish'
                            ? 'The server rechecks current evidence and Philippine geography before public visibility.'
                            : action === 'restore'
                              ? 'Restoration returns the restaurant to a private draft. Republication requires fresh checks.'
                              : 'The restaurant becomes unavailable publicly. Its identity, photos, classifications, saved associations and evidence history are retained.'}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={submit} className="space-y-4">
                    <fieldset
                        disabled={form.processing || uncertain}
                        className="space-y-4"
                    >
                        <label className="block">
                            Reason
                            <textarea
                                required
                                minLength={10}
                                maxLength={1000}
                                value={form.data.reason}
                                onChange={(event) =>
                                    form.setData('reason', event.target.value)
                                }
                                className="mt-2 w-full rounded-lg border bg-background p-3"
                            />
                            <InputError message={form.errors.reason} />
                        </label>
                        {Object.entries(form.errors)
                            .filter(([key]) => key !== 'reason')
                            .map(([key, message]) => (
                                <p
                                    key={key}
                                    role="alert"
                                    className="text-sm text-destructive"
                                >
                                    {message}
                                </p>
                            ))}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit">
                                {form.processing
                                    ? 'Updating…'
                                    : 'Confirm action'}
                            </Button>
                        </DialogFooter>
                    </fieldset>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </form>
            </DialogContent>
        </Dialog>
    );
}

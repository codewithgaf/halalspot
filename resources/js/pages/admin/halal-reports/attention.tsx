import { Head, Link } from '@inertiajs/react';

type Page<T> = {
    data: T[];
    prev_page_url: string | null;
    next_page_url: string | null;
};
export default function EvidenceAttention({
    renewals,
    unavailable,
}: {
    renewals: Page<{
        id: number;
        place_id: number;
        name: string;
        kind: string;
        review_type?: string;
        due: string;
        window: string;
    }>;
    unavailable: Page<{ id: number; name: string }>;
}) {
    return (
        <>
            <Head title="Admin · Evidence attention" />
            <div className="mx-auto max-w-4xl space-y-6">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center underline"
                >
                    Back to restaurants
                </Link>
                <h1 className="text-2xl font-bold">Evidence attention</h1>
                <p className="text-sm text-muted-foreground">
                    Renewal reminders start 30 days before the deadline and
                    become urgent at 7 days. Expiration and eligibility are
                    checked on every public request even if this workspace is
                    not opened.
                </p>
                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">
                        Renewal and reassessment reminders
                    </h2>
                    {renewals.data.length === 0 && (
                        <p>No renewals due within 30 days.</p>
                    )}
                    {renewals.data.map((evidence) => (
                        <article
                            key={evidence.id}
                            className="rounded-xl border bg-background p-4"
                        >
                            <h3 className="font-semibold">{evidence.name}</h3>
                            <p className="mt-2 text-sm">
                                {evidence.window} ·{' '}
                                {evidence.review_type ?? evidence.kind} · Due{' '}
                                {evidence.due} (Manila date)
                            </p>
                            <Link
                                href={`/admin/restaurants/${evidence.place_id}/evidence`}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Review evidence and submit renewal
                            </Link>
                        </article>
                    ))}
                    <nav
                        aria-label="Renewal reminder pages"
                        className="flex gap-4"
                    >
                        {renewals.prev_page_url && (
                            <Link
                                href={renewals.prev_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Previous reminders
                            </Link>
                        )}
                        {renewals.next_page_url && (
                            <Link
                                href={renewals.next_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Next reminders
                            </Link>
                        )}
                    </nav>
                </section>
                <section className="space-y-4">
                    <h2 className="text-xl font-semibold">
                        Published records currently unavailable
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        These records retain their publication history and saved
                        associations. Review evidence and geography before
                        public visibility can resume.
                    </p>
                    {unavailable.data.length === 0 && (
                        <p>No unavailable published records.</p>
                    )}
                    {unavailable.data.map((place) => (
                        <p key={place.id}>
                            <Link
                                href={`/admin/restaurants/${place.id}/publication`}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                {place.name}: review publication readiness
                            </Link>
                        </p>
                    ))}
                    <nav
                        aria-label="Unavailable restaurant pages"
                        className="flex gap-4"
                    >
                        {unavailable.prev_page_url && (
                            <Link
                                href={unavailable.prev_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Previous unavailable records
                            </Link>
                        )}
                        {unavailable.next_page_url && (
                            <Link
                                href={unavailable.next_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Next unavailable records
                            </Link>
                        )}
                    </nav>
                </section>
            </div>
        </>
    );
}

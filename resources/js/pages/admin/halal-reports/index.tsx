import { Head, Link, router, useForm } from '@inertiajs/react';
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

type Report = {
    id: number;
    place_id: number;
    restaurant_name: string;
    category: string;
    description: string;
    status: string;
    revision: number;
    created_at: string;
    history: {
        previous_status: string;
        new_status: string;
        reason: string;
        actor_id: number | null;
        created_at: string;
    }[];
};
export default function HalalReports({
    reports,
    status,
}: {
    reports: {
        data: Report[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    status: string;
}) {
    return (
        <>
            <Head title="Admin · Halal information reports" />
            <div className="mx-auto max-w-4xl space-y-6">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center underline"
                >
                    Back to restaurants
                </Link>
                <h1 className="text-2xl font-bold">
                    Private halal information reports
                </h1>
                <p className="text-sm text-muted-foreground">
                    An allegation is not proof. Investigate with authoritative
                    sources; resolving a report does not automatically change
                    evidence or public classification. Evidence decisions
                    require separate verification permission.
                </p>
                <label className="block text-sm font-semibold">
                    Report status
                    <select
                        className="ml-3 min-h-11 rounded-lg border bg-background px-3"
                        value={status}
                        onChange={(event) =>
                            router.get('/admin/halal-reports', {
                                status: event.target.value,
                            })
                        }
                    >
                        {['open', 'reviewing', 'resolved', 'dismissed'].map(
                            (value) => (
                                <option key={value} value={value}>
                                    {value}
                                </option>
                            ),
                        )}
                    </select>
                </label>
                {reports.data.length === 0 && <p>No reports in this status.</p>}
                {reports.data.map((report) => (
                    <ReportReview
                        key={`${report.id}-${report.revision}`}
                        report={report}
                    />
                ))}
                <nav aria-label="Report pages" className="flex gap-4">
                    {reports.prev_page_url && (
                        <Link
                            href={reports.prev_page_url}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Previous reports
                        </Link>
                    )}
                    {reports.next_page_url && (
                        <Link
                            href={reports.next_page_url}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Next reports
                        </Link>
                    )}
                </nav>
            </div>
        </>
    );
}
function ReportReview({ report }: { report: Report }) {
    const form = useForm({
        status: report.status === 'reviewing' ? 'resolved' : 'reviewing',
        expected_revision: report.revision,
        reason: '',
    });
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');
    const [uncertain, setUncertain] = useState(false);
    const pending = useRef(false);
    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || uncertain) return;
        pending.current = true;
        form.patch(`/admin/halal-reports/${report.id}`, {
            preserveScroll: true,
            onSuccess: () => setOpen(false),
            onHttpException: () => {
                setUncertain(true);
                setError(
                    'Report changed or the outcome is uncertain. Reload the report queue before retrying.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Reload the report queue to confirm the outcome.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Decision interrupted. Reload the report queue before retrying.',
                );
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    return (
        <article className="space-y-4 rounded-xl border bg-background p-5 wrap-break-word">
            <h2 className="text-lg font-semibold">
                Report #{report.id}: {report.restaurant_name}
            </h2>
            <p className="text-sm">
                {report.category.replaceAll('_', ' ')} · {report.status} ·{' '}
                {report.created_at}
            </p>
            <p className="whitespace-pre-wrap">{report.description}</p>
            <Link
                href={`/admin/restaurants/${report.place_id}/evidence`}
                className="inline-flex min-h-11 items-center underline"
            >
                Review restaurant evidence
            </Link>
            <Dialog
                open={open}
                onOpenChange={(value) => {
                    if (!pending.current) setOpen(value);
                }}
            >
                <DialogTrigger asChild>
                    <Button type="button" variant="outline">
                        Review report #{report.id}
                    </Button>
                </DialogTrigger>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Record report review</DialogTitle>
                        <DialogDescription>
                            Explain the investigation and outcome. This action
                            records report handling and does not issue, approve
                            or revoke certification.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-4">
                        <fieldset
                            disabled={form.processing || uncertain}
                            className="space-y-4"
                        >
                            <label className="block">
                                Report outcome
                                <select
                                    className="mt-2 min-h-11 w-full rounded-lg border bg-background px-3"
                                    value={form.data.status}
                                    onChange={(event) =>
                                        form.setData(
                                            'status',
                                            event.target.value,
                                        )
                                    }
                                >
                                    {['reviewing', 'resolved', 'dismissed'].map(
                                        (value) => (
                                            <option key={value} value={value}>
                                                {value}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </label>
                            <label className="block">
                                Investigation reason
                                <textarea
                                    required
                                    minLength={20}
                                    maxLength={5000}
                                    value={form.data.reason}
                                    onChange={(event) =>
                                        form.setData(
                                            'reason',
                                            event.target.value,
                                        )
                                    }
                                    className="mt-2 min-h-24 w-full rounded-lg border bg-background p-3"
                                />
                                <InputError message={form.errors.reason} />
                            </label>
                            <InputError message={form.errors.status} />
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
                                        ? 'Recording…'
                                        : 'Confirm report decision'}
                                </Button>
                            </DialogFooter>
                        </fieldset>
                        {error && (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                {error}
                            </p>
                        )}
                    </form>
                </DialogContent>
            </Dialog>
            <ol
                aria-label={`Recent decisions for report ${report.id}`}
                className="space-y-3 text-sm"
            >
                {report.history.map((event, index) => (
                    <li key={index}>
                        <p>
                            {event.previous_status} → {event.new_status} ·
                            Reviewer {event.actor_id ?? 'account removed'} ·{' '}
                            {event.created_at}
                        </p>
                        <p>{event.reason}</p>
                    </li>
                ))}
            </ol>
        </article>
    );
}

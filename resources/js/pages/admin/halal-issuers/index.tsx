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

type Issuer = {
    id: number;
    key: string;
    name: string;
    status: string;
    revision: number;
    currently_eligible: boolean;
    accreditation_reference: string | null;
    accreditation_source: string | null;
    verification_source: string | null;
    certification_scope: string | null;
    valid_from: string | null;
    valid_until: string | null;
    verified_on: string | null;
    reassess_by: string | null;
    audits: {
        previous_status: string;
        new_status: string;
        actor_id: number | null;
        reason: string;
        created_at: string;
    }[];
};
const inputStyle =
    'mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-emerald-500';

export default function IssuerRegistry({
    issuers,
}: {
    issuers: {
        data: Issuer[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
}) {
    const form = useForm({ key: '', name: '' });
    const pending = useRef(false);
    const [error, setError] = useState('');
    const [uncertain, setUncertain] = useState(false);
    function create(event: FormEvent) {
        event.preventDefault();
        if (pending.current || uncertain) return;
        pending.current = true;
        form.post('/admin/halal-issuers', {
            preserveScroll: true,
            onSuccess: () => form.reset(),
            onHttpException: () => {
                setUncertain(true);
                setError(
                    'Unable to confirm creation. Reload the registry before retrying.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Reload the registry before retrying.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Creation interrupted. Reload the registry before retrying.',
                );
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    return (
        <>
            <Head title="Admin · Halal issuer registry" />
            <div className="mx-auto max-w-4xl space-y-6">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center underline"
                >
                    Back to restaurants
                </Link>
                <header>
                    <h1 className="text-2xl font-bold">
                        Halal issuer registry
                    </h1>
                    <p className="mt-3 text-sm text-muted-foreground">
                        Candidate names do not establish accreditation. Activate
                        only after current authoritative accreditation, relevant
                        establishment scope and official verification channels
                        have been checked. Reassessment is required within 180
                        calendar days.
                    </p>
                </header>
                <form
                    onSubmit={create}
                    className="space-y-4 rounded-xl border bg-background p-5"
                >
                    <h2 className="font-bold">Register a candidate</h2>
                    <fieldset
                        disabled={form.processing || uncertain}
                        className="space-y-4"
                    >
                        <label className="block">
                            Stable key
                            <input
                                className={inputStyle}
                                required
                                maxLength={100}
                                pattern="[a-z0-9_-]+"
                                value={form.data.key}
                                onChange={(event) =>
                                    form.setData('key', event.target.value)
                                }
                            />
                            <InputError message={form.errors.key} />
                        </label>
                        <label className="block">
                            Organization name
                            <input
                                className={inputStyle}
                                required
                                maxLength={255}
                                value={form.data.name}
                                onChange={(event) =>
                                    form.setData('name', event.target.value)
                                }
                            />
                            <InputError message={form.errors.name} />
                        </label>
                        <Button type="submit">
                            Register pending candidate
                        </Button>
                    </fieldset>
                    {error && (
                        <p role="alert" className="text-sm text-destructive">
                            {error}
                        </p>
                    )}
                </form>
                <section aria-label="Issuer assessments" className="space-y-5">
                    {issuers.data.length === 0 && (
                        <p>
                            No issuers registered. Certification approval
                            remains closed.
                        </p>
                    )}
                    {issuers.data.map((issuer) => (
                        <IssuerAssessment
                            key={`${issuer.id}-${issuer.revision}`}
                            issuer={issuer}
                        />
                    ))}
                </section>
                <nav aria-label="Issuer pages" className="flex justify-between">
                    {issuers.prev_page_url && (
                        <Link
                            href={issuers.prev_page_url}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Previous issuers
                        </Link>
                    )}
                    {issuers.next_page_url && (
                        <Link
                            href={issuers.next_page_url}
                            className="inline-flex min-h-11 items-center underline"
                        >
                            Next issuers
                        </Link>
                    )}
                </nav>
            </div>
        </>
    );
}

function IssuerAssessment({ issuer }: { issuer: Issuer }) {
    const form = useForm({
        status: 'inactive',
        expected_revision: issuer.revision,
        reason: '',
        accreditation_reference: issuer.accreditation_reference ?? '',
        accreditation_source: issuer.accreditation_source ?? '',
        verification_source: issuer.verification_source ?? '',
        certification_scope: issuer.certification_scope ?? '',
        valid_from: issuer.valid_from ?? '',
        valid_until: issuer.valid_until ?? '',
        reassess_by: '',
        scope_confirmed: false,
        material_scope_change: false,
    });
    const [open, setOpen] = useState(false);
    const pending = useRef(false);
    const [error, setError] = useState('');
    const [uncertain, setUncertain] = useState(false);
    const active = form.data.status === 'active';
    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || uncertain) return;
        pending.current = true;
        form.patch(`/admin/halal-issuers/${issuer.id}`, {
            preserveScroll: true,
            onSuccess: () => setOpen(false),
            onHttpException: () => {
                setUncertain(true);
                setError(
                    'Issuer changed or the outcome is uncertain. Reload the registry before reassessing.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Reload the registry to confirm the outcome.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Assessment interrupted. Reload the registry to confirm the outcome.',
                );
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    return (
        <article className="min-w-0 space-y-3 rounded-xl border bg-background p-5 wrap-break-word">
            <h2 className="text-lg font-bold">{issuer.name}</h2>
            <p>
                {issuer.status} ·{' '}
                {issuer.currently_eligible
                    ? 'Currently eligible'
                    : 'Ineligible for certification approval'}
            </p>
            <p className="text-sm">
                Verified: {issuer.verified_on ?? 'Never'} · Reassess by:{' '}
                {issuer.reassess_by ?? 'Not assessed'}
            </p>
            <Dialog
                open={open}
                onOpenChange={(value) => {
                    if (!pending.current) setOpen(value);
                }}
            >
                <DialogTrigger asChild>
                    <Button variant="outline">Assess {issuer.key}</Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Assess {issuer.name}</DialogTitle>
                        <DialogDescription>
                            Record an accountable assessment. Approval requires
                            current accreditation and relevant scope; a product
                            certificate alone does not cover an entire
                            restaurant. Suspension, deactivation or changed
                            scope requires fresh certificate evidence review
                            before earlier verified claims can return.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submit} className="space-y-4">
                        <fieldset
                            disabled={form.processing || uncertain}
                            className="space-y-4"
                        >
                            <label className="block">
                                Decision
                                <select
                                    className={inputStyle}
                                    value={form.data.status}
                                    onChange={(event) =>
                                        form.setData(
                                            'status',
                                            event.target.value,
                                        )
                                    }
                                >
                                    <option value="inactive">Deactivate</option>
                                    <option value="suspended">Suspend</option>
                                    <option value="active">
                                        Approve or reassess
                                    </option>
                                </select>
                                <InputError message={form.errors.status} />
                            </label>
                            <label className="block">
                                Private assessment reason
                                <textarea
                                    className={inputStyle}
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
                                />
                                <InputError message={form.errors.reason} />
                            </label>
                            {active && (
                                <>
                                    {(
                                        [
                                            [
                                                'accreditation_reference',
                                                'Accreditation reference',
                                            ],
                                            [
                                                'accreditation_source',
                                                'NCMF or DTI/PAB accreditation source (HTTPS)',
                                            ],
                                            [
                                                'verification_source',
                                                'Official issuer registry or independently confirmed contact',
                                            ],
                                            [
                                                'certification_scope',
                                                'Accreditation and establishment certification scope',
                                            ],
                                        ] as const
                                    ).map(([key, label]) => (
                                        <label key={key} className="block">
                                            {label}
                                            <textarea
                                                className={inputStyle}
                                                required
                                                maxLength={
                                                    key ===
                                                    'certification_scope'
                                                        ? 5000
                                                        : key ===
                                                            'accreditation_reference'
                                                          ? 255
                                                          : 1000
                                                }
                                                value={form.data[key]}
                                                onChange={(event) =>
                                                    form.setData(
                                                        key,
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={form.errors[key]}
                                            />
                                        </label>
                                    ))}
                                    {(
                                        [
                                            [
                                                'valid_from',
                                                'Accreditation valid from',
                                            ],
                                            [
                                                'valid_until',
                                                'Accreditation valid until',
                                            ],
                                            [
                                                'reassess_by',
                                                'Reassess by (within 180 days, Manila date)',
                                            ],
                                        ] as const
                                    ).map(([key, label]) => (
                                        <label key={key} className="block">
                                            {label}
                                            <input
                                                type="date"
                                                required
                                                className={inputStyle}
                                                value={form.data[key]}
                                                onChange={(event) =>
                                                    form.setData(
                                                        key,
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={form.errors[key]}
                                            />
                                        </label>
                                    ))}
                                    <label className="flex min-h-11 items-start gap-3 text-sm">
                                        <input
                                            type="checkbox"
                                            required
                                            checked={form.data.scope_confirmed}
                                            onChange={(event) =>
                                                form.setData(
                                                    'scope_confirmed',
                                                    event.target.checked,
                                                )
                                            }
                                            className="mt-1 size-4"
                                        />
                                        Current accreditation, relevant scope
                                        and official verification channel are
                                        established.
                                    </label>
                                    <InputError
                                        message={form.errors.scope_confirmed}
                                    />
                                    <label className="flex min-h-11 items-start gap-3 text-sm">
                                        <input
                                            type="checkbox"
                                            checked={
                                                form.data.material_scope_change
                                            }
                                            onChange={(event) =>
                                                form.setData(
                                                    'material_scope_change',
                                                    event.target.checked,
                                                )
                                            }
                                            className="mt-1 size-4"
                                        />
                                        Material accreditation scope change,
                                        even if the scope wording is unchanged.
                                        Updated scope wording also requires
                                        certificate reassessment automatically.
                                    </label>
                                    <InputError
                                        message={
                                            form.errors.material_scope_change
                                        }
                                    />
                                </>
                            )}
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
                                        : 'Confirm issuer assessment'}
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
                aria-label={`Recent issuer history for ${issuer.key}`}
                className="space-y-2 text-sm"
            >
                {issuer.audits.map((audit, index) => (
                    <li key={index}>
                        <p>
                            {audit.previous_status} → {audit.new_status} ·{' '}
                            {audit.created_at} · Reviewer{' '}
                            {audit.actor_id ?? 'account removed'}
                        </p>
                        <p>{audit.reason}</p>
                    </li>
                ))}
            </ol>
        </article>
    );
}

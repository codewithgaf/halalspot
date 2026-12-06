import { IssuerSelector, type IssuerOption } from './issuer-selector';
import { useForm } from '@inertiajs/react';
import { useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import InputError from '@/components/input-error';

const inputStyle =
    'mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-emerald-500';
type Data = {
    kind: 'certification' | 'declaration';
    source: string;
    branch_scope: string;
    issuer_key: string;
    certificate_reference: string;
    issued_on: string;
    meat_ingredient_sources: string;
    preparation_handling: string;
    pork_alcohol: string;
    cross_contamination: string;
    supporting_information: string;
    accuracy_attested: boolean;
    changes_agreed: boolean;
    declarant_name: string;
    declarant_capacity: string;
    declared_on: string;
    valid_from: string;
    valid_until: string;
    document: File | null;
};
type TextField = Exclude<
    keyof Data,
    'kind' | 'document' | 'accuracy_attested' | 'changes_agreed'
>;

export function EvidenceSubmission({
    restaurantId,
    enabled,
    issuers = [],
    canRegisterIssuer = false,
}: {
    restaurantId: number;
    enabled: boolean;
    issuers?: IssuerOption[];
    canRegisterIssuer?: boolean;
}) {
    const form = useForm<Data>({
        kind: 'certification',
        source: '',
        branch_scope: '',
        issuer_key: '',
        certificate_reference: '',
        issued_on: '',
        meat_ingredient_sources: '',
        preparation_handling: '',
        pork_alcohol: '',
        cross_contamination: '',
        supporting_information: '',
        accuracy_attested: false,
        changes_agreed: false,
        declarant_name: '',
        declarant_capacity: '',
        declared_on: '',
        valid_from: '',
        valid_until: '',
        document: null,
    });
    const pending = useRef(false);
    const [uncertain, setUncertain] = useState(false);
    const [error, setError] = useState('');
    const element = useRef<HTMLFormElement>(null);
    const file = useRef<HTMLInputElement>(null);

    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || !enabled || uncertain) return;
        pending.current = true;
        setError('');
        form.post(`/admin/restaurants/${restaurantId}/evidence`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                form.reset();
                if (file.current) file.current.value = '';
            },
            onError: () =>
                requestAnimationFrame(() =>
                    element.current
                        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
                        ?.focus(),
                ),
            onHttpException: () => {
                setUncertain(true);
                setError(
                    'Unable to confirm submission. Reload this workspace and check history before submitting again.',
                );
                return false;
            },
            onNetworkError: () => {
                setUncertain(true);
                setError(
                    'Connection interrupted. Reload and check history before submitting again.',
                );
                return false;
            },
            onCancel: () => {
                setUncertain(true);
                setError(
                    'Submission interrupted. Reload and check history before submitting again.',
                );
            },
            onFinish: () => {
                pending.current = false;
            },
        });
    }
    function field(name: TextField, label: string, type = 'text') {
        const id = `evidence-${name}`;
        return (
            <div key={name}>
                <label htmlFor={id} className="text-sm font-semibold">
                    {label}
                </label>
                <input
                    id={id}
                    type={type}
                    required
                    value={form.data[name]}
                    onChange={(event) => form.setData(name, event.target.value)}
                    aria-invalid={Boolean(form.errors[name])}
                    aria-describedby={
                        form.errors[name] ? `${id}-error` : undefined
                    }
                    className={inputStyle}
                    maxLength={
                        type === 'text'
                            ? name === 'source' || name === 'branch_scope'
                                ? 1000
                                : 255
                            : undefined
                    }
                />
                <InputError id={`${id}-error`} message={form.errors[name]} />
            </div>
        );
    }
    return (
        <form
            ref={element}
            onSubmit={submit}
            aria-busy={form.processing}
            className="space-y-4 rounded-2xl border border-border bg-background p-5 sm:p-6"
        >
            <h2 className="text-xl font-bold">Submit private evidence</h2>
            <p className="text-sm text-muted-foreground">
                Enter the dates printed on the document, including its expiry
                date. Submission remains private and does not establish accepted
                evidence.
            </p>
            {!enabled && (
                <p role="status" className="text-sm">
                    Evidence intake awaits an approved privacy and retention
                    policy.
                </p>
            )}
            <fieldset
                disabled={!enabled || form.processing || uncertain}
                className="space-y-4"
            >
                <div>
                    <label
                        htmlFor="evidence-kind"
                        className="text-sm font-semibold"
                    >
                        Evidence type
                    </label>
                    <select
                        id="evidence-kind"
                        value={form.data.kind}
                        onChange={(event) =>
                            form.setData(
                                'kind',
                                event.target.value === 'declaration'
                                    ? 'declaration'
                                    : 'certification',
                            )
                        }
                        className={inputStyle}
                    >
                        <option value="certification">
                            Halal certificate for review
                        </option>
                        <option value="declaration">
                            Owner or authorized representative declaration
                        </option>
                    </select>
                    <InputError message={form.errors.kind} />
                </div>
                {field('source', 'Source and provenance')}
                {field(
                    'branch_scope',
                    'Establishment, branch and evidence scope',
                )}
                {form.data.kind === 'certification' ? (
                    <>
                        <IssuerSelector
                            issuers={issuers}
                            value={form.data.issuer_key}
                            onChange={(value) =>
                                form.setData('issuer_key', value)
                            }
                            error={form.errors.issuer_key}
                            canRegister={canRegisterIssuer}
                        />
                        {field(
                            'certificate_reference',
                            'Certificate reference',
                        )}
                        {field(
                            'issued_on',
                            'Certificate issuance date',
                            'date',
                        )}
                    </>
                ) : (
                    <>
                        {field('declarant_name', 'Declarant name')}
                        {field(
                            'declarant_capacity',
                            'Declarant authority or capacity',
                        )}
                        {field('declared_on', 'Declaration date', 'date')}
                        {field(
                            'meat_ingredient_sources',
                            'Meat and ingredient sourcing',
                        )}
                        {field(
                            'preparation_handling',
                            'Food preparation and handling practices',
                        )}
                        {field(
                            'pork_alcohol',
                            'Pork and alcohol presence or handling',
                        )}
                        {field(
                            'cross_contamination',
                            'Cross-contamination prevention',
                        )}
                        {field(
                            'supporting_information',
                            'Supporting documentation and information',
                        )}
                        {(
                            [
                                [
                                    'accuracy_attested',
                                    'The owner or representative declares accuracy and responsibility.',
                                ],
                                [
                                    'changes_agreed',
                                    'The owner or representative agrees to notify HalalSpot of material changes.',
                                ],
                            ] as const
                        ).map(([key, label]) => (
                            <div key={key}>
                                <label className="flex min-h-11 items-start gap-3 text-sm">
                                    <input
                                        type="checkbox"
                                        required
                                        checked={form.data[key]}
                                        onChange={(event) =>
                                            form.setData(
                                                key,
                                                event.target.checked,
                                            )
                                        }
                                        className="mt-1 size-4 shrink-0"
                                    />
                                    {label}
                                </label>
                                <InputError message={form.errors[key]} />
                            </div>
                        ))}
                    </>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                    {field('valid_from', 'Valid from (Manila date)', 'date')}
                    {field(
                        'valid_until',
                        'Valid until, inclusive (Manila date)',
                        'date',
                    )}
                </div>
                <div>
                    <label
                        htmlFor="evidence-document"
                        className="text-sm font-semibold"
                    >
                        Redacted evidence document
                    </label>
                    <input
                        ref={file}
                        id="evidence-document"
                        type="file"
                        required
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        onChange={(event) =>
                            form.setData(
                                'document',
                                event.target.files?.[0] ?? null,
                            )
                        }
                        aria-invalid={Boolean(form.errors.document)}
                        aria-describedby="evidence-document-help evidence-document-error"
                        className={inputStyle}
                    />
                    <p
                        id="evidence-document-help"
                        className="mt-2 text-sm text-muted-foreground"
                    >
                        PDF, JPEG, PNG or WebP, up to 5 MiB. Remove personal
                        identifiers. Do not upload identity documents.
                    </p>
                    <InputError
                        id="evidence-document-error"
                        message={form.errors.document}
                    />
                </div>
                <Button type="submit" disabled={form.processing}>
                    {form.processing ? 'Submitting…' : 'Submit for review'}
                </Button>
            </fieldset>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
        </form>
    );
}

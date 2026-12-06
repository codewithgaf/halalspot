import { useForm } from '@inertiajs/react';
import { useRef, useState, type FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

export type PrivateEvidence = {
    id: number;
    kind: 'certification' | 'declaration';
    source: string;
    branch_scope: string;
    issuer_key: string | null;
    issuer_name?: string | null;
    certificate_reference: string | null;
    issued_on: string | null;
    declaration_details: Record<string, string | boolean> | null;
    declarant_name: string | null;
    declarant_capacity: string | null;
    declared_on: string | null;
    valid_from: string;
    valid_until: string;
    submitted_at: string;
    document_url: string;
    latest_decision_id: number | null;
    decisions: {
        id: number;
        decision: string;
        reason: string;
        source_reference: string | null;
        review_policy_version: string | null;
        reassess_by: string | null;
        reviewed_by: number | null;
        decided_at: string;
    }[];
};
const inputStyle =
    'mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-emerald-500';

export function EvidenceReview({
    restaurantId,
    evidence,
    canReview,
    approvalEnabled,
    canReviewDocuments = false,
    documentReviewEnabled = false,
}: {
    restaurantId: number;
    evidence: PrivateEvidence;
    canReview: boolean;
    approvalEnabled: boolean;
    canReviewDocuments?: boolean;
    documentReviewEnabled?: boolean;
}) {
    const latest = evidence.decisions[0];
    const canDecide =
        latest?.decision === 'approved'
            ? canReview
            : (canReview || canReviewDocuments) &&
              (!latest || latest.decision === 'document_accepted');
    const [open, setOpen] = useState(false);
    const [error, setError] = useState('');
    const [uncertain, setUncertain] = useState(false);
    const pending = useRef(false);
    const element = useRef<HTMLFormElement>(null);
    const form = useForm({
        decision: latest ? 'invalidated' : 'correction_requested',
        reason: '',
        source_reference: '',
        expected_decision_id: evidence.latest_decision_id,
        scope_confirmed: false,
        provenance_confirmed: false,
        current_validity_confirmed: false,
        document_readable: false,
        issuer_identified: false,
        reference_matches: false,
        dates_match: false,
        no_material_concerns: false,
    });
    const documenting = form.data.decision === 'document_accepted';
    const approving = form.data.decision === 'approved' || documenting;
    function submit(event: FormEvent) {
        event.preventDefault();
        if (pending.current || uncertain) return;
        pending.current = true;
        setError('');
        form.post(
            `/admin/restaurants/${restaurantId}/evidence/${evidence.id}/decisions`,
            {
                preserveScroll: true,
                onSuccess: () => setOpen(false),
                onError: () =>
                    requestAnimationFrame(() =>
                        element.current
                            ?.querySelector<HTMLElement>(
                                '[aria-invalid="true"]',
                            )
                            ?.focus(),
                    ),
                onHttpException: () => {
                    setUncertain(true);
                    setError(
                        'The decision could not be confirmed or this record changed. Reload history before deciding again.',
                    );
                    return false;
                },
                onNetworkError: () => {
                    setUncertain(true);
                    setError(
                        'Connection interrupted. Reload history to confirm the outcome before deciding again.',
                    );
                    return false;
                },
                onCancel: () => {
                    setUncertain(true);
                    setError(
                        'Decision interrupted. Reload history before deciding again.',
                    );
                },
                onFinish: () => {
                    pending.current = false;
                },
            },
        );
    }
    return (
        <article className="min-w-0 space-y-4 rounded-2xl border border-border bg-background p-5 wrap-break-word sm:p-6">
            <h3 className="font-bold">
                Evidence #{evidence.id} ·{' '}
                {evidence.kind === 'certification'
                    ? 'Certification submission'
                    : 'Owner declaration'}
            </h3>
            <p>
                Review status:{' '}
                {latest?.decision.replaceAll('_', ' ') ?? 'Pending review'}
            </p>
            <dl className="space-y-2 text-sm">
                <div>
                    <dt className="font-semibold">Source</dt>
                    <dd>{evidence.source}</dd>
                </div>
                <div>
                    <dt className="font-semibold">Branch and scope</dt>
                    <dd>{evidence.branch_scope}</dd>
                </div>
                {evidence.kind === 'certification' ? (
                    <div>
                        <dt className="font-semibold">
                            Issuer and certificate reference
                        </dt>
                        <dd>
                            {evidence.issuer_name ?? evidence.issuer_key} ·{' '}
                            {evidence.certificate_reference} · Issued{' '}
                            {evidence.issued_on}
                        </dd>
                    </div>
                ) : (
                    <div>
                        <dt className="font-semibold">Declaration</dt>
                        <dd>
                            {evidence.declarant_name} ·{' '}
                            {evidence.declarant_capacity} ·{' '}
                            {evidence.declared_on}
                        </dd>
                    </div>
                )}
                <div>
                    <dt className="font-semibold">
                        Validity (inclusive Manila dates)
                    </dt>
                    <dd>
                        {evidence.valid_from} to {evidence.valid_until}
                    </dd>
                </div>
            </dl>
            {evidence.declaration_details && (
                <dl className="space-y-2 text-sm">
                    {Object.entries(evidence.declaration_details).map(
                        ([key, value]) => (
                            <div key={key}>
                                <dt className="font-semibold">
                                    {key.replaceAll('_', ' ')}
                                </dt>
                                <dd>
                                    {typeof value === 'boolean'
                                        ? value
                                            ? 'Confirmed'
                                            : 'Not confirmed'
                                        : value}
                                </dd>
                            </div>
                        ),
                    )}
                </dl>
            )}
            <a
                href={evidence.document_url}
                className="inline-flex min-h-11 items-center font-semibold text-emerald-700 underline dark:text-emerald-400"
            >
                Download private evidence #{evidence.id}
            </a>
            {evidence.decisions.length > 0 && (
                <ol
                    aria-label={`Decision history for evidence ${evidence.id}`}
                    className="space-y-3 border-t pt-4 text-sm"
                >
                    {evidence.decisions.map((decision) => (
                        <li key={decision.id}>
                            <p className="font-semibold">
                                {decision.decision.replaceAll('_', ' ')} ·{' '}
                                {decision.decided_at} · Reviewer{' '}
                                {decision.reviewed_by ?? 'account removed'}
                            </p>
                            <p>{decision.reason}</p>
                            {decision.reassess_by && (
                                <p>
                                    Renewal or reassessment required by{' '}
                                    {decision.reassess_by} (Manila date).
                                </p>
                            )}
                            {decision.source_reference && (
                                <p>
                                    Review source: {decision.source_reference}
                                </p>
                            )}
                            {decision.review_policy_version && (
                                <p>SOP: {decision.review_policy_version}</p>
                            )}
                        </li>
                    ))}
                </ol>
            )}
            {canDecide && (
                <Dialog
                    open={open}
                    onOpenChange={(value) => {
                        if (!pending.current) setOpen(value);
                    }}
                >
                    <DialogTrigger asChild>
                        <Button type="button" variant="outline">
                            Review evidence #{evidence.id}
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-h-[90dvh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Record evidence decision</DialogTitle>
                            <DialogDescription>
                                This decision is retained in private history.
                                Administrative acceptance checks completeness
                                and consistency only. It does not verify
                                religious compliance, authenticity or
                                accreditation. Qualified approval requires
                                separate authority and the original verification
                                procedure.
                            </DialogDescription>
                        </DialogHeader>
                        <form
                            ref={element}
                            onSubmit={submit}
                            className="space-y-4"
                            aria-busy={form.processing}
                        >
                            <fieldset
                                disabled={form.processing || uncertain}
                                className="space-y-4"
                            >
                                <div>
                                    <label htmlFor={`decision-${evidence.id}`}>
                                        Decision
                                    </label>
                                    <select
                                        id={`decision-${evidence.id}`}
                                        className={inputStyle}
                                        value={form.data.decision}
                                        onChange={(event) =>
                                            form.setData(
                                                'decision',
                                                event.target.value,
                                            )
                                        }
                                    >
                                        {latest ? (
                                            <>
                                                <option value="invalidated">
                                                    Invalidate for reassessment
                                                </option>
                                                <option value="suspended">
                                                    Suspend
                                                </option>
                                                <option value="revoked">
                                                    Revoke
                                                </option>
                                                <option value="withdrawn">
                                                    Withdraw
                                                </option>
                                            </>
                                        ) : (
                                            <>
                                                <option value="correction_requested">
                                                    Request correction
                                                </option>
                                                <option value="rejected">
                                                    Reject
                                                </option>
                                                {canReviewDocuments &&
                                                    evidence.kind ===
                                                        'certification' && (
                                                        <option
                                                            value="document_accepted"
                                                            disabled={
                                                                !documentReviewEnabled
                                                            }
                                                        >
                                                            Accept certificate
                                                            documentation
                                                        </option>
                                                    )}
                                                {canReview && (
                                                    <option
                                                        value="approved"
                                                        disabled={
                                                            !approvalEnabled
                                                        }
                                                    >
                                                        Approve
                                                        {approvalEnabled
                                                            ? ' (qualified verification)'
                                                            : ' (policy approval required)'}
                                                    </option>
                                                )}
                                                {evidence.kind ===
                                                    'certification' && (
                                                    <option value="revoked">
                                                        Known revocation or
                                                        fraud — block
                                                        certificate
                                                    </option>
                                                )}
                                                <option value="withdrawn">
                                                    Withdraw
                                                </option>
                                                <option value="invalidated">
                                                    Invalidate
                                                </option>
                                            </>
                                        )}
                                    </select>
                                    <InputError
                                        message={form.errors.decision}
                                    />
                                </div>
                                <div>
                                    <label htmlFor={`reason-${evidence.id}`}>
                                        Private reason (20–5,000 characters)
                                    </label>
                                    <textarea
                                        id={`reason-${evidence.id}`}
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
                                        aria-invalid={Boolean(
                                            form.errors.reason,
                                        )}
                                        className={inputStyle}
                                    />
                                    <InputError message={form.errors.reason} />
                                </div>
                                <div>
                                    <label htmlFor={`source-${evidence.id}`}>
                                        {documenting
                                            ? 'Documentation review source reference'
                                            : 'Verification source reference'}{' '}
                                        {approving
                                            ? '(required)'
                                            : '(optional)'}
                                    </label>
                                    <input
                                        id={`source-${evidence.id}`}
                                        required={approving}
                                        maxLength={1000}
                                        value={form.data.source_reference}
                                        onChange={(event) =>
                                            form.setData(
                                                'source_reference',
                                                event.target.value,
                                            )
                                        }
                                        aria-invalid={Boolean(
                                            form.errors.source_reference,
                                        )}
                                        className={inputStyle}
                                    />
                                    <InputError
                                        message={form.errors.source_reference}
                                    />
                                </div>
                                {approving && (
                                    <div className="space-y-3">
                                        {(
                                            [
                                                [
                                                    'scope_confirmed',
                                                    'The evidence matches this restaurant identity and branch address.',
                                                ],
                                                [
                                                    'provenance_confirmed',
                                                    documenting
                                                        ? 'Source and provenance are sufficiently documented.'
                                                        : 'Source provenance and authenticity were checked under the approved SOP.',
                                                ],
                                                [
                                                    'current_validity_confirmed',
                                                    'Current validity and suspension/revocation status were checked.',
                                                ],
                                                ...(documenting
                                                    ? ([
                                                          [
                                                              'document_readable',
                                                              'The supporting document is readable and sufficiently complete.',
                                                          ],
                                                          [
                                                              'issuer_identified',
                                                              'The stated issuing organization is identifiable.',
                                                          ],
                                                          [
                                                              'reference_matches',
                                                              'The certificate reference matches the supporting document.',
                                                          ],
                                                          [
                                                              'dates_match',
                                                              'The entered issuance, validity and printed expiry dates match the document.',
                                                          ],
                                                          [
                                                              'no_material_concerns',
                                                              'No evident inconsistencies, unresolved material concerns or known revocations prevent acceptance.',
                                                          ],
                                                      ] as const)
                                                    : []),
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
                                                                event.target
                                                                    .checked,
                                                            )
                                                        }
                                                        className="mt-1 size-4 shrink-0"
                                                    />
                                                    {label}
                                                </label>
                                                <InputError
                                                    message={form.errors[key]}
                                                />
                                            </div>
                                        ))}
                                    </div>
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
                                            : 'Confirm decision'}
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
            )}
        </article>
    );
}

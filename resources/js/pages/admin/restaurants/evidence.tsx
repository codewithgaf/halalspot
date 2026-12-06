import type { IssuerOption } from '@/components/admin/restaurants/issuer-selector';
import {
    RestaurantWorkspaceNavigation,
    type RestaurantWorkspaceLinks,
} from '@/components/admin/restaurants/restaurant-workspace-navigation';
import { Head, Link } from '@inertiajs/react';
import { EvidenceSubmission } from '@/components/admin/restaurants/evidence-submission';
import {
    EvidenceReview,
    type PrivateEvidence,
} from '@/components/admin/restaurants/evidence-review';

type Props = {
    workspaceLinks?: RestaurantWorkspaceLinks;
    restaurant: {
        id: number;
        name: string;
        city: string;
        publication_status: string;
    };
    effectiveStatus:
        | 'unknown'
        | 'verified_certification'
        | 'certificate_provided'
        | 'self_declared';
    canSubmit: boolean;
    canReview: boolean;
    canReviewDocuments?: boolean;
    documentReviewEnabled?: boolean;
    issuers?: IssuerOption[];
    canRegisterIssuer?: boolean;
    canManageIssuers: boolean;
    intakeEnabled: boolean;
    approvalEnabled: boolean;
    declarationsEnabled: boolean;
    evidence: {
        data: PrivateEvidence[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
};
const statusLabels = {
    unknown: 'Unknown — no acceptable current evidence',
    verified_certification: 'Verified Certification',
    certificate_provided: 'Halal certificate provided',
    self_declared:
        'Self-declared halal — not independently verified as halal-certified.',
};

export default function RestaurantEvidence(props: Props) {
    const { restaurant, evidence } = props;
    return (
        <>
            <Head title={`Admin · Halal evidence · ${restaurant.name}`} />
            <div className="mx-auto max-w-4xl space-y-6">
                <Link
                    href="/admin/restaurants"
                    className="inline-flex min-h-11 items-center font-semibold text-emerald-700 underline dark:text-emerald-400"
                >
                    Back to restaurants
                </Link>
                <header className="space-y-3">
                    <h1 className="text-2xl font-bold wrap-break-word">
                        Halal evidence for {restaurant.name}
                    </h1>
                    <p>
                        {restaurant.city} · Publication:{' '}
                        {restaurant.publication_status}
                    </p>
                    <p className="font-semibold">
                        Effective halal status:{' '}
                        {statusLabels[props.effectiveStatus]}
                    </p>
                    <p className="text-sm text-muted-foreground">
                        Private staff workspace. HalalSpot reviews evidence and
                        does not issue halal certificates. Administrative review
                        checks documentation consistency, not authenticity or
                        accreditation. An upload alone does not establish
                        verified status.
                    </p>
                </header>
                <RestaurantWorkspaceNavigation
                    links={props.workspaceLinks}
                    current="evidence"
                />
                {!props.approvalEnabled && props.canReview && (
                    <p
                        role="status"
                        className="rounded-xl border border-amber-400 p-4 text-sm"
                    >
                        Approval is unavailable until the verification SOP and
                        source policy are approved.
                    </p>
                )}
                {props.canSubmit &&
                    restaurant.publication_status !== 'archived' && (
                        <EvidenceSubmission
                            restaurantId={restaurant.id}
                            enabled={props.intakeEnabled}
                            issuers={props.issuers}
                            canRegisterIssuer={props.canRegisterIssuer}
                        />
                    )}
                {(props.canManageIssuers || props.canRegisterIssuer) && (
                    <Link
                        href="/admin/halal-issuers"
                        className="inline-flex min-h-11 items-center font-semibold text-emerald-700 underline dark:text-emerald-400"
                    >
                        Manage issuer reference directory
                    </Link>
                )}
                <section
                    aria-labelledby="evidence-history-heading"
                    className="space-y-5"
                >
                    <h2
                        id="evidence-history-heading"
                        className="text-xl font-bold"
                    >
                        Evidence and decision history
                    </h2>
                    {evidence.data.length === 0 && (
                        <p className="rounded-xl border p-5">
                            No evidence submitted. Halal status remains Unknown.
                        </p>
                    )}
                    {evidence.data.map((item) => (
                        <EvidenceReview
                            key={`${item.id}-${item.latest_decision_id ?? 'pending'}`}
                            restaurantId={restaurant.id}
                            evidence={item}
                            canReview={props.canReview}
                            canReviewDocuments={props.canReviewDocuments}
                            documentReviewEnabled={props.documentReviewEnabled}
                            approvalEnabled={
                                props.approvalEnabled &&
                                (item.kind === 'certification' ||
                                    props.declarationsEnabled)
                            }
                        />
                    ))}
                    <nav
                        aria-label="Evidence history pages"
                        className="flex justify-between gap-4"
                    >
                        {evidence.prev_page_url && (
                            <Link
                                href={evidence.prev_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Previous evidence
                            </Link>
                        )}
                        {evidence.next_page_url && (
                            <Link
                                href={evidence.next_page_url}
                                className="inline-flex min-h-11 items-center underline"
                            >
                                Next evidence
                            </Link>
                        )}
                    </nav>
                </section>
            </div>
        </>
    );
}

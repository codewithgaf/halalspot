import { BadgeCheck, FileCheck2 } from 'lucide-react';

export const CERTIFICATE_PROVIDED_DISCLOSURE =
    "Based on submitted documentation. HalalSpot has not independently verified the certificate's authenticity or the issuer's accreditation.";

export function HalalClassification({
    status,
}: {
    status: 'verified_certification' | 'certificate_provided' | 'self_declared';
}) {
    if (status === 'verified_certification')
        return (
            <p className="inline-flex items-center gap-2 rounded-lg bg-emerald-100 px-3 py-2 text-sm font-semibold text-emerald-950 dark:bg-emerald-950 dark:text-emerald-200">
                <BadgeCheck className="size-5 shrink-0" aria-hidden="true" />
                Verified Certification
            </p>
        );
    return (
        <div className="space-y-2">
            <p className="inline-flex items-start gap-2 rounded-lg border border-amber-400 px-3 py-2 text-sm text-foreground">
                <FileCheck2 className="size-5 shrink-0" aria-hidden="true" />
                {status === 'certificate_provided'
                    ? 'Halal certificate provided'
                    : 'Self-declared halal — not independently verified as halal-certified.'}
            </p>
            {status === 'certificate_provided' && (
                <p className="text-sm text-muted-foreground">
                    {CERTIFICATE_PROVIDED_DISCLOSURE}
                </p>
            )}
        </div>
    );
}

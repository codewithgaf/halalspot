import { BadgeCheck, FileCheck2 } from 'lucide-react';

export function HalalClassification({
    status,
}: {
    status: 'verified_certification' | 'self_declared';
}) {
    return status === 'verified_certification' ? (
        <p className="inline-flex items-center gap-2 rounded-lg bg-emerald-100 px-3 py-2 text-sm font-semibold text-emerald-950 dark:bg-emerald-950 dark:text-emerald-200">
            <BadgeCheck className="size-5 shrink-0" aria-hidden="true" />
            Verified Certification
        </p>
    ) : (
        <p className="inline-flex items-start gap-2 rounded-lg border border-amber-400 px-3 py-2 text-sm text-foreground">
            <FileCheck2 className="size-5 shrink-0" aria-hidden="true" />
            Self-declared halal — not independently verified as halal-certified.
        </p>
    );
}

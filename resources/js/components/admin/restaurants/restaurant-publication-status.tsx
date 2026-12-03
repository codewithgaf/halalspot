import type { RestaurantPublicationStatus as PublicationStatus } from './types';

const statuses: Record<
    PublicationStatus,
    { label: string; className: string }
> = {
    draft: {
        label: 'Draft',
        className:
            'bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300',
    },
    published: {
        label: 'Published',
        className:
            'bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300',
    },
    archived: {
        label: 'Archived',
        className:
            'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300',
    },
};

export function RestaurantPublicationStatus({
    status,
}: {
    status: PublicationStatus;
}) {
    return (
        <span
            className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${statuses[status].className}`}
        >
            {statuses[status].label}
        </span>
    );
}

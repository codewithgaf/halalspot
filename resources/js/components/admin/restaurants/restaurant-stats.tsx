import { Archive, CheckCircle2, FilePenLine, Store } from 'lucide-react';
import type {
    RestaurantDirectoryStats,
    RestaurantPublicationStatus,
} from './types';

type Props = {
    stats: RestaurantDirectoryStats;
    activeStatus: RestaurantPublicationStatus | null;
    onStatusChange: (status: RestaurantPublicationStatus | null) => void;
};

export function RestaurantStats({
    stats,
    activeStatus,
    onStatusChange,
}: Props) {
    const metrics = [
        {
            label: 'Total restaurants',
            value: stats.totalRestaurants,
            description: 'All listings',
            icon: Store,
            status: null,
        },
        {
            label: 'Private drafts',
            value: stats.draftRestaurants,
            description: 'Not publicly visible',
            icon: FilePenLine,
            status: 'draft',
        },
        {
            label: 'Published',
            value: stats.publishedRestaurants,
            description: 'Public listings',
            icon: CheckCircle2,
            status: 'published',
        },
        {
            label: 'Archived',
            value: stats.archivedRestaurants,
            description: 'Inactive listings',
            icon: Archive,
            status: 'archived',
        },
    ] as const;

    return (
        <section
            aria-label="Restaurant directory statistics"
            className="grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
            {metrics.map(
                ({ label, value, description, icon: Icon, status }) => {
                    const isActive = activeStatus === status;

                    return (
                        <button
                            key={label}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => onStatusChange(status)}
                            className={`min-w-0 cursor-pointer rounded-xl border p-3 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 sm:p-4 ${
                                isActive
                                    ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:border-emerald-500 dark:bg-emerald-500/10 dark:ring-emerald-500'
                                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50 dark:border-white/10 dark:bg-[#17241f] dark:hover:border-emerald-500/50 dark:hover:bg-white/5'
                            }`}
                        >
                            <span className="flex items-start justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                    {label}
                                </span>

                                <Icon
                                    className="size-4 shrink-0 text-emerald-700 sm:size-5 dark:text-emerald-400"
                                    aria-hidden="true"
                                />
                            </span>

                            <span className="mt-3 block text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">
                                {value.toLocaleString()}
                            </span>

                            <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                                {description}
                            </span>

                            <span
                                className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
                                    isActive
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-slate-500 dark:text-slate-400'
                                }`}
                            >
                                {isActive && (
                                    <CheckCircle2
                                        className="size-3.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                )}

                                {isActive ? 'Active filter' : 'Filter results'}
                            </span>
                        </button>
                    );
                },
            )}
        </section>
    );
}

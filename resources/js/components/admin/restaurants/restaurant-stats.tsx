import { FilePenLine, Store, CheckCircle2 } from 'lucide-react';
import type { RestaurantDirectoryStats } from './types';

type Props = {
    stats: RestaurantDirectoryStats;
};

export function RestaurantStats({ stats }: Props) {
    const metrics = [
        {
            label: 'Total restaurants',
            value: stats.totalRestaurants,
            description: 'All publication statuses',
            icon: Store,
        },
        {
            label: 'Private drafts',
            value: stats.draftRestaurants,
            description: 'Not publicly visible',
            icon: FilePenLine,
        },
        {
            label: 'Published',
            value: stats.publishedRestaurants,
            description: 'Public restaurant listings',
            icon: CheckCircle2,
        },
    ];

    return (
        <section
            aria-label="Restaurant directory statistics"
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
            {metrics.map(({ label, value, description, icon: Icon }) => (
                <article
                    key={label}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#17241f]"
                >
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {label}
                        </p>
                        <Icon
                            className="size-5 text-emerald-700 dark:text-emerald-400"
                            aria-hidden="true"
                        />
                    </div>

                    <p className="mt-3 text-3xl font-extrabold tracking-tight tabular-nums">
                        {value.toLocaleString()}
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {description}
                    </p>
                </article>
            ))}
        </section>
    );
}

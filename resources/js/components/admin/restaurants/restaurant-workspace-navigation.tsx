import { Link } from '@inertiajs/react';
import type { MouseEventHandler } from 'react';
import { cn } from '@/lib/utils';

export type RestaurantWorkspaceLinks = {
    details: string | null;
    evidence: string | null;
    publication: string | null;
};

const labels = {
    details: 'Restaurant Details',
    evidence: 'Halal Evidence',
    publication: 'Publication',
};

export function RestaurantWorkspaceNavigation({
    links,
    current,
    busy = false,
    onNavigate,
}: {
    links?: RestaurantWorkspaceLinks;
    current: keyof RestaurantWorkspaceLinks;
    busy?: boolean;
    onNavigate?: MouseEventHandler;
}) {
    return (
        <nav
            aria-label="Restaurant workspaces"
            className="flex flex-wrap gap-2"
        >
            {Object.entries(labels).map(([key, label]) => {
                const workspace = key as keyof RestaurantWorkspaceLinks;
                const href = links?.[workspace];
                if (!href) return null;
                const className = cn(
                    'inline-flex min-h-11 items-center rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500',
                    current === workspace
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-200'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-white/20 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10',
                );
                return current === workspace ? (
                    <span key={key} aria-current="page" className={className}>
                        {label}
                    </span>
                ) : (
                    <Link
                        key={key}
                        href={href}
                        aria-disabled={busy}
                        onClick={(event) => {
                            if (busy) event.preventDefault();
                            onNavigate?.(event);
                        }}
                        className={className}
                    >
                        {label}
                    </Link>
                );
            })}
        </nav>
    );
}

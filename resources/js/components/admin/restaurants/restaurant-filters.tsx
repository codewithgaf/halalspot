import { LoaderCircle, Search, X, WifiOff, RefreshCw } from 'lucide-react';
import type { FormEvent } from 'react';
import type {
    RestaurantFilterPhase,
    RestaurantPublicationStatus,
} from './types';

type Props = {
    search: string;
    status: RestaurantPublicationStatus | null;
    total: number;
    phase: RestaurantFilterPhase;
    onSearchChange: (search: string) => void;
    onStatusChange: (status: RestaurantPublicationStatus | null) => void;
    onApply: () => void;
    onClear: () => void;
    onRetry: () => void;
};

const field =
    'min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#17241f] dark:text-white';

export function RestaurantFilters({
    search,
    status,
    total,
    phase,
    onSearchChange,
    onStatusChange,
    onApply,
    onClear,
    onRetry,
}: Props) {
    const hasFilters = search !== '' || status !== null || phase !== 'idle';

    function apply(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        onApply();
    }

    return (
        <form
            role="search"
            aria-label="Filter restaurant directory"
            onSubmit={apply}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4 dark:border-white/10 dark:bg-[#17241f]"
        >
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-bold">Restaurants</h2>

                <p
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400"
                >
                    {phase === 'loading' ? (
                        <>
                            <LoaderCircle
                                aria-hidden="true"
                                className="size-3.5 text-emerald-600 motion-safe:animate-spin dark:text-emerald-400"
                            />
                            Searching...
                        </>
                    ) : phase === 'debouncing' ? (
                        'Waiting to search...'
                    ) : phase === 'error' ? (
                        'Previous results'
                    ) : (
                        <>
                            {total.toLocaleString()}{' '}
                            {total === 1 ? 'result' : 'results'}
                        </>
                    )}
                </p>
            </div>

            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
                <label className="block min-w-0 flex-1">
                    <span className="sr-only">Search name or city</span>

                    <span className="relative block">
                        <Search
                            aria-hidden="true"
                            className="pointer-events-none absolute top-3.5 left-3 size-4 text-slate-400"
                        />

                        <input
                            type="search"
                            maxLength={100}
                            placeholder="Search name or city..."
                            value={search}
                            onChange={(event) =>
                                onSearchChange(event.target.value)
                            }
                            className={`${field} pl-10`}
                        />
                    </span>
                </label>

                <div className="flex min-w-0 items-center gap-2">
                    <label className="block min-w-0 flex-1 lg:w-44 lg:flex-none">
                        <span className="sr-only">Publication status</span>

                        <select
                            value={status ?? ''}
                            onChange={(event) =>
                                onStatusChange(
                                    (event.target.value as
                                        | RestaurantPublicationStatus
                                        | '') || null,
                                )
                            }
                            className={field}
                        >
                            <option value="">All statuses</option>
                            <option value="draft">Draft</option>
                            <option value="published">Published</option>
                            <option value="archived">Archived</option>
                        </select>
                    </label>

                    <button
                        type="button"
                        aria-label="Clear filters"
                        onClick={onClear}
                        disabled={!hasFilters}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/15 dark:hover:bg-white/5"
                    >
                        <X className="size-4" aria-hidden="true" />
                        Clear
                    </button>
                </div>
            </div>
            {phase === 'error' && (
                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/5">
                    <div role="alert" className="flex items-start gap-3">
                        <WifiOff
                            aria-hidden="true"
                            className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400"
                        />

                        <div className="min-w-0 space-y-1">
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-300">
                                Unable to update results
                            </p>

                            <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200/80">
                                Check your connection and try again. Your
                                filters have been preserved. Displayed results
                                may not match your latest filters.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onRetry}
                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-amber-300 px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 dark:border-amber-500/30 dark:text-amber-300 dark:hover:bg-amber-500/10"
                    >
                        <RefreshCw aria-hidden="true" className="size-4" />
                        Retry search
                    </button>
                </div>
            )}
        </form>
    );
}

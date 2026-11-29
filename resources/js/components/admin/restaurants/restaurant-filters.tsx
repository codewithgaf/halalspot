import { router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type {
    RestaurantDirectoryFilters,
    RestaurantPublicationStatus,
} from './types';

type Props = {
    filters: RestaurantDirectoryFilters;
};

const field =
    'min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#17241f] dark:text-white';

export function RestaurantFilters({ filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status ?? '');

    useEffect(() => {
        setSearch(filters.search);
        setStatus(filters.status ?? '');
    }, [filters.search, filters.status]);

    function apply(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        router.get(
            '/admin/restaurants',
            {
                search: search.trim(),
                status,
            },
            {
                replace: true,
                preserveScroll: true,
            },
        );
    }

    function clear() {
        setSearch('');
        setStatus('');

        router.get(
            '/admin/restaurants',
            {},
            {
                replace: true,
                preserveScroll: true,
            },
        );
    }

    return (
        <form
            role="search"
            onSubmit={apply}
            className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-[#17241f]"
        >
            <div className="grid gap-3 md:grid-cols-2">
                <label className="block">
                    <span className="mb-2 block text-xs font-semibold">
                        Search name or city
                    </span>

                    <span className="relative block">
                        <Search
                            aria-hidden="true"
                            className="absolute top-3.5 left-3 size-4 text-slate-400"
                        />

                        <input
                            type="search"
                            maxLength={100}
                            placeholder="Find a restaurant..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            className={`${field} pl-10`}
                        />
                    </span>
                </label>

                <label className="block">
                    <span className="mb-2 block text-xs font-semibold">
                        Publication status
                    </span>

                    <select
                        value={status}
                        onChange={(event) =>
                            setStatus(
                                event.target.value as
                                    | RestaurantPublicationStatus
                                    | '',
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
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
                <button
                    type="submit"
                    className="min-h-11 rounded-xl bg-emerald-700 px-5 text-xs font-bold text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
                >
                    Apply filters
                </button>

                <button
                    type="button"
                    onClick={clear}
                    className="min-h-11 rounded-xl border border-slate-200 px-5 text-xs font-semibold hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:hover:bg-white/5"
                >
                    Clear filters
                </button>
            </div>
        </form>
    );
}

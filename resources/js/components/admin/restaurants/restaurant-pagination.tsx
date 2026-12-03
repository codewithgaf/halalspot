import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { PaginatedRestaurants } from './types';

type Props = {
    restaurants: PaginatedRestaurants;
    disabled?: boolean;
};

export function RestaurantPagination({ restaurants, disabled = false }: Props) {
    if (restaurants.last_page <= 1) {
        return null;
    }

    const buttonStyles =
        'inline-flex min-h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#17241f]';

    return (
        <nav
            aria-label="Restaurant directory pagination"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 dark:border-white/10"
        >
            <span className="text-xs text-slate-500 dark:text-slate-400">
                Page {restaurants.current_page} of {restaurants.last_page}
            </span>

            <div className="flex gap-2">
                {!disabled && restaurants.prev_page_url ? (
                    <Link
                        href={restaurants.prev_page_url}
                        preserveScroll
                        className={buttonStyles}
                    >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        Previous
                    </Link>
                ) : (
                    <span
                        aria-disabled="true"
                        className={`${buttonStyles} opacity-50`}
                    >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                        Previous
                    </span>
                )}

                {!disabled && restaurants.next_page_url ? (
                    <Link
                        href={restaurants.next_page_url}
                        preserveScroll
                        className={buttonStyles}
                    >
                        Next
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </Link>
                ) : (
                    <span
                        aria-disabled="true"
                        className={`${buttonStyles} opacity-50`}
                    >
                        Next
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </span>
                )}
            </div>
        </nav>
    );
}

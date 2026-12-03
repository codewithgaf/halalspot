import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { PaginatedRestaurants } from './types';

type Props = {
    restaurants: PaginatedRestaurants;
    disabled?: boolean;
};

function pageNumbers(current: number, last: number): number[] {
    if (last <= 5) {
        return Array.from({ length: last }, (_, index) => index + 1);
    }

    return [...new Set([1, current - 1, current, current + 1, last])]
        .filter((page) => page >= 1 && page <= last)
        .sort((a, b) => a - b);
}

function paginationUrl(value: string | null, base: string | null): URL | null {
    if (!value?.trim() || !base) {
        return null;
    }

    try {
        const url = new URL(value, base);

        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return null;
        }

        return url.origin === new URL(base).origin ? url : null;
    } catch {
        return null;
    }
}

function PaginationControl({
    href,
    label,
    current = false,
    children,
}: {
    href: string | null;
    label: string;
    current?: boolean;
    children: ReactNode;
}) {
    const className = cn(
        'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl border px-2 text-xs font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500',
        current
            ? 'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-emerald-950'
            : 'border-slate-200 bg-white text-slate-700 dark:border-white/15 dark:bg-[#17241f] dark:text-slate-300',
        href && !current
            ? 'hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-800 dark:hover:border-emerald-400 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-300'
            : !current && 'opacity-50',
    );

    if (href && !current) {
        return (
            <Link
                href={href}
                preserveScroll
                aria-label={label}
                className={className}
            >
                {children}
            </Link>
        );
    }

    return (
        <button
            type="button"
            disabled
            aria-label={label}
            aria-current={current ? 'page' : undefined}
            className={className}
        >
            {children}
        </button>
    );
}

export function RestaurantPagination({ restaurants, disabled = false }: Props) {
    // Resolve against the browser's actual origin after hydration. Until then,
    // controls remain inert rather than assuming an origin during server rendering.
    const [baseUrl, setBaseUrl] = useState<string | null>(null);
    useEffect(() => setBaseUrl(window.location.href), []);

    if (
        restaurants.total === 0 ||
        restaurants.from === null ||
        restaurants.to === null
    ) {
        return null;
    }

    const previous = paginationUrl(restaurants.prev_page_url, baseUrl);
    const next = paginationUrl(restaurants.next_page_url, baseUrl);
    const template = next ?? previous;
    const numbers = pageNumbers(
        restaurants.current_page,
        restaurants.last_page,
    );

    function numberedUrl(page: number): string | null {
        if (disabled || !template) {
            return null;
        }
        const url = new URL(template.href);
        url.searchParams.set('page', String(page));
        return url.href;
    }

    return (
        <div className="flex min-w-0 flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-white/10">
            <p className="text-center text-xs text-slate-500 tabular-nums sm:text-left dark:text-slate-400">
                Showing {restaurants.from.toLocaleString()}–
                {restaurants.to.toLocaleString()} of{' '}
                {restaurants.total.toLocaleString()} restaurants
            </p>

            {restaurants.last_page > 1 && (
                <nav
                    aria-label="Restaurant directory pagination"
                    className="flex max-w-full items-center justify-center gap-1 self-center sm:self-auto md:flex-wrap"
                >
                    <PaginationControl
                        href={
                            !disabled &&
                            restaurants.current_page > 1 &&
                            previous
                                ? restaurants.prev_page_url
                                : null
                        }
                        label="Previous"
                    >
                        <ChevronLeft className="size-4" aria-hidden="true" />
                    </PaginationControl>

                    <span className="min-w-0 px-2 text-center text-xs text-slate-500 tabular-nums md:hidden dark:text-slate-400">
                        Page {restaurants.current_page.toLocaleString()} of{' '}
                        {restaurants.last_page.toLocaleString()}
                    </span>

                    <div className="hidden max-w-full min-w-0 flex-wrap items-center justify-center gap-1 md:flex">
                        {numbers.map((page, index) => (
                            <span key={page} className="contents">
                                {index > 0 && page - numbers[index - 1] > 1 && (
                                    <span
                                        aria-hidden="true"
                                        className="inline-flex min-h-11 items-center px-1 text-slate-400"
                                    >
                                        …
                                    </span>
                                )}
                                <PaginationControl
                                    href={
                                        page === restaurants.current_page
                                            ? null
                                            : numberedUrl(page)
                                    }
                                    label={`Page ${page}`}
                                    current={page === restaurants.current_page}
                                >
                                    {page.toLocaleString()}
                                </PaginationControl>
                            </span>
                        ))}
                    </div>

                    <PaginationControl
                        href={
                            !disabled &&
                            restaurants.current_page < restaurants.last_page &&
                            next
                                ? restaurants.next_page_url
                                : null
                        }
                        label="Next"
                    >
                        <ChevronRight className="size-4" aria-hidden="true" />
                    </PaginationControl>
                </nav>
            )}
        </div>
    );
}

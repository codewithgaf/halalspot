import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

export const photoRemoveButtonStyles =
    'absolute top-2 right-2 size-11 rounded-full border-slate-300 bg-white/95 text-slate-800 shadow-sm hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset dark:border-slate-500 dark:bg-slate-950/95 dark:text-white dark:hover:bg-red-950 dark:hover:text-red-200';

export function photoCoverControlStyles(isCover: boolean) {
    return `flex min-h-11 w-full items-center justify-center gap-1 rounded-lg border px-1 py-2 text-xs font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-inset peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600 peer-focus-visible:ring-inset disabled:opacity-50 peer-disabled:opacity-50 ${isCover ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200' : 'border-slate-200 text-slate-700 hover:bg-slate-50 peer-hover:bg-slate-50 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/5 dark:peer-hover:bg-white/5'}`;
}

export function RestaurantPhotoCoverLabel({ isCover }: { isCover: boolean }) {
    return (
        <>
            {isCover && (
                <Check className="size-3 shrink-0" aria-hidden="true" />
            )}
            {isCover ? 'Cover photo' : 'Set as cover'}
        </>
    );
}

type Props = {
    src: string;
    alt: string;
    caption: string;
    isCover: boolean;
    removalControl: ReactNode;
    coverControl: ReactNode;
    loading?: 'lazy' | 'eager';
};

// Presentation only. The caller owns temporary selection or persisted mutations.
export function RestaurantPhotoCard({
    src,
    alt,
    caption,
    isCover,
    removalControl,
    coverControl,
    loading,
}: Props) {
    return (
        <figure
            className={`min-w-0 overflow-hidden rounded-xl border ${isCover ? 'border-emerald-500 ring-1 ring-emerald-500/30 dark:border-emerald-400' : 'border-slate-200 dark:border-white/15'}`}
        >
            <div className="relative">
                <img
                    src={src}
                    alt={alt}
                    loading={loading}
                    className="aspect-square w-full object-cover"
                />
                {isCover && (
                    <span
                        aria-hidden="true"
                        className="absolute top-2 left-2 rounded-full bg-emerald-700 px-1.5 py-1 text-[10px] font-semibold text-white"
                    >
                        Cover
                    </span>
                )}
                {removalControl}
            </div>
            <figcaption className="space-y-2 p-2">
                <p
                    className="truncate text-xs text-slate-600 dark:text-slate-300"
                    title={caption}
                >
                    {caption}
                </p>
                {coverControl}
            </figcaption>
        </figure>
    );
}

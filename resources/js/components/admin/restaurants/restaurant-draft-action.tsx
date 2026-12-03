import { Link } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import type { DirectoryRestaurant } from './types';

type Props = {
    restaurant: Pick<DirectoryRestaurant, 'id' | 'name' | 'publication_status'>;
    className?: string;
};

export function RestaurantDraftAction({ restaurant, className }: Props) {
    if (restaurant.publication_status !== 'draft') {
        return null;
    }

    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Link
                    href={`/admin/restaurants/${restaurant.id}/edit`}
                    aria-label={`Edit ${restaurant.name}`}
                    className={cn(
                        'inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-emerald-600/25 bg-white text-emerald-700 shadow-sm transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 dark:border-emerald-400/30 dark:bg-[#17241f] dark:text-emerald-400 dark:hover:bg-emerald-950',
                        className,
                    )}
                >
                    <Pencil className="size-4" aria-hidden="true" />
                </Link>
            </TooltipTrigger>
            <TooltipContent
                side="bottom"
                className="max-w-[calc(100vw-2rem)] wrap-break-word"
            >
                Edit {restaurant.name}
            </TooltipContent>
        </Tooltip>
    );
}

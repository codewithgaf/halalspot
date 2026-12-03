import { ImageOff, Store } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const variantStyles = {
    thumbnail: 'size-20 rounded-xl sm:size-24',
    compact: 'size-12 rounded-lg',
    cover: 'aspect-[16/10] w-full',
};

type Props = {
    src: string | null;
    restaurantName: string;
    variant?: keyof typeof variantStyles;
};

export function RestaurantPhotoThumbnail({
    src,
    restaurantName,
    variant = 'thumbnail',
}: Props) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    const showPhoto = src !== null && failedSrc !== src;

    return (
        <div
            className={cn(
                'flex shrink-0 items-center justify-center overflow-hidden bg-slate-100 dark:bg-white/10',
                variantStyles[variant],
            )}
        >
            {showPhoto ? (
                <img
                    src={src}
                    alt={`Cover photo of ${restaurantName}`}
                    loading="lazy"
                    className="size-full object-cover"
                    onError={() => setFailedSrc(src)}
                />
            ) : (
                <div
                    className="flex flex-col items-center gap-1 text-slate-400"
                    aria-label={src ? 'Photo unavailable' : 'No photo uploaded'}
                    role="img"
                >
                    {src ? (
                        <ImageOff className="size-6" aria-hidden="true" />
                    ) : (
                        <Store className="size-6" aria-hidden="true" />
                    )}
                </div>
            )}
        </div>
    );
}

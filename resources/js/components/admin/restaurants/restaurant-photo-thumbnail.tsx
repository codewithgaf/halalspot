import { ImageOff, Store } from 'lucide-react';
import { useState } from 'react';

type Props = {
    src: string | null;
    restaurantName: string;
};

export function RestaurantPhotoThumbnail({ src, restaurantName }: Props) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    const showPhoto = src !== null && failedSrc !== src;

    return (
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 sm:size-24 dark:bg-white/10">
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

import { ImagePlus, X } from 'lucide-react';
import { useRef, type ChangeEvent } from 'react';
import { Button } from '@/components/ui/button';
import {
    RestaurantPhotoCard,
    RestaurantPhotoCoverLabel,
    photoCoverControlStyles,
    photoRemoveButtonStyles,
} from './restaurant-photo-card';

export type SelectedRestaurantPhoto = {
    id: string;
    file: File;
    previewUrl: string;
};

type Props = {
    photos: SelectedRestaurantPhoto[];
    coverPhotoId: string | null;
    processing: boolean;
    errorMessages: string[];
    onPhotoSelection: (event: ChangeEvent<HTMLInputElement>) => void;
    onRemove: (id: string) => void;
    onSelectCover: (id: string) => void;
};

export function RestaurantPhotosSection({
    photos,
    coverPhotoId,
    processing,
    errorMessages,
    onPhotoSelection,
    onRemove,
    onSelectCover,
}: Props) {
    const pickerRef = useRef<HTMLInputElement>(null);
    const removalButtons = useRef(new Map<string, HTMLButtonElement>());

    function removePreview(id: string, index: number) {
        if (processing) return;
        const next = photos[index + 1] ?? photos[index - 1];
        onRemove(id);
        if (next) removalButtons.current.get(next.id)?.focus();
        else pickerRef.current?.focus();
    }

    return (
        <section
            aria-labelledby="photos-heading"
            className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]"
        >
            <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                    <ImagePlus
                        className="size-5 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                </div>
                <div>
                    <h2 id="photos-heading" className="text-lg font-bold">
                        Restaurant photos
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        Photos help visitors recognize the restaurant.
                    </p>
                </div>
            </div>

            <div className="space-y-4">
                <label
                    htmlFor="restaurant-photos"
                    className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-6 text-center transition-colors focus-within:border-emerald-500 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-500 hover:border-emerald-500 dark:border-white/15 dark:bg-white/5"
                >
                    <ImagePlus
                        className="mb-3 size-9 text-slate-400"
                        aria-hidden="true"
                    />
                    <span className="text-sm font-semibold">
                        Choose restaurant photos
                    </span>
                    <span
                        id="restaurant-photos-help"
                        className="mt-1 text-xs text-slate-600 dark:text-slate-400"
                    >
                        JPG, PNG, or WebP · Up to 5 photos · 5 MB each
                    </span>
                    <input
                        ref={pickerRef}
                        id="restaurant-photos"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        disabled={processing}
                        onChange={onPhotoSelection}
                        aria-describedby="restaurant-photos-help restaurant-photos-errors"
                        aria-invalid={Boolean(errorMessages.length > 0)}
                        className="sr-only"
                    />
                </label>

                <p
                    role="status"
                    className="text-xs text-slate-600 dark:text-slate-400"
                >
                    {photos.length} of 5 photos selected
                </p>

                <div id="restaurant-photos-errors">
                    {errorMessages.map((message) => (
                        <p
                            key={message}
                            role="alert"
                            className="text-sm text-red-700 dark:text-red-400"
                        >
                            {message}
                        </p>
                    ))}
                </div>

                {photos.length > 0 && (
                    <p
                        id="restaurant-cover-help"
                        className="text-xs text-slate-600 dark:text-slate-400"
                    >
                        Choose a cover photo to represent the restaurant in
                        listings.
                    </p>
                )}

                {photos.length > 0 && (
                    <fieldset
                        aria-describedby="restaurant-cover-help"
                        className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3"
                    >
                        <legend className="sr-only">
                            Restaurant cover photo selection
                        </legend>
                        {photos.map((photo, index) => {
                            const isCover = coverPhotoId === photo.id;
                            return (
                                <RestaurantPhotoCard
                                    key={photo.id}
                                    src={photo.previewUrl}
                                    alt={`Preview of ${photo.file.name}`}
                                    caption={photo.file.name}
                                    isCover={isCover}
                                    removalControl={
                                        <Button
                                            ref={(button) => {
                                                if (button)
                                                    removalButtons.current.set(
                                                        photo.id,
                                                        button,
                                                    );
                                                else
                                                    removalButtons.current.delete(
                                                        photo.id,
                                                    );
                                            }}
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            disabled={processing}
                                            onClick={() =>
                                                removePreview(photo.id, index)
                                            }
                                            aria-label={`Remove ${photo.file.name}`}
                                            className={photoRemoveButtonStyles}
                                        >
                                            <X
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </Button>
                                    }
                                    coverControl={
                                        <label className="relative block">
                                            <input
                                                type="radio"
                                                name="restaurant-cover-photo"
                                                aria-label={`Cover photo for ${photo.file.name}`}
                                                aria-describedby="restaurant-cover-help"
                                                checked={isCover}
                                                disabled={processing}
                                                onChange={() =>
                                                    onSelectCover(photo.id)
                                                }
                                                className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                                            />
                                            <span
                                                className={`pointer-events-none ${photoCoverControlStyles(isCover)}`}
                                            >
                                                <RestaurantPhotoCoverLabel
                                                    isCover={isCover}
                                                />
                                            </span>
                                        </label>
                                    }
                                />
                            );
                        })}
                    </fieldset>
                )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
                Menu photos are planned for a later update, after draft
                creation.
            </p>
        </section>
    );
}

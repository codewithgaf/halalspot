import { ImagePlus } from 'lucide-react';
import type { ChangeEvent } from 'react';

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
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-2 2xl:grid-cols-3">
                        {photos.map((photo) => (
                            <div
                                key={photo.id}
                                className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/15"
                            >
                                <img
                                    src={photo.previewUrl}
                                    alt={`Preview of ${photo.file.name}`}
                                    className="aspect-square w-full object-cover"
                                />
                                <div className="space-y-2 p-2">
                                    <p
                                        className="truncate text-xs text-slate-600 dark:text-slate-300"
                                        title={photo.file.name}
                                    >
                                        {photo.file.name}
                                    </p>
                                    <label className="flex min-h-11 items-center gap-2 text-xs">
                                        <input
                                            type="radio"
                                            name="restaurant-cover-photo"
                                            checked={coverPhotoId === photo.id}
                                            disabled={processing}
                                            onChange={() =>
                                                onSelectCover(photo.id)
                                            }
                                        />
                                        Cover photo
                                    </label>
                                    <button
                                        type="button"
                                        disabled={processing}
                                        onClick={() => onRemove(photo.id)}
                                        aria-label={`Remove ${photo.file.name}`}
                                        className="min-h-11 rounded px-2 text-xs font-medium text-red-700 hover:underline focus-visible:outline-2 focus-visible:outline-emerald-500 disabled:opacity-50 dark:text-red-400"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
                Menu photos are planned for a later update, after draft
                creation.
            </p>
        </section>
    );
}

import { Tags, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export type ClassificationOption = {
    id: number;
    name: string;
    slug: string;
};

export type PersistedClassification = ClassificationOption & {
    is_active: boolean;
};

type Props = {
    cuisines: ClassificationOption[];
    categories: ClassificationOption[];
    categoryId: number | null;
    cuisineIds: number[];
    categoryError?: string;
    cuisineError?: string;
    retainedCategory?: PersistedClassification | null;
    retainedCuisines?: PersistedClassification[];
    onCategoryChange: (id: number | null) => void;
    onCuisinesChange: (ids: number[]) => void;
};

export function RestaurantClassificationSection({
    cuisines,
    categories,
    categoryId,
    cuisineIds,
    categoryError,
    cuisineError,
    retainedCategory,
    retainedCuisines = [],
    onCategoryChange,
    onCuisinesChange,
}: Props) {
    const [query, setQuery] = useState('');
    const searchRef = useRef<HTMLInputElement>(null);
    const matches = cuisines.filter((cuisine) =>
        cuisine.name.toLowerCase().includes(query.trim().toLowerCase()),
    );
    const atLimit = cuisineIds.length >= 5;
    const inactiveCategory =
        retainedCategory?.id === categoryId && !retainedCategory.is_active
            ? retainedCategory
            : null;
    const categoryUnavailable =
        categoryId !== null &&
        !categories.some((option) => option.id === categoryId) &&
        !inactiveCategory;
    const hasUnavailableCuisines = cuisineIds.some(
        (id) =>
            !cuisines.some((option) => option.id === id) &&
            !retainedCuisines.some(
                (option) => option.id === id && !option.is_active,
            ),
    );
    const hasInactiveCuisines = retainedCuisines.some(
        (option) => !option.is_active && cuisineIds.includes(option.id),
    );
    const cuisineDescription = [
        'cuisine-count',
        cuisineError ? 'cuisines-error' : null,
        hasUnavailableCuisines ? 'cuisines-unavailable' : null,
        hasInactiveCuisines ? 'cuisines-inactive' : null,
    ]
        .filter(Boolean)
        .join(' ');

    function toggle(id: number) {
        if (cuisineIds.includes(id)) {
            onCuisinesChange(cuisineIds.filter((selected) => selected !== id));
        } else if (!atLimit) {
            onCuisinesChange([...cuisineIds, id]);
        }
    }

    return (
        <section
            aria-labelledby="classification-heading"
            className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 xl:row-span-2 dark:border-white/10 dark:bg-[#17241f]"
        >
            <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                    <Tags
                        className="size-5 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                </div>
                <div>
                    <h2
                        id="classification-heading"
                        className="text-lg font-bold"
                    >
                        Classification
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        Optional. You can add these details later.
                    </p>
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="restaurant-category">
                    Primary restaurant category (optional)
                </Label>
                <select
                    id="restaurant-category"
                    value={categoryId ?? ''}
                    onChange={(event) =>
                        onCategoryChange(
                            event.target.value === ''
                                ? null
                                : Number(event.target.value),
                        )
                    }
                    aria-invalid={Boolean(categoryError)}
                    aria-describedby={
                        [
                            categoryError ? 'category-error' : null,
                            inactiveCategory ? 'category-inactive' : null,
                            categoryUnavailable ? 'category-unavailable' : null,
                        ]
                            .filter(Boolean)
                            .join(' ') || undefined
                    }
                    className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-slate-500 dark:bg-[#12251d]"
                >
                    <option value="">Unclassified</option>
                    {inactiveCategory && (
                        <option value={inactiveCategory.id}>
                            {inactiveCategory.name} (Inactive)
                        </option>
                    )}
                    {categoryUnavailable && (
                        <option value={categoryId ?? ''} disabled>
                            Unavailable category (ID {categoryId})
                        </option>
                    )}
                    {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                            {category.name}
                        </option>
                    ))}
                </select>
                {inactiveCategory && (
                    <p
                        id="category-inactive"
                        className="text-sm text-slate-600 dark:text-slate-400"
                    >
                        This saved category is inactive. You may keep it, clear
                        it or replace it. Once replaced, it cannot be selected
                        again.
                    </p>
                )}
                {categoryUnavailable && (
                    <p
                        id="category-unavailable"
                        role="status"
                        className="text-sm text-slate-600 dark:text-slate-400"
                    >
                        This category is no longer available. Choose
                        Unclassified or select another category.
                    </p>
                )}
                {categoryError && (
                    <p
                        id="category-error"
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-400"
                    >
                        {categoryError}
                    </p>
                )}
            </div>

            <fieldset
                className="min-w-0 space-y-3"
                aria-describedby={cuisineDescription}
            >
                <legend className="text-sm font-semibold">
                    Cuisines (optional)
                </legend>
                <p
                    id="cuisine-count"
                    role="status"
                    className="text-xs text-slate-600 dark:text-slate-400"
                >
                    {cuisineIds.length} of 5 cuisines selected.
                    {atLimit
                        ? ' Remove a cuisine to select another.'
                        : ' Choose up to five.'}
                </p>
                {hasUnavailableCuisines && (
                    <p
                        id="cuisines-unavailable"
                        role="status"
                        className="text-sm text-slate-600 dark:text-slate-400"
                    >
                        Some selected cuisines are no longer available. Remove
                        them before saving.
                    </p>
                )}
                {hasInactiveCuisines && (
                    <p
                        id="cuisines-inactive"
                        className="text-sm text-slate-600 dark:text-slate-400"
                    >
                        Saved inactive cuisines may be kept or removed. Removed
                        inactive cuisines cannot be selected again.
                    </p>
                )}

                {cuisineIds.length > 0 && (
                    <ul
                        aria-label="Selected cuisines"
                        className="flex flex-wrap gap-2"
                    >
                        {cuisineIds.map((id) => {
                            const cuisine =
                                cuisines.find((option) => option.id === id) ??
                                retainedCuisines.find(
                                    (option) =>
                                        option.id === id && !option.is_active,
                                );
                            const inactive =
                                cuisine &&
                                'is_active' in cuisine &&
                                !cuisine.is_active;
                            return (
                                <li key={id} className="max-w-full min-w-0">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            toggle(id);
                                            searchRef.current?.focus();
                                        }}
                                        aria-label={
                                            cuisine
                                                ? `Remove ${cuisine.name} cuisine`
                                                : `Remove unavailable cuisine (ID ${id})`
                                        }
                                        className="h-auto min-h-11 max-w-full rounded-full border-emerald-200 text-left whitespace-normal text-emerald-800 dark:border-emerald-800 dark:text-emerald-300"
                                    >
                                        {cuisine?.name ??
                                            `Unavailable cuisine (ID ${id})`}
                                        {inactive && (
                                            <span className="text-xs">
                                                (Inactive)
                                            </span>
                                        )}
                                        <X
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </Button>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <Label htmlFor="cuisine-search">Search cuisines</Label>
                <Input
                    ref={searchRef}
                    id="cuisine-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="e.g. Filipino or Middle Eastern"
                    className="min-h-11 border-slate-300 dark:border-slate-500"
                    aria-describedby={cuisineDescription}
                    aria-invalid={Boolean(cuisineError)}
                />

                {/* Contain Radix's absolute hidden inputs within this scrollport. */}
                <div
                    aria-label="Cuisine options"
                    className="relative max-h-48 overflow-y-auto overscroll-contain rounded-xl border border-input p-1"
                >
                    {matches.length === 0 && (
                        <p
                            role="status"
                            className="p-3 text-sm text-muted-foreground"
                        >
                            No cuisines match your search.
                        </p>
                    )}
                    {matches.map((cuisine) => {
                        const selected = cuisineIds.includes(cuisine.id);
                        return (
                            <div
                                key={cuisine.id}
                                className="flex min-h-11 items-center gap-3 rounded-lg px-3 hover:bg-muted/60"
                            >
                                <Checkbox
                                    className="border-slate-500 dark:border-slate-400"
                                    id={`cuisine-${cuisine.id}`}
                                    checked={selected}
                                    disabled={atLimit && !selected}
                                    onCheckedChange={() => toggle(cuisine.id)}
                                />
                                <Label
                                    htmlFor={`cuisine-${cuisine.id}`}
                                    className="flex min-h-11 flex-1 cursor-pointer items-center text-sm font-normal"
                                >
                                    {cuisine.name}
                                </Label>
                            </div>
                        );
                    })}
                </div>
                {cuisineError && (
                    <p
                        id="cuisines-error"
                        role="alert"
                        className="text-sm text-red-700 dark:text-red-400"
                    >
                        {cuisineError}
                    </p>
                )}
            </fieldset>
            <p className="text-xs text-slate-600 dark:text-slate-400">
                Cuisine and category do not determine halal certification.
            </p>
        </section>
    );
}

import type { DiscoveryFilters } from '@/types/halalspot/discovery';

type Option = { id: number; name: string };
const style =
    'mt-1 min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-brand';
export function DiscoveryFiltersForm({
    filters,
    categories,
    cuisines,
    onChange,
}: {
    filters: DiscoveryFilters;
    categories: Option[];
    cuisines: Option[];
    onChange: (change: Partial<DiscoveryFilters>) => void;
}) {
    return (
        <div
            aria-label="Restaurant filters"
            className="mb-6 grid gap-4 sm:grid-cols-3"
        >
            <label className="text-sm font-semibold">
                Restaurant category
                <select
                    className={style}
                    value={filters.category ?? ''}
                    onChange={(event) =>
                        onChange({
                            category: event.target.value
                                ? Number(event.target.value)
                                : null,
                        })
                    }
                >
                    <option value="">All categories</option>
                    {categories.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="text-sm font-semibold">
                Cuisine
                <select
                    className={style}
                    value={filters.cuisine ?? ''}
                    onChange={(event) =>
                        onChange({
                            cuisine: event.target.value
                                ? Number(event.target.value)
                                : null,
                        })
                    }
                >
                    <option value="">All cuisines</option>
                    {cuisines.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.name}
                        </option>
                    ))}
                </select>
            </label>
            <label className="text-sm font-semibold">
                Halal evidence
                <select
                    className={style}
                    value={filters.halal ?? ''}
                    onChange={(event) =>
                        onChange({
                            halal:
                                event.target.value === 'verified_certification'
                                    ? 'verified_certification'
                                    : event.target.value ===
                                        'certificate_provided'
                                      ? 'certificate_provided'
                                      : event.target.value === 'self_declared'
                                        ? 'self_declared'
                                        : null,
                        })
                    }
                >
                    <option value="">All acceptable evidence</option>
                    <option value="verified_certification">
                        Verified Certification
                    </option>
                    <option value="certificate_provided">
                        Halal certificate provided
                    </option>
                    <option value="self_declared">Self-declared halal</option>
                </select>
            </label>
        </div>
    );
}

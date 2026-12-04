import { Store } from 'lucide-react';

type Props = {
    name: string;
    description: string;
    nameError?: string;
    descriptionError?: string;
    idPrefix?: string;
    onNameChange: (value: string) => void;
    onDescriptionChange: (value: string) => void;
};

const inputStyles =
    'mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus-visible:border-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white dark:placeholder:text-slate-500';

export function RestaurantDetailsSection({
    name,
    description,
    nameError,
    descriptionError,
    idPrefix = '',
    onNameChange,
    onDescriptionChange,
}: Props) {
    return (
        <section
            aria-labelledby={`${idPrefix}details-heading`}
            className="min-w-0 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-white/10 dark:bg-[#17241f]"
        >
            <div className="flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-900/30">
                    <Store
                        className="size-5 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                    />
                </div>
                <div>
                    <h2
                        id={`${idPrefix}details-heading`}
                        className="text-lg font-bold"
                    >
                        Restaurant details
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                        Tell visitors about this restaurant.
                    </p>
                </div>
            </div>

            <div>
                <label
                    htmlFor={`${idPrefix}name`}
                    className="text-sm font-semibold"
                >
                    Restaurant name
                    <span
                        aria-hidden="true"
                        className="ml-1 text-red-700 dark:text-red-400"
                    >
                        *
                    </span>
                </label>
                <input
                    id={`${idPrefix}name`}
                    type="text"
                    required
                    maxLength={255}
                    autoComplete="off"
                    placeholder="e.g. Al Barakah Restaurant"
                    value={name}
                    onChange={(event) => {
                        onNameChange(event.target.value);
                    }}
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={
                        nameError ? `${idPrefix}name-error` : undefined
                    }
                    className={inputStyles}
                />
                {nameError && (
                    <p
                        id={`${idPrefix}name-error`}
                        role="alert"
                        className="mt-2 text-sm text-red-700 dark:text-red-400"
                    >
                        {nameError}
                    </p>
                )}
            </div>

            <div>
                <div className="flex justify-between gap-2">
                    <label
                        htmlFor={`${idPrefix}description`}
                        className="text-sm font-semibold"
                    >
                        Description (optional)
                    </label>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                        {description.length}/5000
                    </span>
                </div>
                <textarea
                    id={`${idPrefix}description`}
                    rows={4}
                    maxLength={5000}
                    placeholder="Describe the cuisine, ambiance and dining experience..."
                    value={description}
                    onChange={(event) => {
                        onDescriptionChange(event.target.value);
                    }}
                    aria-invalid={Boolean(descriptionError)}
                    aria-describedby={
                        descriptionError
                            ? `${idPrefix}description-error`
                            : undefined
                    }
                    className={inputStyles}
                />
                {descriptionError && (
                    <p
                        id={`${idPrefix}description-error`}
                        role="alert"
                        className="mt-2 text-sm text-red-700 dark:text-red-400"
                    >
                        {descriptionError}
                    </p>
                )}
            </div>
        </section>
    );
}

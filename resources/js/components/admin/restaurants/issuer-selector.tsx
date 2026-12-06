import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';

export type IssuerOption = {
    key: string;
    name: string;
    abbreviation: string | null;
    status: string;
};

export function IssuerSelector({
    issuers,
    value,
    onChange,
    error,
    canRegister,
}: {
    issuers: IssuerOption[];
    value: string;
    onChange: (key: string) => void;
    error?: string;
    canRegister: boolean;
}) {
    const [search, setSearch] = useState('');
    const term = search.trim().toLocaleLowerCase();
    const matches = issuers.filter(
        (issuer) =>
            issuer.key === value ||
            `${issuer.name} ${issuer.abbreviation ?? ''}`
                .toLocaleLowerCase()
                .includes(term),
    );
    const style =
        'mt-1 min-h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-emerald-500';
    return (
        <div className="space-y-3">
            <label className="block text-sm font-semibold">
                Search issuer directory
                <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className={style}
                    placeholder="Organization name or abbreviation"
                />
            </label>
            <label
                htmlFor="evidence-issuer_key"
                className="block text-sm font-semibold"
            >
                Issuing organization
            </label>
            <select
                id="evidence-issuer_key"
                required
                value={value}
                onChange={(event) => onChange(event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby="issuer-directory-help issuer-error"
                className={style}
            >
                <option value="">Select an organization</option>
                {matches.map((issuer) => (
                    <option key={issuer.key} value={issuer.key}>
                        {issuer.name}
                        {issuer.abbreviation ? ` (${issuer.abbreviation})` : ''}
                        {['suspended', 'inactive'].includes(issuer.status)
                            ? ' — restricted'
                            : ''}
                    </option>
                ))}
            </select>
            <InputError id="issuer-error" message={error} />
            <p
                id="issuer-directory-help"
                className="text-sm text-muted-foreground"
            >
                Reference names identify organizations; directory inclusion does
                not establish accreditation. Restricted issuers cannot support
                administrative acceptance.
            </p>
            {matches.length === 0 && (
                <p role="status" className="text-sm">
                    No matching organizations in the directory.
                </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
                {canRegister && (
                    <Link
                        href="/admin/halal-issuers"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-700 underline dark:text-emerald-400"
                    >
                        Register a missing issuer (new tab)
                    </Link>
                )}
                <Button
                    type="button"
                    variant="outline"
                    onClick={() =>
                        router.reload({
                            only: ['issuers'],
                        })
                    }
                >
                    Refresh issuer directory
                </Button>
            </div>
        </div>
    );
}

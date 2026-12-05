import { router, usePage } from '@inertiajs/react';
import { ChevronDown, LocateFixed, MapPin } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import LocalityAutocomplete, {
    type City,
} from '@/components/locality-autocomplete';
import type { DiscoveryFilters } from '@/types/halalspot/discovery';

function label(city: City | null | undefined) {
    return city?.name.startsWith('City of ')
        ? `${city.name.slice(8)} City`
        : city?.name;
}
export default function LocationSelector() {
    const { discoveryLocation, discoveryFilters } = usePage<{
        discoveryLocation?: City | null;
        discoveryFilters?: DiscoveryFilters;
    }>().props;
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<City | null>(
        discoveryLocation ?? null,
    );
    const [locating, setLocating] = useState(false);
    const [applying, setApplying] = useState(false);
    const [error, setError] = useState('');
    const request = useRef(0);
    const pending = useRef(false);
    const container = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const panelId = useId();
    const appliedLabel =
        label(discoveryLocation) ??
        (discoveryLocation === null ? 'All Philippines' : 'Set location');
    function close(focus = false) {
        request.current++;
        setLocating(false);
        setOpen(false);
        if (focus) trigger.current?.focus();
    }
    useEffect(() => {
        if (!open) return;
        function outside(event: PointerEvent) {
            if (!container.current?.contains(event.target as Node)) close();
        }
        function escape(event: KeyboardEvent) {
            if (event.key === 'Escape') close(true);
        }
        document.addEventListener('pointerdown', outside);
        document.addEventListener('keydown', escape);
        return () => {
            request.current++;
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);
    function apply(locality: string) {
        if (pending.current) return;
        pending.current = true;
        setApplying(true);
        setError('');
        router.get(
            '/',
            { ...discoveryFilters, locality, page: 1 },
            {
                preserveScroll: true,
                onSuccess: () => close(true),
                onHttpException: () => {
                    setError(
                        'Unable to apply this location. Please select a recognized Philippine city and try again.',
                    );
                    return false;
                },
                onNetworkError: () => {
                    setError(
                        'Connection interrupted. Your previous discovery location is retained.',
                    );
                    return false;
                },
                onFinish: () => {
                    pending.current = false;
                    setApplying(false);
                },
            },
        );
    }
    function locate() {
        if (locating) return;
        if (!navigator.geolocation) {
            setError(
                'Your browser does not support location access. Choose a city instead.',
            );
            return;
        }
        const current = ++request.current;
        setLocating(true);
        setError('');
        navigator.geolocation.getCurrentPosition(
            () => {
                if (current !== request.current) return;
                setLocating(false);
                // No reverse-geocoding provider is approved. Never store or transmit this position.
                setError(
                    'City lookup from your position is unavailable. Choose a Philippine city instead.',
                );
            },
            (failure) => {
                if (current !== request.current) return;
                setLocating(false);
                setError(
                    failure.code === 1
                        ? 'Location access was denied. Choose a city instead.'
                        : failure.code === 3
                          ? 'Location request timed out. Choose a city instead.'
                          : 'Your position is unavailable. Choose a city instead.',
                );
            },
            { timeout: 10000, maximumAge: 0 },
        );
    }
    return (
        <div
            ref={container}
            className="relative shrink-0"
            onBlur={(event) => {
                if (
                    !pending.current &&
                    !event.currentTarget.contains(event.relatedTarget)
                )
                    close();
            }}
        >
            <button
                ref={trigger}
                type="button"
                aria-label="Set location"
                title={appliedLabel}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                onClick={() => {
                    if (open) close();
                    else {
                        setSelected(discoveryLocation ?? null);
                        setError('');
                        setOpen(true);
                    }
                }}
                className="flex h-10 max-w-29.5 items-center justify-center gap-1 rounded-full border border-border bg-background px-2 text-xs font-medium text-foreground shadow-sm transition-colors hover:border-brand/40 hover:bg-brand/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:max-w-[180px] sm:gap-2 sm:px-3 lg:max-w-[160px]"
            >
                <MapPin
                    aria-hidden="true"
                    className="size-4 shrink-0 text-brand"
                />
                <span className="min-w-0 truncate">{appliedLabel}</span>
                <ChevronDown
                    aria-hidden="true"
                    className="hidden size-3.5 shrink-0 sm:block"
                />
            </button>
            {open && (
                <div
                    id={panelId}
                    role="region"
                    aria-label="Location options"
                    className="absolute top-full left-1/2 z-50 mt-2 max-h-[calc(100dvh-100px)] w-[min(300px,calc(100vw-32px))] -translate-x-1/2 overflow-y-auto rounded-xl border border-border bg-background p-3 shadow-xl lg:left-0 lg:w-80 lg:translate-x-0"
                >
                    <fieldset
                        disabled={applying}
                        className="space-y-4"
                        onInput={() => {
                            request.current++;
                            setLocating(false);
                            setError('');
                        }}
                    >
                        <LocalityAutocomplete
                            key={open ? 'open' : 'closed'}
                            searchUrl="/localities/search"
                            initialCity={selected}
                            onSelect={(city) => {
                                request.current++;
                                setLocating(false);
                                setSelected(city);
                                setError('');
                            }}
                            label="City or area"
                            helpText="Choose a recognized Philippine city or municipality, or explore nationwide."
                            placeholder="Search Philippine cities"
                        />
                        <button
                            type="button"
                            onClick={locate}
                            aria-disabled={locating}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm text-brand"
                        >
                            <LocateFixed
                                className="size-4"
                                aria-hidden="true"
                            />
                            {locating
                                ? 'Finding your location…'
                                : 'Use my current location'}
                        </button>
                        <button
                            type="button"
                            disabled={!selected || applying}
                            onClick={() => {
                                if (selected) apply(selected.code);
                            }}
                            className="min-h-11 w-full rounded-xl bg-brand px-3 font-semibold text-white disabled:opacity-50"
                        >
                            {applying ? 'Applying…' : 'Apply location'}
                        </button>
                        <button
                            type="button"
                            onClick={() => apply('all')}
                            className="min-h-11 w-full rounded-xl border px-3 text-sm font-semibold"
                        >
                            Explore all Philippines
                        </button>
                    </fieldset>
                    {error && (
                        <p
                            role="alert"
                            className="mt-3 text-sm text-destructive"
                        >
                            {error}
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

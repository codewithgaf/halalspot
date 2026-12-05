import { useEffect, useRef, useState, type FormEvent } from 'react';
import { jsonPost } from '@/lib/json-post';
import {
    isDrivingRoute,
    type DrivingRoute,
    type MapPresentation,
} from '@/types/halalspot/directions';
import { RestaurantMap } from './restaurant-map';

type Coordinates = { latitude: number; longitude: number };
export function RestaurantDirections({
    placeId,
    name,
    latitude,
    longitude,
    map,
    available,
}: {
    placeId: string;
    name: string;
    latitude: string | null;
    longitude: string | null;
    map: MapPresentation | null;
    available: boolean;
}) {
    const [query, setQuery] = useState('');
    const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
    const [route, setRoute] = useState<DrivingRoute | null>(null);
    const [phase, setPhase] = useState<'idle' | 'locating' | 'routing'>('idle');
    const [error, setError] = useState('');
    const sequence = useRef(0);
    const active = useRef<AbortController | null>(null);
    useEffect(
        () => () => {
            sequence.current++;
            active.current?.abort();
        },
        [],
    );
    function invalidate() {
        sequence.current++;
        active.current?.abort();
        active.current = null;
        setRoute(null);
        setPhase('idle');
        setError('');
    }
    function locate() {
        if (!available || phase === 'locating') return;
        invalidate();
        setCoordinates(null);
        if (!navigator.geolocation) {
            setError(
                'Location access is not supported. Enter a starting address instead.',
            );
            return;
        }
        const request = sequence.current;
        setPhase('locating');
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                if (request !== sequence.current) return;
                setPhase('idle');
                if (
                    !Number.isFinite(coords.latitude) ||
                    !Number.isFinite(coords.longitude) ||
                    Math.abs(coords.latitude) > 90 ||
                    Math.abs(coords.longitude) > 180
                ) {
                    setError(
                        'Your position is unavailable. Enter a starting address instead.',
                    );
                    return;
                }
                setCoordinates({
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                });
                setQuery('');
            },
            (failure) => {
                if (request !== sequence.current) return;
                setPhase('idle');
                setError(
                    failure.code === 1
                        ? 'Location permission was denied. Enter a starting address instead.'
                        : failure.code === 3
                          ? 'Location request timed out. Enter a starting address instead.'
                          : 'Your position is unavailable. Enter a starting address instead.',
                );
            },
            { timeout: 10000, maximumAge: 0 },
        );
    }
    async function submit(event: FormEvent) {
        event.preventDefault();
        if (!available || phase === 'routing' || phase === 'locating') return;
        if (!coordinates && query.trim().length < 3) {
            setError('Enter a more specific starting address.');
            return;
        }
        invalidate();
        const request = sequence.current;
        const controller = new AbortController();
        active.current = controller;
        setPhase('routing');
        const timeout = setTimeout(() => controller.abort(), 15000);
        try {
            const response = await jsonPost(
                `/restaurants/${encodeURIComponent(placeId)}/directions`,
                coordinates
                    ? {
                          origin_latitude: coordinates.latitude,
                          origin_longitude: coordinates.longitude,
                      }
                    : { origin_query: query.trim() },
                controller.signal,
            );
            if (request !== sequence.current) return;
            const body: unknown = await response.json();
            if (request !== sequence.current) return;
            if (!response.ok) {
                const message =
                    body &&
                    typeof body === 'object' &&
                    'message' in body &&
                    typeof body.message === 'string'
                        ? body.message
                        : 'Driving directions are unavailable. Try another starting location later.';
                setError(
                    response.status === 429
                        ? 'Too many directions requests. Wait before trying again.'
                        : message,
                );
                return;
            }
            if (
                !body ||
                typeof body !== 'object' ||
                !('route' in body) ||
                !isDrivingRoute(body.route)
            ) {
                setError(
                    'The directions response could not be verified. Please try again later.',
                );
                return;
            }
            setRoute(body.route);
        } catch {
            if (request === sequence.current)
                setError(
                    controller.signal.aborted
                        ? 'The directions request timed out. Please try again.'
                        : 'Unable to reach the directions service. Please try again.',
                );
        } finally {
            clearTimeout(timeout);
            if (request === sequence.current) {
                active.current = null;
                setPhase('idle');
            }
        }
    }
    return (
        <section
            aria-labelledby="restaurant-directions-heading"
            className="space-y-4"
        >
            <h2
                id="restaurant-directions-heading"
                className="text-xl font-semibold"
            >
                Location and driving directions
            </h2>
            <RestaurantMap
                name={name}
                latitude={latitude}
                longitude={longitude}
                presentation={map}
                route={route}
            />
            {!available && (
                <p role="status" className="text-sm text-muted-foreground">
                    Driving directions are temporarily unavailable. Use the
                    restaurant address to plan your visit.
                </p>
            )}
            <p className="text-sm text-muted-foreground">
                Requesting directions shares your starting location with the
                routing service. HalalSpot does not save your precise location
                or starting address.
            </p>
            <form onSubmit={submit} className="space-y-4">
                <fieldset disabled={!available} className="space-y-4">
                    <label className="block text-sm font-semibold">
                        Starting location
                        <input
                            type="text"
                            autoComplete="off"
                            required={!coordinates}
                            minLength={3}
                            maxLength={200}
                            value={query}
                            onChange={(event) => {
                                invalidate();
                                setCoordinates(null);
                                setQuery(event.target.value);
                            }}
                            className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-foreground disabled:opacity-50"
                            placeholder="Enter a specific starting address"
                        />
                    </label>
                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={locate}
                            aria-disabled={phase === 'locating'}
                            className="min-h-11 rounded-xl border px-4 font-semibold"
                        >
                            {phase === 'locating'
                                ? 'Finding your starting location…'
                                : 'Use my location for directions'}
                        </button>
                        <button
                            type="submit"
                            disabled={
                                phase === 'routing' || phase === 'locating'
                            }
                            className="min-h-11 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50"
                        >
                            {phase === 'routing'
                                ? 'Finding driving route…'
                                : 'Get driving directions'}
                        </button>
                    </div>
                    {coordinates && (
                        <p role="status" className="text-sm">
                            Shared starting location selected. Request
                            directions when ready.
                        </p>
                    )}
                </fieldset>
            </form>
            {error && (
                <p role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            {route && (
                <div
                    role="status"
                    className="space-y-2 rounded-xl border bg-brand/5 p-4 text-sm"
                >
                    <p>Starting from: {route.originLabel}</p>
                    <p>
                        Driving distance:{' '}
                        <strong>
                            {route.distanceMeters < 1000
                                ? `${Math.round(route.distanceMeters)} m`
                                : `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(route.distanceMeters / 1000)} km`}
                        </strong>
                    </p>
                    <p>
                        Estimated driving time:{' '}
                        <strong>
                            {Math.ceil(route.durationSeconds / 60)} min
                        </strong>
                    </p>
                    <p className="text-xs text-muted-foreground">
                        {route.attribution}
                    </p>
                </div>
            )}
        </section>
    );
}

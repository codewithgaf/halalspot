import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap, Marker, Polyline } from 'leaflet';
import {
    iliganViewport,
    restaurantCoordinates,
} from '@/lib/restaurant-coordinates';
import type {
    DrivingRoute,
    MapPresentation,
} from '@/types/halalspot/directions';
import 'leaflet/dist/leaflet.css';

type Props = {
    name: string;
    latitude: string | null;
    longitude: string | null;
    presentation: MapPresentation | null;
    route?: DrivingRoute | null;
    onCoordinatesChange?: (latitude: string, longitude: string) => void;
    disabled?: boolean;
};
type Runtime = {
    L: typeof import('leaflet');
    map: LeafletMap;
    marker?: Marker;
    line?: Polyline;
};
function textElement(value: string) {
    const text = document.createElement('span');
    text.textContent = value;
    return text;
}
function sync(runtime: Runtime, props: Props) {
    const { L, map } = runtime;
    const point = restaurantCoordinates(props.latitude, props.longitude);
    if (point) {
        const latlng: [number, number] = [point.latitude, point.longitude];
        if (!runtime.marker) {
            runtime.marker = L.marker(latlng, {
                draggable:
                    Boolean(props.onCoordinatesChange) && !props.disabled,
                title: props.name,
                alt: `Restaurant destination: ${props.name}`,
                icon: L.divIcon({
                    html: '<span style="display:block;border:3px solid white;border-radius:50%;background:#047857;width:24px;height:24px;box-shadow:0 1px 5px #0008"></span>',
                    className: '',
                    iconSize: [24, 24],
                    iconAnchor: [12, 12],
                }),
            })
                .addTo(map)
                .bindPopup(textElement(props.name));
        }
        runtime.marker
            .setLatLng(latlng)
            .setPopupContent(textElement(props.name));
        if (props.onCoordinatesChange && !props.disabled)
            runtime.marker.dragging?.enable();
        else runtime.marker.dragging?.disable();
        if (!map.getBounds().contains(latlng)) map.setView(latlng, 15);
    } else if (runtime.marker) {
        runtime.marker.remove();
        runtime.marker = undefined;
    }
    runtime.line?.remove();
    runtime.line = undefined;
    if (props.route) {
        runtime.line = L.polyline(
            props.route.coordinates.map(([lng, lat]) => [lat, lng]),
            { color: '#047857', weight: 5 },
        ).addTo(map);
        map.fitBounds(runtime.line.getBounds().pad(0.15));
    }
}

export function RestaurantMap(props: Props) {
    const element = useRef<HTMLDivElement>(null);
    const runtime = useRef<Runtime | null>(null);
    const current = useRef(props);
    const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>(
        'loading',
    );
    const tileUrl = props.presentation?.tileUrl;
    const attribution = props.presentation?.attribution;
    const editable = Boolean(props.onCoordinatesChange);
    useEffect(() => {
        current.current = props;
        if (runtime.current) sync(runtime.current, props);
    }, [props]);
    useEffect(() => {
        if (!tileUrl || !element.current) return;
        let disposed = false;
        let observer: ResizeObserver | undefined;
        let frame = 0;
        let map: LeafletMap | undefined;
        void import('leaflet')
            .then((L) => {
                if (disposed || !element.current) return;
                setPhase('loading');
                const initial = restaurantCoordinates(
                    current.current.latitude,
                    current.current.longitude,
                );
                map = L.map(element.current, {
                    scrollWheelZoom: false,
                    maxZoom: 19,
                }).setView(
                    initial
                        ? [initial.latitude, initial.longitude]
                        : [iliganViewport.latitude, iliganViewport.longitude],
                    initial ? 15 : iliganViewport.zoom,
                );
                const state: Runtime = { L, map };
                runtime.current = state;
                const select = (lat: number, lng: number) => {
                    const active = current.current;
                    if (!active.onCoordinatesChange || active.disabled) return;
                    const point = map!.wrapLatLng(L.latLng(lat, lng));
                    if (
                        !Number.isFinite(point.lat) ||
                        !Number.isFinite(point.lng) ||
                        Math.abs(point.lat) > 90 ||
                        Math.abs(point.lng) > 180
                    )
                        return;
                    active.onCoordinatesChange(
                        point.lat.toFixed(7),
                        point.lng.toFixed(7),
                    );
                };
                // Attach on layeradd so replacement markers get one drag listener.
                map.on('layeradd', (event) => {
                    if (event.layer instanceof L.Marker && editable) {
                        event.layer.on('dragend', () => {
                            const point = (event.layer as Marker).getLatLng();
                            select(point.lat, point.lng);
                        });
                    }
                });
                if (editable)
                    map.on('click', (event) =>
                        select(event.latlng.lat, event.latlng.lng),
                    );
                const tiles = L.tileLayer(tileUrl, {
                    attribution: `${textElement(attribution ?? '').innerHTML} | <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>`,
                    maxZoom: 19,
                    referrerPolicy: 'origin',
                    updateWhenIdle: true,
                    keepBuffer: 0,
                });
                let tileFailed = false;
                // A new user-driven pan/zoom starts a new batch; do not retry
                // failed tiles automatically or keep a previous batch's error.
                tiles.on('loading', () => {
                    tileFailed = false;
                    if (!disposed) setPhase('loading');
                });
                tiles.on('tileerror', () => {
                    tileFailed = true;
                    if (!disposed) setPhase('failed');
                });
                tiles.on('load', () => {
                    if (!disposed && !tileFailed) setPhase('ready');
                });
                tiles.addTo(map);
                sync(state, current.current);
                observer = new ResizeObserver(() => {
                    cancelAnimationFrame(frame);
                    frame = requestAnimationFrame(() =>
                        map?.invalidateSize({ pan: false }),
                    );
                });
                observer.observe(element.current);
            })
            .catch(() => {
                if (!disposed) {
                    setPhase('failed');
                    map?.remove();
                    runtime.current = null;
                }
            });
        return () => {
            disposed = true;
            observer?.disconnect();
            cancelAnimationFrame(frame);
            map?.remove();
            runtime.current = null;
        };
    }, [tileUrl, attribution, editable]);
    if (!props.presentation)
        return (
            <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                The map is temporarily unavailable.{' '}
                {editable
                    ? 'Enter the restaurant coordinates below.'
                    : 'Use the restaurant address or open Google Maps directions.'}
            </p>
        );
    return (
        <div className="min-w-0 space-y-2">
            {phase === 'loading' && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading restaurant map…
                </p>
            )}
            {phase === 'failed' && (
                <p role="status" className="text-sm text-muted-foreground">
                    The map could not be loaded.{' '}
                    {editable
                        ? 'Your form details and manual coordinates remain available.'
                        : 'The restaurant address and Google Maps directions remain available.'}
                </p>
            )}
            <div
                ref={element}
                role="region"
                aria-label={
                    editable
                        ? 'Restaurant location picker'
                        : `Restaurant location map: ${props.name}`
                }
                aria-busy={phase === 'loading'}
                aria-disabled={props.disabled || undefined}
                tabIndex={0}
                className="relative z-0 h-72 w-full rounded-xl border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 sm:h-96"
            />
            <p className="text-xs text-muted-foreground">
                {editable
                    ? 'Click the map or drag the marker to select the restaurant. Keyboard users can enter latitude and longitude below. A marker does not verify geographic eligibility.'
                    : 'Use the map controls to zoom. Drag to pan; page scrolling remains available.'}
            </p>
        </div>
    );
}

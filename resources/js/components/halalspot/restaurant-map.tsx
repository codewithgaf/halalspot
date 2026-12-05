import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap } from 'leaflet';
import type {
    DrivingRoute,
    MapPresentation,
} from '@/types/halalspot/directions';
import 'leaflet/dist/leaflet.css';

function escapeAttribution(value: string) {
    const element = document.createElement('span');
    element.textContent = value;
    return element.innerHTML;
}
export function RestaurantMap({
    name,
    latitude,
    longitude,
    presentation,
    route,
}: {
    name: string;
    latitude: string | null;
    longitude: string | null;
    presentation: MapPresentation | null;
    route: DrivingRoute | null;
}) {
    const element = useRef<HTMLDivElement>(null);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(Boolean(presentation));
    const tileUrl = presentation?.tileUrl;
    const attribution = presentation?.attribution;
    useEffect(() => {
        if (
            !tileUrl ||
            !element.current ||
            latitude === null ||
            longitude === null
        )
            return;
        const lat = Number(latitude);
        const lon = Number(longitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
        let disposed = false;
        let map: LeafletMap | undefined;
        void import('leaflet')
            .then((L) => {
                if (disposed || !element.current) return;
                setFailed(false);
                setLoading(true);
                map = L.map(element.current, {
                    scrollWheelZoom: false,
                }).setView([lat, lon], 15);
                const tiles = L.tileLayer(tileUrl, {
                    attribution: `${escapeAttribution(attribution ?? '')} | <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>`,
                    maxZoom: 19,
                });
                tiles.on('tileerror', () => {
                    if (!disposed) {
                        setFailed(true);
                        setLoading(false);
                    }
                });
                tiles.on('load', () => {
                    if (!disposed) setLoading(false);
                });
                tiles.addTo(map);
                const icon = L.divIcon({
                    html: '<span style="display:block;border:3px solid white;border-radius:50%;background:#047857;width:24px;height:24px;box-shadow:0 1px 5px #0008"></span>',
                    className: '',
                    iconSize: [24, 24],
                    iconAnchor: [12, 12],
                });
                const text = document.createElement('span');
                text.textContent = name;
                L.marker([lat, lon], {
                    icon,
                    title: name,
                    alt: `Restaurant destination: ${name}`,
                })
                    .addTo(map)
                    .bindTooltip(text);
                if (route) {
                    const line = L.polyline(
                        route.coordinates.map(([x, y]) => [y, x]),
                        { color: '#047857', weight: 5 },
                    ).addTo(map);
                    map.fitBounds(line.getBounds().pad(0.15));
                }
            })
            .catch(() => {
                if (!disposed) {
                    setFailed(true);
                    setLoading(false);
                }
            });
        return () => {
            disposed = true;
            map?.remove();
        };
    }, [tileUrl, attribution, latitude, longitude, name, route]);
    if (!presentation)
        return (
            <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                The map is temporarily unavailable. Use the restaurant address
                above.
            </p>
        );
    return (
        <div className="space-y-2">
            {loading && !failed && (
                <p role="status" className="text-sm text-muted-foreground">
                    Loading restaurant map…
                </p>
            )}
            {failed && (
                <p role="status" className="text-sm text-muted-foreground">
                    The map could not be loaded. The restaurant address and
                    directions information remain available.
                </p>
            )}
            <div
                ref={element}
                role="region"
                aria-label={`Restaurant location map: ${name}`}
                aria-busy={loading}
                tabIndex={0}
                className="relative z-0 h-72 w-full rounded-xl border sm:h-96"
            />
            <p className="text-xs text-muted-foreground">
                Map scrolling is disabled so the page remains easy to scroll.
                Use the map controls to zoom.
            </p>
        </div>
    );
}

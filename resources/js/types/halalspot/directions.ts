export type DrivingRoute = {
    coordinates: [number, number][];
    distanceMeters: number;
    durationSeconds: number;
    originLabel: string;
    attribution: string;
};
export type MapPresentation = { tileUrl: string; attribution: string };

export function isDrivingRoute(value: unknown): value is DrivingRoute {
    if (!value || typeof value !== 'object') return false;
    const route = value as Record<string, unknown>;
    return (
        Array.isArray(route.coordinates) &&
        route.coordinates.length >= 2 &&
        route.coordinates.length <= 20000 &&
        route.coordinates.every(
            (point: unknown) =>
                Array.isArray(point) &&
                point.length === 2 &&
                typeof point[0] === 'number' &&
                typeof point[1] === 'number' &&
                Number.isFinite(point[0]) &&
                Number.isFinite(point[1]) &&
                Math.abs(point[0]) <= 180 &&
                Math.abs(point[1]) <= 90,
        ) &&
        typeof route.distanceMeters === 'number' &&
        Number.isFinite(route.distanceMeters) &&
        route.distanceMeters >= 0 &&
        route.distanceMeters <= 20000000 &&
        typeof route.durationSeconds === 'number' &&
        Number.isFinite(route.durationSeconds) &&
        route.durationSeconds >= 0 &&
        route.durationSeconds <= 604800 &&
        typeof route.originLabel === 'string' &&
        route.originLabel.length > 0 &&
        route.originLabel.length <= 255 &&
        typeof route.attribution === 'string' &&
        route.attribution.length > 0 &&
        route.attribution.length <= 500
    );
}

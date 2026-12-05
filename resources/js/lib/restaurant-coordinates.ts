export type RestaurantCoordinates = { latitude: number; longitude: number };

export function restaurantCoordinates(
    latitude: string | null,
    longitude: string | null,
): RestaurantCoordinates | null {
    if (
        latitude === null ||
        longitude === null ||
        latitude.trim() === '' ||
        longitude.trim() === ''
    )
        return null;
    const lat = Number(latitude);
    const lng = Number(longitude);
    return Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lng) <= 180
        ? { latitude: lat, longitude: lng }
        : null;
}

// GeoNames 1711084, WGS84, checked 2026-12-05 (CC BY 4.0).
// Display viewport only: never selected coordinates or administrative proof.
export const iliganViewport = {
    latitude: 8.2289,
    longitude: 124.24344,
    zoom: 13,
};

import { RestaurantMap } from '@/components/halalspot/restaurant-map';
import { restaurantCoordinates } from '@/lib/restaurant-coordinates';
import type { MapPresentation } from '@/types/halalspot/directions';

type Props = {
    latitude: string;
    longitude: string;
    onChange: (latitude: string, longitude: string) => void;
    map: MapPresentation | null;
    disabled?: boolean;
    errors?: { latitude?: string; longitude?: string };
};
export function RestaurantLocationPicker({
    latitude,
    longitude,
    onChange,
    map,
    disabled = false,
    errors = {},
}: Props) {
    const point = restaurantCoordinates(latitude, longitude);
    return (
        <div className="min-w-0 space-y-4">
            <RestaurantMap
                name="Restaurant location"
                latitude={latitude}
                longitude={longitude}
                presentation={map}
                onCoordinatesChange={onChange}
                disabled={disabled}
            />
            <p role="status" className="text-sm text-muted-foreground">
                {point
                    ? `Selected restaurant coordinates: ${latitude}, ${longitude}. Review before saving.`
                    : 'No restaurant location selected. The initial map view is not saved as restaurant coordinates.'}
            </p>
            <p className="text-xs text-muted-foreground">
                Default Iligan starting view:{' '}
                <a
                    href="https://www.geonames.org/1711084/iligan.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                >
                    GeoNames (CC BY 4.0)
                </a>
                . Other localities can be reached by panning or entering
                coordinates.
            </p>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                {(['latitude', 'longitude'] as const).map((field) => (
                    <label
                        key={field}
                        className="block min-w-0 text-sm font-semibold capitalize"
                    >
                        {field === 'latitude' ? 'Latitude' : 'Longitude'}
                        <input
                            type="number"
                            step="0.0000001"
                            min={field === 'latitude' ? -90 : -180}
                            max={field === 'latitude' ? 90 : 180}
                            value={field === 'latitude' ? latitude : longitude}
                            disabled={disabled}
                            onChange={(event) =>
                                onChange(
                                    field === 'latitude'
                                        ? event.target.value
                                        : latitude,
                                    field === 'longitude'
                                        ? event.target.value
                                        : longitude,
                                )
                            }
                            aria-invalid={Boolean(errors[field])}
                            className="mt-2 min-h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-500 dark:border-white/15 dark:bg-[#12251d] dark:text-white"
                        />
                        {errors[field] && (
                            <span
                                role="alert"
                                className="mt-1 block text-sm text-red-700 dark:text-red-400"
                            >
                                {errors[field]}
                            </span>
                        )}
                    </label>
                ))}
            </div>
            <p className="text-xs text-muted-foreground">
                Coordinates are optional for a private draft; both are required
                together. Publication requires current geographic and halal
                evidence review.
            </p>
        </div>
    );
}

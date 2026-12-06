import { RestaurantMap } from '@/components/halalspot/restaurant-map';
import { EvidenceReportForm } from '@/components/halalspot/evidence-report-form';
import { RestaurantSaveAction } from '@/components/halalspot/restaurant-save-action';
import { HalalClassification } from '@/components/halalspot/halal-classification';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, MapPin, UtensilsCrossed } from 'lucide-react';
import PublicLayout from '@/layouts/public-layout';
import type { PlaceDetail } from '@/types/halalspot/place-detail';

type RestaurantShowProps = {
    place: PlaceDetail;
};

export default function RestaurantShow({ place }: RestaurantShowProps) {
    const location = [
        place.address,
        place.city,
        place.province,
        place.countryCode,
    ]
        .filter(Boolean)
        .join(', ');

    return (
        <PublicLayout>
            <Head title={place.name} />

            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
                <Link
                    href="/"
                    className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Back to restaurants
                </Link>

                <article className="mt-6 overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
                    <div className="flex aspect-video items-center justify-center bg-brand/10 sm:aspect-21/9">
                        {place.imageUrl ? (
                            <img
                                src={place.imageUrl}
                                alt={`Restaurant: ${place.name}`}
                                className="size-full object-cover"
                            />
                        ) : (
                            <UtensilsCrossed
                                className="size-16 text-brand/50"
                                aria-hidden="true"
                            />
                        )}
                    </div>

                    <div className="space-y-8 p-5 sm:p-8">
                        <header>
                            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                                {place.name}
                            </h1>

                            <p className="mt-3 flex items-start gap-2 text-sm text-muted-foreground sm:text-base">
                                <MapPin
                                    className="mt-0.5 size-5 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>{location}</span>
                            </p>
                        </header>

                        {place.halalStatus && (
                            <section aria-label="Halal evidence">
                                <HalalClassification
                                    status={place.halalStatus}
                                />
                                {place.evidenceSummary && (
                                    <dl className="mt-4 space-y-2 text-sm text-muted-foreground">
                                        {place.evidenceSummary.issuer && (
                                            <div>
                                                <dt className="font-semibold text-foreground">
                                                    {place.halalStatus ===
                                                    'certificate_provided'
                                                        ? 'Stated issuing organization'
                                                        : 'Certifying organization'}
                                                </dt>
                                                <dd>
                                                    {
                                                        place.evidenceSummary
                                                            .issuer
                                                    }
                                                </dd>
                                            </div>
                                        )}
                                        <div>
                                            <dt className="font-semibold text-foreground">
                                                Reviewed on
                                            </dt>
                                            <dd>
                                                {
                                                    place.evidenceSummary
                                                        .reviewedOn
                                                }{' '}
                                                (Asia/Manila)
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="font-semibold text-foreground">
                                                Evidence valid until
                                            </dt>
                                            <dd>
                                                {
                                                    place.evidenceSummary
                                                        .validUntil
                                                }
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="font-semibold text-foreground">
                                                Renewal or reassessment due
                                            </dt>
                                            <dd>
                                                {
                                                    place.evidenceSummary
                                                        .reassessBy
                                                }
                                            </dd>
                                        </div>
                                    </dl>
                                )}
                                <p className="mt-3 text-sm text-muted-foreground">
                                    HalalSpot reviews evidence and does not
                                    issue halal certificates.
                                </p>
                            </section>
                        )}
                        {(place.category ||
                            (place.cuisines?.length ?? 0) > 0) && (
                            <section aria-label="Restaurant classification">
                                <h2 className="text-xl font-semibold">
                                    Category and cuisines
                                </h2>
                                <p className="mt-3 text-muted-foreground">
                                    {[place.category, ...(place.cuisines ?? [])]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                            </section>
                        )}
                        {(place.photos?.length ?? 0) > 0 && (
                            <section
                                aria-label="Restaurant photos"
                                className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                            >
                                {place.photos?.map((photo, index) => (
                                    <img
                                        key={photo.id}
                                        src={photo.url}
                                        alt={`${place.name}, photo ${index + 1}`}
                                        loading="lazy"
                                        className="aspect-video w-full rounded-xl object-cover"
                                    />
                                ))}
                            </section>
                        )}
                        <section
                            aria-labelledby="restaurant-location-heading"
                            className="space-y-4"
                        >
                            <h2
                                id="restaurant-location-heading"
                                className="text-xl font-semibold"
                            >
                                Restaurant location
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {location}
                            </p>
                            <RestaurantMap
                                name={place.name}
                                latitude={place.latitude}
                                longitude={place.longitude}
                                presentation={place.map ?? null}
                            />
                            {place.externalDirectionsUrl && (
                                <a
                                    href={place.externalDirectionsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                                >
                                    Get directions in Google Maps
                                    <span className="sr-only">
                                        {' '}
                                        (opens in a new tab)
                                    </span>
                                </a>
                            )}
                            <p className="text-sm text-muted-foreground">
                                Directions open Google Maps in a new tab. Choose
                                your starting location there.
                            </p>
                        </section>
                        <RestaurantSaveAction place={place} />
                        <EvidenceReportForm
                            placeId={place.id}
                            enabled={place.reportsEnabled ?? false}
                        />

                        <section aria-labelledby="about-heading">
                            <h2
                                id="about-heading"
                                className="text-xl font-semibold text-foreground"
                            >
                                About this restaurant
                            </h2>

                            <p className="mt-3 leading-7 text-muted-foreground">
                                {place.description ||
                                    'Description not yet available.'}
                            </p>
                        </section>
                    </div>
                </article>
            </div>
        </PublicLayout>
    );
}

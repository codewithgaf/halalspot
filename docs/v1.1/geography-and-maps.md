# Geographic eligibility and map provider evaluation

Current amendment, 2026-12-07: **GEO-CR-001 Option B** accepts source-backed administrator location confirmation for MVP publication. Independent authoritative containment, PostGIS and boundary datasets are deferred. Follow requirements-amendment-004-geo-cr-001.md and geo-cr-001-operations.md. The previous research/dependency recommendations below are preserved as historical/future-provider context; they are no longer a mandatory MVP onboarding gate. Locality/address/coordinates, accountable review, expiry, permanent invalidation, halal requirements and synthetic production exclusion remain mandatory.

Current scope/status: [current-status.md](current-status.md). MAP-CR-001 supersedes the earlier embedded live-routing requirement and no-push handoff: MAP-01A uses local/configurable Leaflet tiles and external Google Maps directions; MAP-01B is deferred. Earlier checkpoint statements below are historical. No merge/deployment is authorized.

Review date: 2026-12-05. No provider selected, account purchased, credential configured or live smoke test performed.

## DEP-01

Reuse resources/data/philippine-cities.json (1,642 localities, source/revision/license in docs/DATA_SOURCES.md). Retain official PSGC code on restaurant records in stage 2 rather than only locality text. Independent cities may have no province. Do not require a fabricated province or constrain publication to Iligan. Barangays need reliable branch-specific data before selection support.

The [PSA PSGC directory](https://psa.gov.ph/classification/psgc) supplies official classifications and releases. This lookup is not point-in-locality geometry. Evaluate licensed reverse-geocoding with administrative matching and ambiguity/manual-review handling, or an authoritative NAMRIA/Geoportal source with demonstrable provenance and licensing. A provider's approximate reverse-geocode result is not definitive proof; document confidence, matching, boundary cases, source version and review procedure. No approved authoritative coordinate source is configured here; publication remains a DEP-01 integration dependency. Do not use rectangles or guessed municipal polygons as proof, or introduce PostGIS/nationwide polygons without justification.

## DEP-04 options

| Option                                                                   | Suitability                                                  | Costs/risks and missing decisions                                                                                  |
| ------------------------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Stable Leaflet + licensed raster tiles/geocoding + hosted driving router | Smallest likely fit for restaurant marker and route polyline | Separate tile/geocoder/router quotas and privacy terms; verify Philippine branch/locality coverage with real cases |
| MapLibre + licensed vector tile/geocoder/router                          | More styling and vector capabilities                         | More integration work; unnecessary for initial marker/route unless existing design needs it                        |
| Managed all-in-one commercial mapping API                                | Fewer integrations, potentially stronger support             | Billing, restrictions, attribution, data handling and quota caps need founder review                               |
| Self-hosted map/geocoder/router                                          | Operational control                                          | Large data/update/infrastructure burden, outside simplest MVP approach                                             |

[Leaflet official site](https://leafletjs.com/) distinguishes the current 2.0 beta from stable 1.x; do not select beta APIs without necessity. [MapTiler Cloud](https://www.maptiler.com/cloud/) is a candidate licensed map/geocoding service; routing remains a separate evaluation. [Openrouteservice restrictions](https://giscience.github.io/openrouteservice/hosted-api-restrictions) document hosted directions limits. Its [plans/account portal](https://account.heigit.org/info/plans) must be reviewed in the actual account; no free/commercial entitlement or numeric price is assumed. Its [official migration announcement](https://ask.openrouteservice.org/t/reducing-the-quota-of-deprecated-api-api-openrouteservice-org/8013) warns of reduced quota on a deprecated endpoint, so confirm current base URL before implementation.

[OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/) requires attribution, identifiable requests and caching, prohibits bulk/offline fetching and offers no availability guarantee. [Public Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/) prohibits client-side autocomplete. Do not treat public/demo infrastructure as a production contract.

Recommendation for review: stable Leaflet with a licensed map/geocoding service and compatible hosted driving router after Philippine coverage, permitted commercial use, data-processing terms and budget cap are approved. No library installed until this decision is made. Approval requires a specific plan/account and privacy review; this document does not resolve DEP-04.

## Future implementation/configuration contract

Use server-held provider secrets and a fixed approved host, short connection/read timeouts, rate limits, bounded origin coordinates/query, no arbitrary-URL proxy and no ordinary origin logging. Public tokens, if needed, must be origin-restricted. Only server-rechecked eligible restaurant destinations may be routed to. Validate GeoJSON geometry, numeric road distance/duration and bounds; abort/ignore stale requests. Use deterministic HTTP fakes in CI; separately authorize a live smoke test.

Do not request geolocation before an explicit user action. Provide manual origin fallback for denial, unsupported context, timeout or unavailable position. Do not persist origins. Explain provider location-data handling before transfer. Restaurant address/details must remain useful when providers fail; accessible textual road distance/ETA and visible attribution accompany maps. Never display a straight-line estimate as driving distance or invented ETA.

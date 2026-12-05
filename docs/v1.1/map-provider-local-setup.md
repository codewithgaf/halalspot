# MAP-01A tile source and zero-budget setup

Reviewed 2026-12-05. Leaflet 1.9.4 remains the renderer. Current local-only .env explicitly configures OpenStreetMap Standard raster tiles; no API key, account or billing is used. .env is ignored and is never pushed. Checked a single identified HEAD request: HTTP 200, image/png, ETag and Cache-Control present. No tile body was downloaded by that probe. Automated browser checks/screenshots use clearly labeled local synthetic tiles, not OSM requests. Full visual accuracy/live availability and production capacity are not established by that probe.

The [official OSMF tile policy](https://operations.osmfoundation.org/policies/tiles/) permits modest interactive viewing with visible attribution, valid browser identification/referrer and ordinary HTTP caching. It prohibits bulk/offline fetching and cache bypass, and provides best-effort service with possible withdrawal. This is suitable for limited manual local development under the founder's authorization; a public commercial launch needs an explicit traffic/suitability decision and a replaceable provider. Open geographic data does not imply unlimited hosted tiles.

## Local configuration actually used

```dotenv
MAPS_TILES_APPROVED=true
MAPS_TILE_URL=https://tile.openstreetmap.org/{z}/{x}/{y}.png
MAPS_TILE_ATTRIBUTION="OpenStreetMap standard tiles"
MAPS_ALLOWED_TILE_HOSTS=tile.openstreetmap.org
MAPS_ROUTES_APPROVED=false
MAPS_DAILY_ROUTE_LIMIT=0
```

The committed config/.env.example keep tiles disabled by default. Tests explicitly disable live tiles; only isolated browser response fixtures enable local test imagery. No provider secret is exposed. MapPresentation requires approval plus an allowlisted HTTPS host, disallows credential-bearing URLs and bounds configuration length. Retain these checks when switching providers.

Leaflet requests visible viewport tiles directly through the browser, uses origin-only referrers, idle updates and no retained tile buffer. The browser honors provider cache headers; no application no-cache headers, proxy, prefetch/background downloader or offline cache is added for tiles. Do not disable browser caching during ordinary OSM use. Copyright attribution links to [OpenStreetMap copyright](https://www.openstreetmap.org/copyright) on the visible map; do not cover or hide it. Public direction links use noopener/noreferrer, independently of map tile referrers.

Third-party tiles reveal the client's IP, browser metadata and viewed tile area to the tile operator; origin-only referrers avoid exposing private administration paths. They do not transmit restaurant names, evidence notes or a user's precise origin. Only use business locations; manual coordinates remain available when remote imagery is unsuitable/unavailable. Review the provider privacy/terms and add an operator contact before production approval.

## Viewport reference

The initial Iligan display position 8.22890, 124.24344 is from [GeoNames feature 1711084](https://www.geonames.org/1711084/iligan.html), WGS84, checked 2026-12-05. [GeoNames data terms](https://www.geonames.org/about.html) use CC BY 4.0; the picker credits and links the source. It is a display reference only, never saved as selected coordinates. The official locality directory has names/codes but no locality centers: no centers for other localities are guessed. Enter known coordinates or pan to other localities. GeoNames administrative mappings are not used for publication verification.

## Optional Geoapify alternative — not configured

The current [Geoapify pricing](https://www.geoapify.com/pricing/) documents a free 3,000-credit/day plan; commercial use requires applicable attribution/terms. [Maps documentation](https://apidocs.geoapify.com/docs/maps/) specifies the raster style/template and API key. No account or key was supplied or created. After founder approval, the founder may create an account/project, select only the free plan without automatic billing, create a tiles-only browser key with permitted origins restricted to the actual app, and copy the exact licensed HTTPS raster URL/attribution into the variables above with maps.geoapify.com allowlisted. Confirm actual plan quotas and hard limits first. Browser keys are public credentials; do not use a private server key. Keep disabled until the supplied key, exact provider URL and required linked/logo attribution are reviewed and implemented; the current OSM-focused attribution renderer escapes provider text and must not be assumed to satisfy every alternative provider's link/logo requirements. The earlier provider-recommendation.md contains the historical wider routing comparison; MAP-01B costs are no longer prerequisites for MAP-01A.

## Public directions

[Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started) require no API key. The server constructs only https://www.google.com/maps/dir/ with api=1, URL-encoded persisted latitude,longitude and travelmode=driving after shared public eligibility succeeds. No origin or arbitrary redirect parameter is accepted. Clicking opens Google Maps; it handles origin selection, permission, routing and navigation. Tile failure cannot disable this handoff while the destination remains eligible. This is an external service handoff, not embedded road routing or a geographic verification result.

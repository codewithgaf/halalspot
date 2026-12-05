# MAP-01 provider-neutral implementation

Current scope/status: [current-status.md](current-status.md). MAP-CR-001 supersedes the earlier embedded live-routing requirement and no-push handoff: MAP-01A uses local/configurable Leaflet tiles and external Google Maps directions; MAP-01B is deferred. Earlier checkpoint statements below are historical. No merge/deployment is authorized.

Live integrations remain closed under the founder decision. This implementation does not establish live geography, map tiles, geocoding or driving routes. No account, credential, external service or billing was configured; authorized external spending remains ₱0.

## Implemented behavior

Leaflet 1.9.4 renders approved tiles, an eligible restaurant destination marker and validated route geometry. It is a local BSD-2-Clause presentation library, not a geographic dataset or routing service. Its license is preserved in docs/licenses/leaflet-BSD-2-Clause.txt. The small dependency avoids a second React integration wrapper; it loads dynamically when an approved map presentation exists. No default public OSM/demo tile service is configured. Attribution is rendered as text with a separate OSM contributors link. Tile hosts must be explicitly approved HTTPS hosts; credential-bearing URLs are rejected. Future provider-specific attribution obligations must be checked before activation.

The directions section supports manual starting addresses and explicit device-location permission. Location is never requested on load. Denial, unavailable position and timeout retain manual entry. Origins and route geometry stay in component memory; no local storage, session input flash, database persistence or application origin logging is introduced. HTTP responses are private/no-store. Browser requests use same-origin POST and CSRF protection. Provider/operator access logs and telemetry must also be reviewed before activation; application code cannot promise their retention behavior.

DirectionsProvider is the sole narrow server contract: resolve a manual origin unambiguously and return an actual driving route, road distance and duration or a typed failure. UnavailableDirectionsProvider is the only installed binding. No production fake or external HTTP adapter exists. Destination identity always comes from the freshly eligible database restaurant; callers cannot supply a destination. Input accepts exactly one origin address or coordinate pair. Response validation bounds geometry, metrics and labels and checks endpoint proximity to the destination. The spherical-distance calculation is only a plausibility check; displayed distance and ETA come exclusively from the provider response. It is never used as administrative containment proof or a road-distance estimate.

Requests have per-client throttling and a global daily Manila-date request cap. The cap increments before the provider call, including failures. A future production activation requires a shared persistent atomic cache, provider account quotas, approved spending cap and bounded server HTTP timeouts. Current test cache is array-only and does not establish cross-process quota protection. Route origins are not cached: any future caching requires approved provider terms and location privacy review. Client requests abort after 15 seconds, cancel on origin changes and ignore stale replies; aborting a browser request does not guarantee upstream computation stops.

When map or routing configuration is absent, the restaurant address, trust summary, photos, Saved Places and report form remain usable. Invalid/expired destinations fail before routing, and eligibility is rechecked after a provider call. Configuration flags alone cannot install a live provider. The detail form remains disabled while the unavailable binding is installed.

## Activation gates

1. Founder approves a provider, credentials/account and request/spending caps; no activation is authorized by this document.
2. Verify Philippine address/road coverage and exact attribution, tile caching, geocoding storage, commercial-use and privacy terms. See provider-recommendation.md for cost assumptions and official sources.
3. Implement one approved server adapter using fixed allowlisted HTTPS endpoints, private credentials and explicit connection/response deadlines; reject ambiguous origins and provider errors.
4. Configure MAPS_TILES_APPROVED, MAPS_TILE_URL, MAPS_TILE_ATTRIBUTION and MAPS_ALLOWED_TILE_HOSTS only for that approved tile contract. Browser tile credentials, if required, must be explicitly public, domain-restricted and quota-restricted. Never place a private server key here.
5. Enable MAPS_ROUTES_APPROVED with a positive MAPS_DAILY_ROUTE_LIMIT only after the adapter, shared atomic cache and upstream quota protection are verified. Current defaults stay closed/zero.
6. Independently approve and verify authoritative coordinate-to-locality geography. Maps, recognized PSGC codes and road snapping do not prove administrative containment.
7. Perform a separately authorized live smoke test, privacy/logging review and responsive/keyboard/provider-outage QA before production release.

## Verification boundary

Targeted server tests use isolated synthetic destinations and injected test providers. Browser tests intercept disposable browser responses and use local synthetic tiles; they do not activate an application provider. They verify consent, destination marker, responsive themes, distance/ETA display, denial/manual fallback, malformed responses, tile-network outage/loading and stale/canceled requests. These tests establish application behavior, not real provider accuracy or availability.

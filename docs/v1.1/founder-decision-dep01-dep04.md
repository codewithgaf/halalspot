Founder Decision — DEP-01 and DEP-04: Geographic Verification, Maps, Geocoding and Routing

I approve Option 1: Keep live external integrations closed pending provider approval.

The current authorized external provider spending budget is ₱0. Do not purchase services, activate paid subscriptions or configure billing without my explicit approval.

However, continue implementing all safe and independently testable functionality. Do not stop the entire A-02B through MAP-01 implementation because external providers remain unresolved.

### DEP-01 — Philippine Geographic Eligibility

Iligan City is HalalSpot's first launch market, not its exclusive publication boundary.

Support eligible restaurants throughout the Philippines.

Reuse our existing Philippine locality reference data and evaluate authoritative sources, including:

- Philippine Statistics Authority and PSGC reference data.
- NAMRIA.
- Geoportal Philippines.
- Other authoritative geographic datasets with appropriate licensing and documented provenance.

Distinguish administrative locality validation from actual coordinate verification.

A recognized locality code alone does not prove that restaurant coordinates belong to that locality.

Do not invent geographic boundaries or use a simple bounding rectangle as definitive geographic verification.

Implement a proportionate, server-side geographic eligibility mechanism that can use an approved authoritative dataset or suitable verification provider.

Prefer locally maintained, legally usable authoritative data when practical to reduce recurring API costs.

Keep publication fail-closed when mandatory geographic eligibility cannot be established.

### DEP-04 — Maps, Geocoding and Routing

Review the existing provider comparison in docs/v1.1/geography-and-maps.md.

Evaluate suitable options, including:

- Leaflet.
- MapLibre GL JS.
- MapTiler.
- Geoapify.
- openrouteservice.
- Google Maps Platform.
- Mapbox.

These are evaluation candidates, not approved providers.

Compare:

- Philippine coverage.
- Map and address accuracy.
- Driving route coverage.
- Free-tier availability.
- Request limits.
- Production-use licensing.
- Attribution requirements.
- Privacy and location-data handling.
- Commercial usage restrictions.
- API costs.
- Operational reliability.
- Compatibility with our existing Laravel and React architecture.
- Vendor lock-in.
- Implementation and maintenance complexity.

Verify current pricing and terms using official provider documentation. Do not assume historical free-tier limits are still available.

Recommend the simplest suitable provider combination for an early-stage Philippine startup.

### Continue Implementation

Proceed with the following where possible:

1. Geographic eligibility domain rules.
2. Validated Philippine locality selection.
3. Latitude and longitude validation.
4. Minimal provider interfaces where justified.
5. Map presentation components.
6. Restaurant destination marker behavior.
7. Explicit permission-based geolocation.
8. Manual starting location entry.
9. Origin and destination validation.
10. Driving-route response contracts.
11. Distance and ETA presentation.
12. Loading, empty and unavailable states.
13. Safe network error handling.
14. Request cancellation and stale-response protection.
15. Rate limiting and appropriate caching.
16. Environment-based configuration.
17. Deterministic fake providers for automated tests.
18. Responsive and accessible user interfaces.

Use the existing architecture and reusable components.

Do not overengineer the provider abstraction. Introduce only the contracts necessary for our approved MVP functionality.

### Production and Security Rules

- Do not expose private API keys in frontend code.
- Do not use unauthorized public demo services in production.
- Do not use public Nominatim for client-side autocomplete.
- Do not assume OpenStreetMap public tiles provide unrestricted production capacity.
- Do not fabricate route geometry, distance or ETA.
- Do not persist precise user location unnecessarily.
- Do not request device location without explicit user interaction.
- Do not expose private or ineligible restaurant destinations.
- Preserve existing database and private storage isolation.
- Do not break existing application features.
- Follow ENG-TEST-001 risk-based testing.
- Do not merge or deploy automatically.

When a required live provider is not configured, display an appropriate unavailable state without breaking the restaurant detail page.

Fake providers and synthetic geographic fixtures must be restricted to testing or clearly designated development environments. They must never establish real production publication eligibility.

### Required Provider Recommendation

Before finalizing live integration, provide:

1. Recommended provider combination.
2. Reasons for selecting it.
3. Current official pricing and free-tier limits.
4. Estimated operating costs for 1,000, 10,000 and 100,000 monthly active users, with clearly stated request-volume assumptions.
5. Account setup instructions.
6. API credential requirements.
7. Licensing and attribution obligations.
8. Privacy implications.
9. Quota and spending protection strategy.
10. Migration options if we change providers later.

Do not create accounts or activate billing on my behalf.

### Completion Policy

Continue all implementation stages that can be completed independently of external provider approval.

Keep DEP-01 and DEP-04 accurately marked as partially implemented or blocked where appropriate.

Do not claim live geographic verification, live map integration, real driving directions or production readiness until the required authoritative data and approved providers are actually configured and verified.

Proceed with the remaining A-02B, DIS-01, HAL-01 and MAP-01 work using these decisions.

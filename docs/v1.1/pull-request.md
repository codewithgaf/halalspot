# Evidence-based restaurant publication, discovery and zero-budget maps

Public restaurants now require current accepted halal evidence and current approved geographic proof for the exact establishment scope. Expiry, overdue reassessment, issuer suspension and material identity/location changes remove read-time eligibility while preserving IDs, slugs, photos, Saved Places and audit/evidence history. The existing draft → publish, unpublish → edit → revalidate → republish and archive → draft flows remain under separate permissions and Fortify MFA.

Adds private evidence/review and a data-driven initially closed issuer registry, distinct certification/declaration labels, 180-day reassessment/owner-declaration safeguards, staff attention and private reporting. Discovery uses validated server search/filters, 12-result stable pagination, an Iligan default and persisted explicit nationwide/locality selection. Public summaries/photos exclude private evidence/declarant/report content. File retrieval additionally rejects symbolic links and resolved paths outside the exact restaurant directory.

**MAP-01A** comprises one shared Leaflet picker in administrator Create/Edit, click/drag synchronization, existing-coordinate initialization, manual fallback and responsive loading/error behavior. Public profiles show persisted destination markers/name popups/address and a fixed official **Get directions in Google Maps** link with no origin or API key. Tile failure preserves draft edits, public details and the external handoff. Current ignored local configuration uses OSM Standard tiles for limited local development under its usage policy; committed production defaults remain closed, no account/billing/spending was added and CI uses only labeled synthetic tiles.

**MAP-01B** embedded driving routes, distance, ETA and origin geocoding are intentionally deferred. Relevant contracts, response validation and security tests remain; a separate false software gate closes the dormant endpoint even if legacy environment flags exist. Default public origin/route controls are removed from the customer flow.

Four additive migrations preserve existing records and do not backfill evidence/proof. They were already applied to the local development database after backup in the earlier schema repair, and were not rerun for this consolidation. No new migration was needed for maps. Populated metadata/history rollback guards remain; keep additive tables and trust guards during an authorized code rollback. Production migration/reconciliation/restore testing requires separate approval.

## Validation

- SQLite: **596 passed**, 20 expected skips, 3,895 assertions.
- Guarded PostgreSQL: **616 passed**, 3,967 assertions, including independent-session locks.
- Production-bundle Chromium: **371 passed**; deterministic map tiles and real MFA fixture flows.
- PHPStan level 7, TypeScript, Pint, formatting/lint, production build, Composer validation and diff checks pass.
- npm and Composer audits report zero known advisories. Targeted baseline security patches remain; mapping added no dependency.

See qa.md, final-source-review.md and current-status.md for exact boundaries and actual remote CI. No real issuer/certificate authentication, authoritative live containment, production restore drill or complete manual accessibility audit is claimed.

## UI evidence

All examples are guarded disposable fictional data, not real approved listings. The map grids are explicitly synthetic test tiles, not production imagery. See [screenshot manifest](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/README.md), [administrator picker](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/admin-create-location-picker.png), [edit initialization](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/admin-edit-existing-location.png), [public map/directions](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/public-map-and-directions.png) and [mobile public view](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/public-profile-mobile-dark.png).

## Operational launch gates

Authoritative licensed geographic source/adapter; actual issuer accreditation/scope and certificate review; verifier appointments/MFA; qualified declaration advisory review; operational retention/hold/erasure/redaction/backup procedures; approved production tile suitability/configuration; isolated production backup/restore drill; founder manual/accessibility QA; passing GitHub CI for the pushed head; explicit release authorization. These prerequisites remain closed and do not prevent review of the application core. No Phase 5 community feature is included.

## Reviewer focus

Review shared public predicates and private resolved-file boundaries, role/MFA separation, scope/date/issuer reassessment, approval/invalidation locks and audit writes, private report handling, controlled coordinate synchronization, official destination encoding and disabled live routing. The [founder operations/manual QA guide](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/founder-operations-and-qa.md) lists actual routes and next actions. Do not merge or deploy automatically.

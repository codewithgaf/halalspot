# Evidence-based restaurant publication, discovery and zero-budget maps

Public restaurants now require current accepted halal evidence and current approved geographic proof for the exact establishment scope. Expiry, overdue reassessment, issuer suspension and material identity/location changes remove read-time eligibility while preserving IDs, slugs, photos, Saved Places and audit/evidence history. The existing draft → publish, unpublish → edit → revalidate → republish and archive → draft flows remain under separate permissions and Fortify MFA.

Adds private evidence/review and a data-driven initially closed issuer registry, distinct certification/declaration labels, 180-day reassessment/owner-declaration safeguards, staff attention and private reporting. Discovery uses validated server search/filters, 12-result stable pagination, an Iligan default and persisted explicit nationwide/locality selection. Public summaries/photos exclude private evidence/declarant/report content. File retrieval additionally rejects symbolic links and resolved paths outside the exact restaurant directory.

**MAP-01A** comprises one shared Leaflet picker in administrator Create/Edit, click/drag synchronization, existing-coordinate initialization, manual fallback and responsive loading/error behavior. Public profiles show persisted destination markers/name popups/address and a fixed official **Get directions in Google Maps** link with no origin or API key. Tile failure preserves draft edits, public details and the external handoff; a subsequent successful normal tile batch clears the error without automatic retry loops. Current ignored local configuration uses OSM Standard tiles for limited local development under its usage policy; committed production defaults remain closed, no account/billing/spending was added and CI uses only labeled synthetic tiles.

**MAP-01B** embedded driving routes, distance, ETA and origin geocoding are intentionally deferred. Relevant contracts, response validation and security tests remain; a separate false software gate closes the dormant endpoint even if legacy environment flags exist. Default public origin/route controls are removed from the customer flow.

The four original additive migrations preserve existing records and do not backfill evidence/proof. They were previously applied locally after backup and remain unchanged. The PR #50 corrective checkpoint adds migration `2026_12_05_000004_add_verification_invalidation_metadata.php` for permanent geographic supersession and issuer/approval generation matching. This fifth migration has only run in disposable test databases; real development/production application requires separate approval and a backed-up coordinated schema/code release. Baseline metadata preserves existing approval eligibility without reconstructing prepatch incidents or granting new approval. Populated metadata/history rollback guards remain; keep additive tables and trust guards during an authorized code rollback. Production migration/reconciliation/restore testing requires separate approval.

## PR #50 corrective review

All three findings were reproduced before production code changes. Superseded geographic proof remains ineligible after A → B → A, with fresh locked verification required. Certificate approvals cannot revive after issuer suspension/reactivation or material accreditation scope changes without a new authorized submission/review; routine unchanged-scope renewal preserves current valid approvals. Issuer status/date checks remain immediate, and separately accepted declarations retain their existing policy gate. Leaflet recovers on a successful later tile batch while preserving selected coordinates and unsaved fields. History/files/Saved Places are retained. See final-source-review.md for root causes, file inventory and limitations.

## Validation

- SQLite: **608 passed**, 20 expected skips, **3,964 assertions** in the combined run.
- Guarded PostgreSQL: **628 passed**, **4,040 assertions**, including independent-session locks.
- Production-bundle Chromium: **372 passed**; deterministic map tiles and real MFA fixture flows. Administrator map focus: **4 passed**.
- The 12 focused trust regressions pass on both databases; final schema-readiness verification was rerun separately after the combined suite. See qa.md for exact assertion totals.
- PHPStan level 7, TypeScript, Pint, formatting/lint, production build, Composer validation and diff checks pass.
- npm and Composer audits report zero known advisories. Targeted baseline security patches remain; mapping added no dependency.

Reviewed head `9ae45b9` passed both GitHub Actions jobs in run `47510659254`. The corrective commits still require a founder push and new CI; keep this existing PR #50 in draft pending that result and review. See qa.md, final-source-review.md and current-status.md for exact boundaries. No real issuer/certificate authentication, authoritative live containment, production restore drill or complete manual accessibility audit is claimed.

## UI evidence

All examples are guarded disposable fictional data, not real approved listings. The map grids are explicitly synthetic test tiles, not production imagery. See [screenshot manifest](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/README.md), [administrator picker](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/admin-create-location-picker.png), [edit initialization](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/admin-edit-existing-location.png), [public map/directions](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/public-map-and-directions.png) and [mobile public view](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/screenshots/public-profile-mobile-dark.png).

## Operational launch gates

Authoritative licensed geographic source/adapter; actual issuer accreditation/scope and certificate review; verifier appointments/MFA; qualified declaration advisory review; operational retention/hold/erasure/redaction/backup procedures; approved production tile suitability/configuration; isolated production backup/restore drill; founder manual/accessibility QA; passing GitHub CI for the pushed head; explicit release authorization. These prerequisites remain closed and do not prevent review of the application core. No Phase 5 community feature is included.

## Reviewer focus

Review shared public predicates and private resolved-file boundaries, role/MFA separation, scope/date/issuer reassessment, approval/invalidation locks and audit writes, private report handling, controlled coordinate synchronization, official destination encoding and disabled live routing. The [founder operations/manual QA guide](https://github.com/codewithgaf/halalspot/blob/feat/v1.1-publication-discovery-trust-maps/docs/v1.1/founder-operations-and-qa.md) lists actual routes and next actions. Do not merge or deploy automatically.

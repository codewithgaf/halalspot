# Stage reports A–K

Current scope/status: [current-status.md](current-status.md). MAP-CR-001 supersedes the earlier embedded live-routing requirement and no-push handoff: MAP-01A uses local/configurable Leaflet tiles and external Google Maps directions; MAP-01B is deferred. Earlier checkpoint statements below are historical. No merge/deployment is authorized.

All checkpoints use branch feat/v1.1-publication-discovery-trust-maps. Tests/fixtures use isolated databases and private storage. No live migrations, push, remote PR, merge, deployment, provider account or purchase occurred. Final execution results and limitations are in qa.md; the final documentation commit identifies the completed local checkpoint.

## Stage 0 — audit and baseline

| Required report           | Outcome                                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Establish a reproducible baseline and reconcile nationwide trust-first requirements.                                                  |
| B Existing implementation | Laravel/Inertia/React, Fortify MFA, Spatie permissions, private photos, draft editor, PSGC directory and Saved Places were reusable.  |
| C Engineering decisions   | Preserve historical documents; record a versioned amendment and explicit external/policy gates.                                       |
| D Changes                 | docs/v1.1/audit.md, requirements-amendment-001.md, geography-and-maps.md, evidence-sop-draft.md, rollout.md and living tracker/QA.    |
| E Database impact         | Read inspection only; no migrations/backfills on development or production.                                                           |
| F Security impact         | Verified test identity/storage guards and existing role/MFA boundaries before implementation.                                         |
| G Testing                 | Baseline SQLite 511 passed/18 skips; PostgreSQL 529 passed; Chromium 362 passed; static/build passed. Exact assertions in qa.md.      |
| H Acceptance              | Implemented and verified. Original PRD/SRS/ARD unavailable; amendment proposed against supplied directive.                            |
| I Limitations             | Policy/provider decisions and real authoritative data were initially unresolved; later founder decisions are recorded separately.     |
| J Git checkpoint          | e9c0398; baseline ac00185 was clean. Later stages intentionally followed in the same branch.                                          |
| K Mentorship              | A baseline tells us which failures came from a change. Isolated test databases let tests reset fixtures without risking real records. |

## Stage 1 — HAL-01A evidence and issuer registry

| Required report           | Outcome                                                                                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A Objective               | Establish private evidence and explicit accountable decisions before any public halal claim.                                                                 |
| B Existing implementation | Reuse Laravel validation/storage, policies, administrator role, Fortify MFA and existing certification permission.                                           |
| C Engineering decisions   | Immutable submissions, appended decisions, separate issuer authority, data-driven closed registry, current scope/date/SOP/issuer checks.                     |
| D Changes                 | app/Services/Halal, evidence/issuer models/controllers/requests/policies, admin React workspaces, config/halal.php, candidate seeder and tests.              |
| E Database impact         | Add issuer/audit and restaurant evidence/decision tables; no evidence backfill; restrictive foreign keys and populated rollback guards.                      |
| F Security impact         | Private generated file paths, 5 MiB/type bounds, exact parent access, no-store downloads, separate permissions and real MFA; no default verifier grants.     |
| G Testing                 | Targeted PostgreSQL 42 passed/181 assertions, real-MFA browser workflow passed. Full checkpoint PostgreSQL 571 passed/3,556 assertions; Chromium 363 passed. |
| H Acceptance              | Implemented and verified for application core. Actual issuer accreditation/scope/certificate authentication and declaration advisory review remain partial.  |
| I Limitations             | Eight candidates remain pending. No real issuer or certificate was verified. Declarations remain disabled pending qualified review.                          |
| J Git checkpoint          | 06bd9e9. Policy evidence is in founder-decision-dep02-dep03.md.                                                                                              |
| K Mentorship              | Uploading a document proves only receipt. Verification is a separate authorized decision, and effective trust is recalculated from current evidence.         |

## Stage 2 — A-02B publication and geography

| Required report           | Outcome                                                                                                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Allow auditable lifecycle changes while preventing public exposure without current evidence and geographic proof.                                                                |
| B Existing implementation | Reuse PublishPlace, draft editing, restaurant identity/photos/taxonomies and the 1,642-entry locality reference.                                                                 |
| C Engineering decisions   | Shared PublicRestaurantEligibility query; locked parent/revision transitions; exact scope fingerprints; unavailable geography contract; no invented boundaries.                  |
| D Changes                 | Geographic service contract, PublicationReadiness/RestaurantLifecycle, public read/save guards, lifecycle workspace and draft locality/coordinate support.                       |
| E Database impact         | Add nullable locality/fingerprint and revision fields plus geographic/lifecycle records; preserve all old rows and associations. No synthetic backfill.                          |
| F Security impact         | Active administrator, publish permission and MFA; stale revision conflicts; branch edits permanently invalidate affected old evidence. Synthetic proof excluded outside testing. |
| G Testing                 | SQLite 559 passed/19 skips; PostgreSQL 578 passed; focused browser regression 14 passed plus extended evidence/publication workflow.                                             |
| H Acceptance              | Partial: lifecycle and shared public guards implemented and verified; live authoritative coordinate verification blocked.                                                        |
| I Limitations             | Recognized codes are not containment proof. Existing published records without new evidence/proof become ineligible when policy activates.                                       |
| J Git checkpoint          | 7d71c87. Final audit/rollback strengthening follows in stage 7.                                                                                                                  |
| K Mentorship              | Publication status records an editorial action. Eligibility is a current rule; keeping them separate lets expiry hide a record without destroying its history.                   |

## Stage 3 — DIS-01A discovery

| Required report           | Outcome                                                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Offer useful bounded search and real filters with Iligan as default and nationwide eligibility.                                                                  |
| B Existing implementation | Reuse homepage cards, existing taxonomy tables, public layout, locality autocomplete and Inertia navigation.                                                     |
| C Engineering decisions   | Parameterized literal search, validated supported filters, 12/page stable name/id order, session PSGC preference and stale-request cancellation.                 |
| D Changes                 | RestaurantSearchRequest/RestaurantDiscovery, public controller props, discovery hook/filter/location UI and browser/server tests.                                |
| E Database impact         | No additional tables; use existing classifications and new trust predicates.                                                                                     |
| F Security impact         | No unbounded public catalog; unknown/ineligible records excluded server-side. Precise coordinates are not stored as a discovery preference.                      |
| G Testing                 | Six new discovery/photo cases passed/141 assertions; full checkpoint PostgreSQL 584 passed/3,755 assertions; focused browser search/location/card checks passed. |
| H Acceptance              | Implemented and verified (application core); final integrated results in qa.md.                                                                                  |
| I Limitations             | Removed nonfunctional radius placeholder; recognized locality/nationwide filters are actually supported. Reverse-geocoding live integration remains unavailable. |
| J Git checkpoint          | 20991e1, shared with stage 4.                                                                                                                                    |
| K Mentorship              | Server filtering and pagination keep access rules authoritative and bound database/browser work as the catalog grows.                                            |

## Stage 4 — DIS-01B restaurant information and media

| Required report           | Outcome                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Present public restaurant details and trust labels without exposing private evidence or unrelated media.                                           |
| B Existing implementation | Reuse detail layout, parent-scoped private photo response, Saved Places context and guest prompts.                                                 |
| C Engineering decisions   | Limited public evidence summary, distinct certification/declaration labels and eligibility checks for every photo retrieval.                       |
| D Changes                 | PublicRestaurantPhotoController/shared RestaurantPhotoResponse, detail/gallery/classification/Saved Places UI, public response types and tests.    |
| E Database impact         | No extra tables or public storage link; preserve private photo paths and Saved Places associations.                                                |
| F Security impact         | Current eligibility and exact photo parent/path; traversal/symlink rejection; no declarant data, document paths or internal notes in public props. |
| G Testing                 | Discovery/photo checks and existing detail/Saved Places regressions passed; final integrated gates recorded in qa.md.                              |
| H Acceptance              | Implemented and verified (core); live maps/routes remain stage 6 external gate.                                                                    |
| I Limitations             | Previously downloaded media cannot be recalled. No human-complete WCAG audit is claimed.                                                           |
| J Git checkpoint          | 20991e1; empty-classification rendering corrected during final screenshot review.                                                                  |
| K Mentorship              | A private disk needs an authorization-aware response route. A public URL must recheck whether the requester may still see the destination.         |

## Stage 5 — HAL-01B evidence lifecycle and reporting

| Required report           | Outcome                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Enforce expiry/reassessment continuously and give staff private renewal/report attention.                                                                                       |
| B Existing implementation | Reuse evidence decisions, MFA/admin policies, existing reports.moderate and shared public eligibility.                                                                          |
| C Engineering decisions   | Read-time expiry, new submissions for renewal, separate independently accepted declaration fallback, no automatic revocation from allegations.                                  |
| D Changes                 | EvidenceReporting, attention/report controllers/requests, public report form, private report workspace, config/rate limits and policy docs.                                     |
| E Database impact         | Add minimal-data reports/decision tables and reminder index; no identity/contact/IP/attachment columns; no destructive retention purge.                                         |
| F Security impact         | CSRF, bounded input, honeypot, throttles/dedupe, no report session flash, private authorized review, locked revisions/history.                                                  |
| G Testing                 | Eight cases passed on SQLite and PostgreSQL, 86 assertions each; real guest intake/MFA admin resolution browser passed. Final regression includes combined map status elements. |
| H Acceptance              | Partial: expiry/review/reminders/reports implemented and verified; retention/hold/erasure/redaction/backup execution remains operational gate.                                  |
| I Limitations             | Reminders are staff workspace attention, not sent emails. Real-world supplier/operation changes require credible input and authorized assessment.                               |
| J Git checkpoint          | 4a53d99. Founder explicitly approved HS-REPORTS-001-v1 during the session.                                                                                                      |
| K Mentorship              | A report is a lead for investigation. Keeping report resolution separate from certification authority prevents allegations from becoming automatic public claims.               |

## Stage 6 — MAP-01 independent implementation

| Required report           | Outcome                                                                                                                                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Objective               | Complete independently testable map/directions behavior while keeping live services closed.                                                                                                   |
| B Existing implementation | Reuse public detail, approved destination eligibility, same-origin CSRF helper and existing React styling.                                                                                    |
| C Engineering decisions   | Leaflet only for rendering; one narrow directions contract; server-fixed destination, validated geometry/metrics, explicit origin consent, manual fallback and cancellation.                  |
| D Changes                 | Maps services/config, directions request/controller, React map/directions components/types, deterministic feature/browser tests and implementation/provider guide.                            |
| E Database impact         | No new tables or origin persistence. Request counters use configured cache.                                                                                                                   |
| F Security impact         | Closed default binding/flags/zero quota, allowlisted HTTPS tiles, no private frontend keys, no-store route responses, bounded inputs, global daily cap and destination recheck after routing. |
| G Testing                 | 16 server cases passed/66 assertions; four browser cases passed using intercepted local synthetic tiles/routes. Final integrated results in qa.md.                                            |
| H Acceptance              | Partial: independent implementation verified; live maps/geocoding/road routes and geography blocked pending approval/configuration/real smoke.                                                |
| I Limitations             | No real routing adapter. Production quota requires persistent atomic cache and upstream caps. Browser abort cannot guarantee upstream cancellation.                                           |
| J Git checkpoint          | Dependency preparation 0af1657; MAP implementation aaa4551; loading/outage refinement 623d999.                                                                                                |
| K Mentorship              | A contract defines the data the UI can trust. Deterministic fixtures test application behavior, but cannot prove that a real provider covers Philippine roads accurately.                     |

## Stage 7 — final verification and review preparation

| Required report           | Outcome                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A Objective               | Reconcile combined behavior, security, rollout risk and exact acceptance evidence into a reviewable local checkpoint.                                                          |
| B Existing implementation | Reuse guarded SQLite/PostgreSQL/Chromium suites, lint/types/PHPStan/build and existing independent-connection lock-test pattern.                                               |
| C Engineering decisions   | Run PHP suites serially for shared fake disk; preserve browser isolation; patch baseline toolchain advisories without unrelated upgrades.                                      |
| D Changes                 | Read-only aggregate eligibility command/test, independent-session evidence lock test, stronger rollback guard, final QA/tracker/roadmap/stage reports and prepared PR text.    |
| E Database impact         | Command reads only; development schema remains unmigrated. Rollback refuses populated locality/fingerprint/revision metadata.                                                  |
| F Security impact         | Review public predicates/media, role/MFA, scope/date/lock checks, private reports/origins and provider closure. No real operational data is committed.                         |
| G Testing                 | Full SQLite 591 passed/20 skips; PostgreSQL 611 passed. Production-bundle Chromium 368 passed; static/build passed. Limited screenshot review and exact assertions in qa.md.   |
| H Acceptance              | Independent verification report implemented; production Definition of Done remains partial due external/advisory/operational/manual/CI gates.                                  |
| I Limitations             | No authorized push means no new GitHub CI result; no live smoke, actual issuer verification, production backup/restore or full manual accessibility QA.                        |
| J Git checkpoint          | Security/rollout checks ed229c9 and runtime fixes 5661145; final documentation follows; exact HEAD is reported in final handoff. All local edits are committed before handoff. |
| K Mentorship              | Passing tests provide evidence for specific behaviors. Release readiness also needs real data, service contracts, operational ownership and explicit rollout approval.         |

## MAP-CR-001 final consolidation checkpoint

MAP-01A is implemented and verified: shared Create/Edit picker, stored-coordinate initialization/click/drag/manual entry, responsive/error handling and eligible public Leaflet/Google Maps directions. The previous origin/road-route/distance/ETA requirement is superseded and deferred as MAP-01B. No new migration/dependency or real proof/evidence seeding was required. Existing application/security milestones remain; private media additionally rejects symlink escapes. Source commits: 19f37b1, 0398a0e and f4a0686. Final local results: SQLite 596 passed/20 expected skips (3,895 assertions), PostgreSQL 616 passed (3,967), production-bundle Chromium 371 passed; static/build/audits pass. Actual fictional screenshots/manual QA/current operational dependencies are consolidated in current-status.md. Per subsequent founder steering, push/PR commands are a manual handoff; no feature-head GitHub CI result or production launch is claimed.

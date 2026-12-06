# MVP v1.1 implementation tracker

Current scope/status: [current-status.md](current-status.md). MAP-CR-001 supersedes the earlier embedded live-routing requirement and no-push handoff: MAP-01A uses local/configurable Leaflet tiles and external Google Maps directions; MAP-01B is deferred. Earlier checkpoint statements below are historical. No merge/deployment is authorized.

Updated 2026-12-05 (Asia/Manila). Base ac001858995d2f3016789366d0e60458563406b1. Branch feat/v1.1-publication-discovery-trust-maps. No AGENTS.md found. The original PRD/SRS/ARD were unavailable; historical documents are preserved and requirements-amendment-001.md records the supplied directive.

## Stage acceptance

| Stage                         | Status                                      | Remaining acceptance                                                                                                   |
| ----------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 0 Audit and baseline          | Implemented and verified                    | Remote CI needs authorized push                                                                                        |
| 1 HAL-01A evidence            | Implemented and verified (application core) | Actual issuer accreditation/scope and certificate checks; verifier appointments; qualified declaration advisory review |
| 2 A-02B publication/geography | Partial                                     | Lifecycle and all public guards verified; live authoritative coordinate-to-locality verification blocked               |
| 3 DIS-01A discovery           | Implemented and verified (application core) | Representative live launch data and operational release QA                                                             |
| 4 DIS-01B details/photos      | Implemented and verified (application core) | Live maps/routes remain separate gate                                                                                  |
| 5 HAL-01B lifecycle/reports   | Partial                                     | Expiry/revocation/review/reminder/report core verified; operational retention/hold/erasure/backup execution pending    |
| 6 MAP-01                      | Partial                                     | Provider-neutral UI/contracts and deterministic tests verified; live geography/tiles/geocoding/routing blocked         |
| 7 Release verification        | Partial                                     | Final integrated results in qa.md; remote CI, full manual/provider QA and backup/restore remain release gates          |

No stage's live acceptance is satisfied by a configuration flag or synthetic fixture. Combined production Definition of Done is not achieved.

## Founder decisions and dependencies

| Dependency | Approved direction                                                                          | Outstanding operational/external work                                                                                | Current behavior                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| DEP-01     | Nationwide PH, Iligan default; evaluate PSA/NAMRIA/Geoportal                                | Obtain authoritative licensed coordinate-to-locality data/provider, provenance and validation                        | Recognized locality selection; publication fails closed without approved current geographic proof |
| DEP-02     | Manual SOP, 180-day maximum/reassessment, data-driven registry, 8 candidate organizations   | Verify actual issuer accreditation/scope/source; appoint authorized reviewers; qualified declaration advisory review | All real issuers pending/inactive; declarations disabled; unknown/ineligible records private      |
| DEP-03     | Business evidence policy and separate report policy approved; applicable 12-month retention | Operational holds/erasure/redaction/backup procedure and responsible owner                                           | Private versioned intake; no destructive purge; release gate retained                             |
| DEP-04     | Keep live services closed; ₱0 spend; continue independent implementation                    | Provider/account/keys/terms/privacy/quota approval, real adapter and live coverage smoke                             | Unavailable provider binding, no default external tile URLs; useful address fallback              |
| DEP-09     | No automatic deployment/merge                                                               | Authorized push/remote CI, backup restoration, rollout owner/window and release approval                             | Additive local migrations applied after backup for reported schema errors; production untouched   |

Decision records: founder-decision-dep01-dep04.md and founder-decision-dep02-dep03.md. Provider recommendation, pricing assumptions and setup instructions: provider-recommendation.md. No services were bought, accounts created, real issuers activated or real certificates verified.

## Resume checklist

- [x] Inspect clean branch, architecture, policies/MFA, storage, locality reference, migrations, CI and isolated test guards.
- [x] Execute baseline; reconcile requirements and record founder decisions.
- [x] Private immutable evidence/history and separate issuer/verifier permissions.
- [x] Centralized read-time public eligibility across discovery, detail, photos, Saved Places and directions.
- [x] Locked publication lifecycle, material-edit invalidation and geographic verifier contract.
- [x] Validated server discovery, filters, session locality and 12-result pagination.
- [x] Public trust summaries/photos and preserved Saved Places behavior.
- [x] Evidence attention/reminder workspace and privacy-approved report workflow.
- [x] Closed provider-neutral map/directions UI and deterministic contracts/browser checks.
- [x] Independent PostgreSQL evidence approval locking and read-only aggregate rollout audit.
- [x] Complete final integrated verification/source review report and PR preparation.
- [ ] Obtain authoritative geographic source/provider decisions and real verification evidence.
- [ ] Complete operational/advisory/manual/live-provider release gates.
- [ ] Separately authorize push, verify GitHub CI and obtain release authorization.

Do not run live migrations, enable synthetic proof outside testing, fabricate evidence or restore older public visibility code without considering trust-policy exposure. See rollout.md for migration and rollback constraints.

Final local independent gates: SQLite 591 passed/20 expected skips; guarded PostgreSQL 611 passed; production-bundle Chromium 368 passed; build/static/types/formatting and dependency audits passed. See qa.md and stage-reports.md for exact assertions, boundaries and checkpoint history. Prepared review text is in pull-request.md. No push, merge, deployment or live database migration occurred.

## Subsequent local development repair

After the founder reported missing restaurant_halal_evidence and places.locality_code errors, the four pending v1.1 migrations were applied to the existing local PostgreSQL database following a private backup. All 22 pre-existing tables apart from migration bookkeeping matched their original-column checksums, and all 24 private files retained their hashes. Actual authenticated HTTP checks returned 200 for the homepage, restaurant directory and restaurant 18 evidence page. No reset, development seeding, fabricated trust record, production migration, provider activation or permission grant occurred. Public discovery correctly remains empty until acceptable evidence and geographic proof exist. See the follow-up in qa.md and the local upgrade procedure in rollout.md. This supersedes the earlier development-schema-not-migrated checkpoint only.

## HAL-CR-002 / UAT-F01 checkpoint — 2026-12-06

Versioned requirement authority: requirements-amendment-003-hal-cr-002.md. HAL-01A/B, A-02B, TRUST public eligibility and DEP-02 now support a distinct administratively accepted certificate-document pathway without mandatory accreditation activation. Qualified verification and declaration-advisory gates remain separate. Fifteen candidate references replace the earlier eight-name installer inventory; no real rows were installed. UAT-F01 explicit publication actions/shared authorized workspace navigation are retained. DEP-01 geography, maps, retention and production release prerequisites remain unchanged. Implementation and verification are uncommitted; use the new QA checkpoint and hal-cr-002-operations.md for current status instead of interpreting the historical table as the latest policy.

Source-review progression: the founder authorized local Git commits for UAT-F01/HAL-CR-002. The implementation checkpoint above remains historical; hal-cr-002-source-review.md records the subsequent review, permission-payload correction and commit boundaries. Push, real migrations/grants and all release/Phase 5 actions remain outside this task.

## GEO-CR-001 Option B — 2026-12-07

Founder approval supersedes the historical authoritative-only GEO-01..04 / DEP-01 / A-02B gate. Administrator source-backed location confirmation is implemented within draft Details using existing proof history, a separate ungranted permission, explicit reassessment date, shared revision/row locks and permanent scope invalidation. HAL-CR-002 and nationwide public eligibility remain preserved. The authoritative provider contract remains; PostGIS/boundary infrastructure is deferred beyond MVP. See requirements-amendment-004-geo-cr-001.md, geo-cr-001-operations.md and the new QA checkpoint. Changes remain uncommitted; real migration/grant/location review, founder manual acceptance, remote CI and production release remain separate. No merge/deployment/Phase 5 work.

## Final GEO-CR-001 local integration and founder QA — 2026-12-07

Implementation commit `0f88e1e` includes administrator confirmation and the source-review timestamp correction. Read-only local status now confirms 23 applied migrations, the separately authorized administrative setup, accepted Evidence #2, recorded nonsynthetic location confirmation and Seafood Tail published/currently eligible with lifecycle history. The founder reports the actual local onboarding/publication/discovery/detail workflow succeeded; directions/Saved Places/reporting controls were visible, with no manual interaction outcome inferred. Final targeted source-review checks passed 68 tests / 586 assertions on each database; earlier complete suites were not repeated. Separate UI/UX work is recorded, not implemented, in ui-ux-improvement-backlog.md. Certificate-address reconciliation and historical timestamp/deadline review remain open. Source review is in geo-cr-001-source-review.md; all production/CI/merge/deploy/Phase 5 gates remain separate.

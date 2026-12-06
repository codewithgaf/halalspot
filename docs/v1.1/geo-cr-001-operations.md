# GEO-CR-001 implementation and operating guide

2026-12-07, Asia/Manila. Authority: [requirements-amendment-004-geo-cr-001.md](requirements-amendment-004-geo-cr-001.md). This guide does not authorize real migration, grants, location decisions or publication. The implementation handoff below is preserved; the later integration checkpoint immediately below supersedes its uncommitted/draft/pending-schema statements. Push, merge, deployment and Phase 5 remain outside this checkpoint.

## Current local founder acceptance / integration checkpoint

2026-12-07 read-only inspection confirms 23 applied migrations with none pending, 15 issuer references, the previously authorized direct location/document/reference permissions for administrator ID 2, and Seafood Tail ID 20 published with a retained lifecycle audit. Evidence #2 remains administratively accepted, with matching scope and certificate-provided classification. Administrator location proof #1 is recorded, nonsynthetic, matching and noninvalidated. Current readiness is satisfied and the public predicate includes the restaurant. This corroborates the founder's reported successful local workflow; visible controls do not establish manually tested interaction outcomes.

Implementation commit: `0f88e1e`. Founder QA and UI/UX backlog are documented separately; no backlog implementation is authorized here. The pending-migration/grant instructions below are historical prerequisites for another environment, **not instructions to rerun the already applied local migration or regrant this account**. Production deployment remains unverified/unauthorized. See qa.md, geo-cr-001-source-review.md and ui-ux-improvement-backlog.md.

The geographic timestamp correction preserves existing data. Stored proof #1 expiry remains **2026-12-07 15:59:59 Asia/Manila**; Evidence #2's independent printed expiry/reassessment remains **2026-12-09**. Review/renew through the normal authorized workflow as needed; do not backfill or automatically extend. The certificate-address discrepancy remains unresolved without genuine supporting reconciliation evidence. No real restaurant, permission, proof, evidence or audit record was changed by integration.

## Starting state actually inspected

Branch `feat/v1.1-publication-discovery-trust-maps`, HEAD `ccc6220`, initially clean. Earlier commits `5038a81` and `3b0a2fd` are present. The local PostgreSQL database `halalspot` has 22 applied migrations and 15 issuer references. Seafood Tail ID 20 is draft; Evidence #2 has explicit `document_accepted`, policy `HAL-CR-002-v1`, reassessment 2026-12-09, and current effective classification `certificate_provided`. It has zero geographic proofs. The location-confirmation permission is absent. These are stored status observations, not confirmation of authenticity/location or publication readiness.

Before editing, a read-only checksum/row-count baseline was taken for 29 development tables, excluding transient cache/session tables. No real migration, seeder, permission grant, issuer/evidence decision or location proof is created by this task. Subsequent database comparison and actual QA results are recorded in qa.md.

## Why this architecture

The existing geographic proof table already binds source, locality, scope and expiry, with permanent invalidation metadata. Extending it preserves a single publication predicate and history rather than adding a parallel approval system. The authoritative `GeographicVerifier` contract and unavailable adapter stay available for a future milestone. Administrator confirmation has the reserved source `administrator-location`, policy `GEO-CR-001-v1`, and cannot masquerade as an authoritative provider even if someone adds its key to the provider allowlist.

One additive migration, `2026_12_07_000001_add_administrator_location_confirmation.php`, adds nullable `confirmed_by`, `confirmation_method`, `confirmation_decision` and `location_snapshot` to existing proof rows, plus the permission definition. It makes no historical update/backfill and no grants. Reviewer deletion is restricted while their confirmation history exists. Rollback refuses populated administrator metadata/history and retains the permission definition to preserve any assignments. All previously applied migration files are unchanged.

Confirmation requires the current persisted restaurant scope and shared lifecycle revision under the restaurant row lock. Material identity/location edits and successful confirmations advance that revision. Two competing confirmations, a stale publication form, or an old A → B → A form must reload. Each new confirmation supersedes earlier noninvalidated proof rows within the same transaction; prior snapshots, references and timestamps are retained. Matching scope alone never revives an invalidated row. Nonmaterial edits/photos do not invalidate scope. A confirmation itself does not call halal invalidation or change halal decisions.

The centralized predicate accepts only complete PH records with official locality-directory membership, bounded coordinates, current matching locality/scope, noninvalidated proof, nonfuture confirmation timestamp and unexpired validity. Administrator records additionally require current policy, nonsynthetic flag, reviewer, permitted method, confirmed decision, snapshot and meaningful source. Provider allowlists and production synthetic exclusion remain. Discovery, detail, photos, Saved Places and directions all reuse this predicate. No existing record is made eligible automatically.

## Validity policy

A reviewer must choose a justified reassessment date explicitly; the form starts empty. Existing proof expiry remains required. The selected civil date is inclusive through its final second in Asia/Manila; new confirmations store exclusive next midnight in UTC. PostgreSQL bindings include an explicit offset so its session timezone cannot reinterpret that instant. No arbitrary automatic 30/180/365-day lifetime is introduced. A new review renews validity while retaining/superseding history. Halal evidence dates/reassessment remain independent, so a later location deadline cannot extend expired certificate documentation. Automatic reminders and a fixed maximum location-review interval are not introduced.

## UI and permissions

Restaurant Details retains its official locality selector, address/coordinates, Leaflet map/manual fallback, classifications and photos. The confirmation section explicitly displays saved values. Unsaved edits disable confirmation; save and reopen first. Source, method, reassessment date and explicit correspondence attestation are required. Details/photo changes and workspace navigation are guarded while confirmation is in flight. Conflict/network uncertainty requires reload/history inspection before retrying. Private paginated history shows reviewer identity, source/method, confirmation date, expiry, permanent invalidation and recorded scope. No fourth workspace is added.

Publication shows restaurant information, location confirmation, current halal documentation and overall readiness, with authorized links to the relevant workspace. Missing confirmation or halal requirements keep Publish disabled and server writes reject incomplete prerequisites. Provider/synthetic proof is identified separately. No public religious/geographic guarantee is introduced.

`places.confirm-location` requires an active administrator, `places.update`, and normal privileged MFA. `places.publish` alone is insufficient. No role receives the new permission by default. Qualified halal/accreditation permissions are unchanged. The migration/seeder only define the new permission; do not run a seeder to appoint a real user.

## Earlier implementation handoff / prerequisites for another environment

1. Review the uncommitted diff, versioned policy, screenshots and QA. Suggested commit: `feat(geography): add administrator location confirmation`. This task does not commit or push.
2. Separately authorize a backed-up local schema/code update. Inspect `php artisan migrate:status` and `php artisan migrate --pretend`; only the new 2026-12-07 migration should be pending. Never use reset/refresh/fresh or destructive seeders. The changed code needs the matching schema before normal application use.
3. After that separate authorization, back up the confirmed local database/private media and apply only the additive migration. Run `php artisan restaurants:audit-public-eligibility` and check preservation before continuing. The audit safely reports the gap while the migration is absent.
4. Separately confirm the exact active administrator account and authorize only direct `places.confirm-location`. Do not assume earlier administrative-document grants authorize this new grant. Refresh the permission cache with the application's permission registrar/`php artisan permission:cache-reset`; do not rerun role/database seeders. Sign out/in with MFA if necessary.
5. Perform the actual source-backed location review manually. Production deployment and real publication remain separate decisions; PR #50 stays unmerged and Phase 5 closed.

For the separately approved schema step, the exact commands are:

```bash
php artisan migrate:status
php artisan migrate --pretend --path=database/migrations/2026_12_07_000001_add_administrator_location_confirmation.php
# Only after explicit approval and a verified private backup:
php artisan migrate --path=database/migrations/2026_12_07_000001_add_administrator_location_confirmation.php
php artisan restaurants:audit-public-eligibility
```

These are future founder instructions. No real migration was executed by this task; the new migration ran only in guarded disposable test databases.

## Seafood Tail: manual steps after the separate schema/grant approvals

1. Sign in as the explicitly appointed administrator and complete normal MFA.
2. Open Restaurant Details at `/admin/restaurants/20/edit`. Review the saved establishment name, complete physical branch address, official locality, latitude/longitude and marker. A pan/click/drag is not an approval.
3. Check actual reliable information tying the establishment to that address, locality and marker. A physical visit, reliable business listing, official local information or confirmed establishment information can be used. Do not invent a reference or use the fictional test references in screenshots.
4. If saved details are wrong, correct and save them first, then reopen. Material identity/location changes permanently invalidate affected geographic and halal history. Review whether replacement halal documentation is needed; do not try to revive Evidence #1 or overwrite Evidence #2's decision.
5. If the persisted details are correct, choose the confirmation method, enter the actual meaningful source/reference, choose a justified reassessment date, and attest their correspondence. Click **Confirm saved location**. A confirmation against unchanged scope preserves Evidence #2's current administrative acceptance.
6. Check **Location confirmed by administrator** and expand history to verify reviewer/reference/saved scope and deadline. This is not independent authoritative boundary verification. If uncertain, leave private.
7. Use the existing **Publication** workspace (`/admin/restaurants/20/publication`). Check information, location, current halal documentation, restrictions and overall readiness. Evidence #2's recorded reassessment is 2026-12-09; confirm its actual current status at that time, because location confirmation does not extend it.
8. Publish only by a separate deliberate founder action when every actual requirement passes. No publication-readiness claim or location confirmation for Seafood Tail is made by this implementation.

## Verification and limitations

Development uses focused feature checks and guarded SQLite/PostgreSQL databases; browser success uses fictional fixtures and actual Fortify MFA in disposable media/database. Maps use labeled synthetic test tiles, never live tile scraping. The browser fixture is returned to draft to preserve discovery regressions. Final gates: SQLite 664 passed/21 expected skips (4,617 assertions), guarded PostgreSQL 685 passed (4,697 assertions), production-bundle Chromium 380 passed. Types/PHPStan, Pint, formatter/lint, build and diff checks passed. Actual failures/corrections and screenshot coverage are recorded in qa.md and screenshots/README.md. These checks are not a human screen-reader/WCAG audit, source-authenticity assessment or real restaurant review. ENG-TEST-001's full text remains unavailable in the repository; apply the supplied risk-based constraints without claiming unavailable policy checks.

Independent authoritative geographic containment is deferred, rather than remaining an MVP onboarding gate. Production tile suitability, declaration advisory approval, retention/backup operations, remote CI and founder release/manual acceptance remain separate. External-service spending remains ₱0. No dependency, API, PostGIS or boundary import was added.

## Implementation/review file inventory

37 implementation/review paths committed in `0f88e1e`, including four PNG screenshots (the original 36 plus source review). Later documentation-only QA/backlog changes are separate. No historical migration or approved decision file is changed.

```text
app/Console/Commands/AuditRestaurantEligibility.php
app/Http/Controllers/Admin/RestaurantDraftController.php
app/Http/Controllers/Admin/RestaurantLifecycleController.php
app/Http/Requests/Admin/ConfirmRestaurantLocationRequest.php
app/Policies/PlacePolicy.php
app/Services/Geography/VerifyRestaurantGeography.php
app/Services/Places/PublicRestaurantEligibility.php
app/Services/Places/PublicationReadiness.php
config/geography.php
database/migrations/2026_12_07_000001_add_administrator_location_confirmation.php
database/seeders/RolePermissionSeeder.php
docs/v1.1/current-status.md
docs/v1.1/founder-operations-and-qa.md
docs/v1.1/geo-cr-001-operations.md
docs/v1.1/geo-cr-001-source-review.md
docs/v1.1/geographic-dependency-follow-up.md
docs/v1.1/geography-and-maps.md
docs/v1.1/implementation-tracker.md
docs/v1.1/permission-matrix.md
docs/v1.1/publication-architecture.md
docs/v1.1/qa.md
docs/v1.1/requirements-amendment-004-geo-cr-001.md
docs/v1.1/screenshots/README.md
docs/v1.1/screenshots/geo-cr-001-confirmation-mobile-dark.png
docs/v1.1/screenshots/geo-cr-001-details-desktop-light.png
docs/v1.1/screenshots/geo-cr-001-readiness-desktop-light.png
docs/v1.1/screenshots/geo-cr-001-readiness-mobile-dark.png
resources/js/components/admin/restaurants/restaurant-edit-form.tsx
resources/js/components/admin/restaurants/restaurant-location-confirmation.tsx
resources/js/pages/admin/restaurants/edit.tsx
resources/js/pages/admin/restaurants/publication.tsx
routes/web.php
tests/Feature/Admin/GeoCr001LocationConfirmationTest.php
tests/Feature/Admin/RestaurantHalalEvidenceTest.php
tests/Feature/RolePermissionSeederTest.php
tests/browser/admin-location-confirmation.spec.ts
tests/browser/support/location-confirmation.php
```

# QA, security and requirements traceability

## Starting baseline at ac00185

Executed 2026-12-05 before source changes. All exited 0:

| Command                                                                              | Actual result                                              |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| npm run check                                                                        | 183 files formatted; 167 linted, zero warnings/errors      |
| npm run types:check                                                                  | Passed                                                     |
| ./vendor/bin/pint --test                                                             | Passed                                                     |
| APP_ENV=testing DB_CONNECTION=sqlite DB_DATABASE=:memory: DB_URL='' php artisan test | 511 passed, 18 expected skips, 3,309 assertions            |
| composer run test:pgsql                                                              | Safety identity guard passed; 529 passed, 3,372 assertions |
| npm run test:e2e                                                                     | 362 Chromium tests passed, 2.4m                            |
| npm run build                                                                        | Passed                                                     |

Existing guards restrict SQLite unit/feature tests to :memory:, PostgreSQL to halalspot_testing_clean / halalspot_testing_user and browser fixtures to playwright/.cache/database.sqlite. E2E storage remains playwright/.cache/private-storage; only one browser suite runs at a time. No baseline failures observed. No manual QA executed by this session.

## Traceability (living)

| Requirements            | Verification target                                                                                            | Status                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| TRUST-02/03/04; HAL-01A | New evidence workflow tests: private uploads, decision permissions, SOP/issuer gates, effective classification | In progress                              |
| TRUST-05                | Latest decision, inclusive Manila expiry, current branch scope, separate valid declaration fallback            | In progress; public integration later    |
| TRUST-06                | RolePermissionSeederTest, real Fortify MFA tests, new evidence access tests                                    | Existing checks pass; new checks pending |
| GEO-01..04; A-02B       | Publication/lifecycle/geography tests with authoritative fixtures                                              | Not started; provider/source unresolved  |
| DIS-01A/B               | Shared public eligibility, filters/12-result pagination, photo and Saved Places tests                          | Not started                              |
| HAL-01B                 | Report validation/throttle/queue, ownership reassessment                                                       | Not started                              |
| MAP-01                  | Deterministic routing/browser response tests and separately authorized live smoke                              | Not started                              |
| ENG-TEST-001            | Final static, SQLite, PostgreSQL, build, Chromium, diff checks                                                 | Pending implementation checkpoint        |

Remote CI for new work cannot be verified before an authorized push. No push, merge or deployment is performed. Automated tests alone do not establish WCAG compliance; manual keyboard/responsive/theme/provider QA remains unverified.

## HAL-01A foundation checkpoint (in progress)

Targeted evidence/issuer SQLite: 41 passed, 1 expected PostgreSQL constraint skip (42 cases). Targeted PostgreSQL: 42 passed, 181 assertions. Real-MFA browser integration: 1 passed, exercising private upload/download, authorized certificate decision, mobile/desktop presentation and permanent invalidation after branch identity edits. No real issuer approval or certificate verification occurred; fixtures are explicitly fictional and isolated.

Full SQLite at this checkpoint: 552 passed, 19 expected PostgreSQL-specific skips, 3,492 assertions. PHPStan and TypeScript passed; production build passed. Final full PostgreSQL/Chromium and diff results will be recorded when they finish.

An initial overlapping SQLite/PostgreSQL run caused two media assertion failures because Storage::fake('local') uses the same framework testing directory. This was execution interference, not a baseline failure. PHP suites are now run serially; Playwright has its separate guarded disk/database. Do not run both PHP suites concurrently without process-specific fake storage isolation.

The real browser test found and fixed a SQLite date boundary bug (date casts persist midnight timestamps on SQLite; eligibility now compares civil dates). This is covered by same-day-start validity and read-time expiry tests. No claim of complete manual accessibility or provider QA is made.

Full PostgreSQL rerun (PHP suites serial): 571 passed, 3,556 assertions; safety identity guard passed, exit 0. The earlier shared-disk failures did not recur.

Full Chromium rerun: 363 passed (2.5m), exit 0. Existing authentication, Saved Places, restaurant/photo and responsive regression tests passed alongside the new real-MFA evidence workflow. Browser output included color-environment/font-optimization warnings and an existing input-null warning; no tests failed. Complete manual QA, real concurrent decision sessions and live provider smoke tests remain unverified.

## Stage 2 integration checkpoint

SQLite: 559 passed, 19 expected skips, 3,550 assertions. PostgreSQL: 578 passed, 3,614 assertions. PHPStan and TypeScript passed. Targeted browser regression: 14 passed. Extended real-MFA evidence/publication workflow: 1 passed, including missing-geography publication denial, explicit synthetic test proof, publish/unpublish and material edit invalidation. Synthetic proof is rejected outside testing even when its source key is configured.

Legacy public tests now explicitly construct synthetic accepted evidence/geography using Tests/Support/EligibleRestaurant, whose environment/database guard excludes real data. Assertions about authorization, visibility, saving and timestamps are retained. This fixture change reflects the founder-approved mandatory-evidence policy; no test hook automatically approves ordinary records. Browser fixtures use the separately guarded disposable database. Real authoritative geographic verification remains unavailable.

## Stages 3–4 discovery and public detail checkpoint

Added six critical discovery/photo tests (SQLite: 6 passed, 141 assertions). Full PostgreSQL: 584 passed, 3,755 assertions. Existing SQLite suite before adding those six cases: 559 passed, 19 expected skips. Focused browser discovery/location workflows: 13 passed after replacing placeholder radius expectations with actual validated locality selection and provider-unavailable fallback; final card/detail recheck: 6 passed. A combined 24-case run initially found two locator/focus issues; badge locators now distinguish card labels from filter options, and the geolocation trigger retains focus while permission callbacks run. Final integrated browser suite remains a release gate.

Server pagination is 12 with name/id ordering and validated parameter preservation; location preference is stored as a PSGC code in the session, never precise device coordinates. Search/filter changes cancel old requests and expose retry on failure. Existing radius UI was a local placeholder and did not filter results; it was replaced with supported locality/nationwide selection under DIS-01's prohibition on unsupported filters. Existing guest prompts, bookmark isolation, public navigation and private photo responses are retained. Public certification labels now reflect accepted evidence; E2E fixtures explicitly select nationwide discovery for tests needing all three fictional cities.

Public detail uses limited evidence summaries and eligible-photo URLs. Original private evidence paths, declarant information and review notes are not public props. Photos use no-store responses and recheck eligibility on each retrieval; previously downloaded bytes cannot be recalled from a user's device. No broad public storage link was introduced.

## Stage 5 lifecycle/reporting checkpoint

Eight report/reminder cases passed on SQLite (86 assertions) and on guarded PostgreSQL (86 assertions). They cover guest intake, minimal private data, duplicate suppression, validation/honeypot, rate limits, newly ineligible destinations, real MFA/permissions, stale review revisions, separate report/evidence decisions, 30/7-day declaration reminder windows and immediate overdue visibility loss. A real-browser guest-report/MFA-admin-resolution workflow passed (1 case); public certification stayed unchanged and report text remained private. TypeScript and PHPStan passed at the targeted checkpoint. Final full regression remains pending.

Founder approved the separate report privacy/retention proposal during implementation; HS-REPORTS-001-v1 is now the default approved gate. An explicit empty gate still closes intake and is tested. No real reporter or live evidence data was submitted; all verification fixtures are isolated/synthetic.

## Final independent verification (2026-12-05)

The later checkpoints supersede the early in-progress traceability statuses above. No live provider, real issuer/certificate authentication or production data was used.

| Gate                       | Executed result                                                  |
| -------------------------- | ---------------------------------------------------------------- |
| Full SQLite                | 591 passed, 20 expected skips, 3,868 assertions; exit 0          |
| Full guarded PostgreSQL    | 611 passed, 3,940 assertions; database/user guard passed, exit 0 |
| PHPStan level 7            | Passed, zero errors                                              |
| TypeScript                 | Passed                                                           |
| Pint                       | Passed                                                           |
| Frontend formatting/lint   | 225 files formatted, 188 linted, no warnings/errors              |
| New MAP browser contracts  | 4 passed against production bundle, exit 0                       |
| npm ci/advisories          | Clean install; zero known npm vulnerabilities                    |
| Production-bundle Chromium | 368 passed, exit 0 (CI=true, no Vite server)                     |
| Production build           | Passed, exit 0                                                   |

The PostgreSQL count includes a new independent-session evidence-approval lock test: a competing session cannot lock the restaurant, submission or issuer until the approval transaction commits. Existing stale-decision/lifecycle/report tests exercise conflict rejection. SQLite skips PostgreSQL-specific locks/constraints by design. All PHP suites ran serially because their fake disk is shared; browser fixtures use their separate guarded database/storage.

Read-only development audit: restaurants:audit-public-eligibility reported one published restaurant and missing v1.1 schema, so eligibility_evaluated=false with null eligible/ineligible counts. No development migration, backfill or data mutation occurred. The command reports aggregates only; real operational reconciliation must run against a reviewed deployment with the new schema.

A first MAP test run caught a mistaken expected fixture name; the marker correctly used the persisted restaurant name. The assertion now derives the expected name from the page heading and all three checks pass. Earlier targeted validation caught an unsupported Laravel rule; it was replaced with supported conditional prohibition and all 16 server route cases pass. No test failures were waived.

### Final requirements-to-test traceability

| Requirement            | Source of acceptance evidence                                                                              | Status                                                                                                     |
| ---------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| TRUST-01..04, HAL-01A  | Admin/RestaurantHalalEvidenceTest, HalalIssuerRegistryTest; real-MFA halal evidence browser integration    | Implemented and verified (application core); actual issuer/SOP advisory operations partial                 |
| TRUST-05 / HAL-01B     | RestaurantEvidenceReportingTest and evidence approval/expiry/fallback tests; report browser integration    | Implemented and verified (expiry/review/reminders/report core); retention execution partial                |
| TRUST-06 / MFA         | Existing role, account status, login and MFA feature/browser regressions; separate verifier/issuer grants  | Implemented and verified                                                                                   |
| TRUST-07 / concurrency | RestaurantEvidenceConcurrencyTest on PostgreSQL; stale expected-decision/revision tests                    | Implemented and verified for tested application transactions                                               |
| GEO-01..04 / A-02B     | Publication/lifecycle tests and synthetic-source production rejection; explicit locality/coordinate checks | Partial: authoritative live containment source blocked                                                     |
| DIS-01A                | RestaurantDiscoveryTrustTest; restaurant search, filter, results, location-selector browser regressions    | Implemented and verified (validated server filters, 12/page, stable ordering, persisted explicit locality) |
| DIS-01B                | Public restaurant/detail/photo tests, private storage traversal tests, Saved Places regression             | Implemented and verified (public core)                                                                     |
| HAL-01B privacy        | RestaurantEvidenceReportingTest, guest report/real-MFA private resolution browser flow                     | Implemented and verified (approved intake/review); operational hold/erasure/backup partial                 |
| MAP-01                 | RestaurantDirectionsTest (16 server cases), restaurant-directions.spec.ts (3 browser cases)                | Partial: independent contracts/UI verified; live maps/geocoding/routes blocked                             |
| ENG-TEST-001           | Full SQLite/PostgreSQL/Chromium, PHPStan, types, Pint, lint, build and source/diff review                  | Integrated results recorded here; remote CI awaits authorized push                                         |

### Security review boundary

Reviewed the centralized public query and every new public route, parent-scoped photo/evidence retrieval, private no-store responses, role/policy/MFA paths, append-only review records, approval/invalidation lock ordering, expiry and current-source checks, input bounds, origin/report data handling and provider closure. No public evidence paths, declarant details, report content, review notes or private provider keys are added to public props. Retention duration is approved, but destructive deletion/holds/redaction and backup execution need the operational procedure. No claim of database-superuser-proof immutability or full legal/WCAG compliance is made.

Migration rollback now also refuses dropping populated locality/fingerprint/lifecycle metadata. Existing production history/media/relationships are preserved; old rows receive no synthetic evidence/proof. Direct SQL identity/location maintenance must invalidate scope and arrange reassessment. Application row locks do not constrain an operator bypassing application workflows.

### Combined browser and visual-review findings

The first complete browser run after MAP integration passed 366 cases and found an ambiguous status locator in the report test: the page now correctly has both directions-unavailable and report-receipt status messages. The assertion is scoped to receipt text; no application behavior was weakened. The complete rerun passed all 367 cases (2.5m) before the PHP security updates. A final full run against patched PHP dependencies follows below.

Agent screenshot inspection covered the actual closed-provider detail page at 1280px light and 390px dark, using only the disposable fictional restaurant. It found a stray numeric zero from an empty classification condition; the condition is now explicitly boolean. Reinspection checks no horizontal overflow, accurate unavailable messaging and disabled directions while preserving address/trust/Saved Places/report content. This is limited agent visual review, not a complete manual keyboard/screen-reader/accessibility or live-map assessment. Local screenshots remain under /tmp/halalspot-v11-baseline, not committed as real launch-data evidence.

Composer audit separately identified 29 pre-existing advisories across six packages. Targeted compatible updates cover Laravel, Symfony and WebAuthn; composer install and package discovery passed, and composer audit now reports no known advisories/abandoned packages. composer validate passed. PHPStan and production build passed after the update. Complete suites are rerun against installed patched versions; the final results below supersede earlier counts. See dependency-review.md for versions, sources and upgrade scope.

The added rollback-preservation case initially tried mass-assigning an intentionally guarded locality field; the fixture now sets internal metadata explicitly. The test verifies rollback refusal without losing metadata when no geographic/history rows exist. This was a fixture correction; application mass-assignment protection remains intact.

The production-bundle map checks now include tile outage/loading state (four targeted cases, all passed, exit 0). The initial outage fixture returned valid PNG bytes with HTTP 503; Chromium could still decode them, so that fixture did not establish unavailable imagery. A network-failure fixture now deterministically exercises Leaflet's tile-error path, confirms aria-busy clears and preserves destination/trust content. No application failure was waived.

A local CI-mode attempt initially encountered the generated public/hot pointer left by the development-server run. That attempt was explicitly interrupted, the stale pointer from this session was removed, and production checks then used the built manifest with no Vite server. Some concurrent development-wrapper commands ended with SIGTERM even after browser success output; those exits are not counted as clean gates. TypeScript and PostgreSQL were rerun independently with exit 0, and the final production-bundle browser run is recorded below. Do not treat an interrupted command as a passing result.

## Final clean execution checkpoint

After all source changes and compatible dependency patches: full SQLite 591 passed, 20 expected skips, 3,868 assertions; full guarded PostgreSQL 611 passed, 3,940 assertions; full production-bundle Chromium 368 passed, exit 0. The browser command was CI=true npm run test:e2e, with no running Vite server or stale public/hot pointer. Production build, PHPStan, TypeScript, Pint, frontend formatting/lint, composer validate, npm audit, composer audit and git diff --check pass. Advisory audits report zero known vulnerabilities. No failure or interrupted wrapper exit is waived as a gate.

Source review and local PR preparation are complete for the independent implementation. Remote main was rechecked and remains ac001858995d2f3016789366d0e60458563406b1. No authorized push exists, so new remote CI is unverified. No development/production migration, real issuer/certificate verification, external provider activation or deployment occurred. Complete manual accessibility/live-provider QA, qualified declaration review, operational retention/backup execution and authoritative geographic data remain release gates. The combined production Definition of Done remains partial.

## Follow-up: local missing-schema errors

The founder reported PostgreSQL 42P01 (missing restaurant_halal_evidence) on the administrator directory/evidence pages and 42703 (missing places.locality_code) on the homepage. migrate:status confirmed all four v1.1 migrations were pending in APP_ENV=local, local PostgreSQL database halalspot. No source-level eligibility bypass was needed: the running code and local schema were out of sync.

A custom-format pg_dump backup was created outside the repository under the user's private HalalSpot backup directory (0700 directory, 0600 archive), and pg_restore --list parsed it successfully. This validates archive readability, not a full restore drill. Only the four reviewed additive migrations were applied; all ran successfully in batch 14. No fresh/reset/rollback/general seeding or synthetic evidence was used. Before/after hashes of every pre-existing column matched across 22 tables excluding migration bookkeeping; all 24 private disk files retained their SHA-256 hashes. The first comparison included the schema-qualified migrations table; its four expected bookkeeping rows were the only difference, and this was explicitly excluded on verification.

The schema audit now reports schema_ready=true: one stored published restaurant, zero currently eligible. Actual HTTP GET checks on a temporary local application server returned 200 and the correct page component for /, /admin/restaurants and /admin/restaurants/18/evidence, without login/MFA redirects. Private checks reused the supplied local authenticated session, without logging its cookie or bypassing the application's middleware. The temporary verification server was stopped afterward. No existing user permissions or MFA state changed. No new feature code or automated tests were added for this operational schema update; the migrations already passed the full isolated regression in the initial checkpoint.

The earlier no-development-migration checkpoint is historical; this local repair updates that state. Production migrations, provider activation and production release remain unauthorized. Existing listings remain private unless the approved evidence/geography rules are satisfied.

## Final MAP-CR-001 consolidation (2026-12-05)

This checkpoint supersedes the previous embedded-routing requirement. MAP-01A is the shared administrator location picker, eligible public Leaflet location map and official external Google Maps directions. MAP-01B live routing/distance/ETA is deliberately deferred. No evidence/geographic eligibility rule or declaration advisory gate was relaxed. The local four-migration batch 14 remains applied and was not rerun; no new migration or real-data seeding was performed.

| Final command                | Actual result                                                                                                           |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| npm run check                | 235 files formatted, 192 linted at the implementation checkpoint; zero warnings/errors (later documentation adds files) |
| npm run types:check          | Passed                                                                                                                  |
| ./vendor/bin/pint --test     | Passed                                                                                                                  |
| PHPStan level 7              | Passed, zero errors                                                                                                     |
| SQLite isolated memory suite | 596 passed, 20 expected skips; 3,895 assertions; exit 0                                                                 |
| Guarded PostgreSQL suite     | 616 passed; 3,967 assertions; actual database/user guard passed; exit 0                                                 |
| npm run build                | Passed, exit 0                                                                                                          |
| CI=true npm run test:e2e     | 371 passed against production bundle; exit 0                                                                            |
| Composer validation          | Passed                                                                                                                  |
| npm / Composer audit         | Zero known advisories; no dependency additions in this consolidation                                                    |
| git diff --check             | Passed                                                                                                                  |

The smallest relevant additions cover click/drag coordinate synchronization, stored-coordinate initialization, explicit zero/manual fallback, form persistence and material evidence invalidation, preserved existing photo access, responsive themes/keyboard labels, no automatic origin/geolocation, official URL/destination encoding, private destinations, default-closed deferred routing and symlink refusal for public photos/private evidence. Existing sensitive decision/concurrency/MFA/expiry/issuer/report/Saved Places tests remain. The public browser cases were adapted to the founder's revised external-navigation behavior; future routing server contracts and deterministic validation tests remain.

Development runs found a new fixture using position 0 despite PostgreSQL's existing 1-based photo constraint, and an old exact payload expectation missing the two new empty coordinate fields. The fixture now uses position 1; the assertion retains its previous field checks and explicitly checks empty latitude/longitude. No constraint, authorization or assertion was removed to waive a failure. Full final suites pass. Browser tests use only local labeled synthetic tiles; remote tile availability is not a CI dependency.

Actual UI screenshots are under screenshots/ with a manifest identifying fictional isolated data and synthetic imagery. Agent inspection covered desktop/light and mobile/dark maps, coordinate feedback, evidence history, publication readiness, public popup/Google handoff and existing photo presentation. Automated checks include keyboard manual-coordinate fallback and responsive overflow. Full human screen-reader/WCAG/provider accuracy acceptance remains unverified. One identified OSM HEAD probe returned 200/cache metadata without downloading imagery; this does not establish service reliability or production suitability.

The combined source review is final-source-review.md. current-status.md is authoritative. GitHub integration/CI must be reported from actual remote evidence; missing terminal credentials are not a passing push gate.

Historical pre-PR GitHub follow-up (superseded by the PR #50 checkpoint below): the founder selected “Leave the final push commands for me” after local HTTPS/SSH authentication diagnostics. No branch push, PR creation or feature-head CI was performed. current-status.md contains the exact safe commands and does not claim a remote CI pass. All local verification/results above remain valid.

## PR #50 independent-review corrective checkpoint — 2026-12-05

Reviewed source head: `9ae45b9e1a33ad31547471a3caf264793e61c7a7`. Each finding was reproduced before production edits. `TrustReactivationRegressionTest.php` initially produced **4 failures, 1 pass, 18 assertions**: old geographic proof returned after A → B → A; old certificate approvals returned after suspension/reactivation and deactivation/reactivation; changed issuer scope left old certificates verified. Routine unchanged-scope renewal already passed and remains preserved. The deterministic tile recovery browser case initially failed because the error remained visible after successful local fixture responses following a user zoom.

Focused final coverage: **12 trust tests pass on each database**, including permanent geographic supersession/fresh verification, cosmetic edits, rollback, stale caller reload, both issuer reactivation states, scope text round trip, explicit unchanged-wording material change, routine renewal, overdue checks, fresh certificate reassessment, gated declaration fallback, record/file/association preservation, additive upgrade and rollback refusal. All **4 administrator map browser tests pass**, including recovery, click/drag, initialization, manual fallback and responsive outage preservation. The successful recovery test retained its original assertion; no existing behavior assertion was weakened.

The first PostgreSQL focus exposed two invalid new fixtures (published status without published_at; overdue reassessment before verified_on). The fixtures were corrected to respect existing PostgreSQL integrity constraints; constraints and production logic were not weakened. One interim browser rerun reused the prepared MFA fixture and was rejected at login; the isolated browser database/storage was then freshly prepared through the existing guarded script, and all four tests passed.

Final combined regression gates, run once for the combined correction:

| Gate                                           | Actual result                                                           |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| `composer test:sqlite`                         | **608 passed**, **20 expected skips**, **3,964 assertions**             |
| `composer test:pgsql` (after SQLite)           | **628 passed**, **4,040 assertions**; actual database/user guard passed |
| `CI=true npm run test:e2e`                     | **372 passed**, production bundle, exit 0                               |
| `composer lint:check` / `composer types:check` | Pint passes; PHPStan level 7, zero errors                               |
| `npm run check` / `npm run types:check`        | Formatting/lint and TypeScript pass                                     |
| `npm run build`                                | Passes                                                                  |
| `composer validate --strict`                   | Passes                                                                  |
| `composer audit` / `npm audit`                 | Zero known advisories                                                   |
| `git diff --check`                             | Passes                                                                  |

The schema-readiness audit was extended during the combined run so an unmigrated database reports missing corrective columns without executing eligibility queries. After both full PHP suites finished, the final **12-test trust file** was rerun serially on SQLite and guarded PostgreSQL to cover this guard explicitly. Each final focused run passed **12 tests / 73 assertions**, separately from the full-run assertion totals. No browser or PHP suite shared its mutable database with another suite; SQLite/PostgreSQL were serial because their fake local storage is shared. Browser reset/storage stayed under playwright/.cache; all tiles were intercepted labeled local fixtures. No real database migration or real file mutation was performed.

The new additive migration only adds metadata; a populated baseline down/up regression confirms original restaurant/issuer/evidence/decision/proof fields are preserved and eligibility remains consistent. Recorded invalidation history refuses rollback. The four historical migrations were not edited. The real development database is intentionally behind this new migration; ordinary application use requires explicit approval for the coordinated migration. The read-only schema audit safely reports the gap. Prepatch trust incidents require operational review; no historical approval is invented.

[PR #50](https://github.com/codewithgaf/halalspot/pull/50) is open and draft. The connected GitHub app confirms Application CI Checks and Browser E2E Tests passed in [run 47510659254](https://github.com/codewithgaf/halalspot/actions/runs/47510659254) for the reviewed head. These later corrective commits have not been pushed or validated by GitHub CI. The founder owns the push; no merge/deploy/Phase 5 or paid service activation occurred. External spending remains ₱0. Keep the PR draft until corrective-head CI and founder source/migration review pass. Existing real geography, issuer/advisory and operational launch gates remain closed. See final-source-review.md for each finding’s root cause, fix, changed files and limitations.

## UAT-F01 restaurant management navigation — 2026-12-06

Focused follow-up on the PR #50 branch: added an explicit **Review publication** action to desktop directory rows and mobile cards. Restaurant Details, Halal Evidence and Publication now share navigation with a current-page indicator. The server supplies destinations using existing Place policies; draft details links require update authority and draft status. Publication readiness links point to the relevant authorized details/evidence workspace, with no changes to readiness evaluation or lifecycle actions. Editor navigation retains the existing busy guard during detail saves and photo operations.

Risk-based verification preserves the existing regression assertions and extends them for this behavior:

| Check                                                                                                                                                        | Actual result                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SQLite: RestaurantDirectoryTest, RestaurantPublicationLifecycleTest, RestaurantHalalEvidenceTest, UpdateRestaurantDraftTest, TrustReactivationRegressionTest | **130 passed, 1,256 assertions**                                                                                                                                    |
| Final seven-case navigation permission/status matrix, SQLite and guarded PostgreSQL (serial)                                                                 | **7 passed, 187 assertions on each database**; PostgreSQL identity guard passed                                                                                     |
| Production-bundle Chromium: directory, halal evidence integration, admin map, edit workflow, photo integration                                               | **165 passed**, exit 0                                                                                                                                              |
| Final focused Chromium after extending busy-state checks, readiness navigation and screenshot breakpoints                                                    | **31 passed**, exit 0; includes six directory theme/breakpoint cases, evidence-to-publication journey, 22 responsive editor cases and save/upload navigation guards |
| Formatting/lint, TypeScript, PHPStan, Pint, production build, diff checks                                                                                    | Passed; PHPStan zero errors                                                                                                                                         |

The final browser runs overlap; their totals are not additive. Screenshots were generated under ignored test-results directories and inspected for 320px dark mobile cards and 1280px light desktop tables. Existing isolated browser fixtures/storage were used; no real restaurant, issuer, evidence or geographic proof was changed. Full-suite and remote CI results above belong to earlier checkpoints, not this uncommitted change. No full SQLite/PostgreSQL or entire-browser-suite rerun was needed for this navigation-only change.

The initial new status-matrix fixture used a guarded mass-assignment field, so its published/archived cases incorrectly remained drafts; it was corrected with explicit fixture status and PostgreSQL-required publication fields. TypeScript also caught an overly narrow Inertia click-event type, which was corrected. No existing assertion, database constraint or authorization requirement was removed. The full text of ENG-TEST-001 was not found in the repository or connected search; the documented risk-based approach was applied, without claiming verification of unavailable policy details.

No commit, push, PR merge, deployment, paid service, issuer activation, geographic bypass or Phase 5 work was performed. Founder manual acceptance of the changed navigation remains separate from these local checks.

## HAL-CR-002 administrative certificate documentation checkpoint — 2026-12-06

Starting branch `feat/v1.1-publication-discovery-trust-maps`, HEAD `0286410`, with uncommitted UAT-F01 changes preserved. Read-only development inspection found 21 applied migrations, no issuer rows, Seafood Tail ID 20 in draft with one invalidated submission and no geographic proof. Final read-only inspection found the same state, no HAL-CR-002 migration and no new permission definitions. No real installer, grant, approval, activation or proof write occurred.

This change uses the existing guarded in-memory SQLite / actual PostgreSQL database-and-user guards, isolated fake private disks and the guarded Playwright database/media. PostgreSQL and SQLite suites ran serially because PHP fake storage is shared. Chromium used its separate disposable database/private storage and production assets, with live map services disabled. Full passing suites were not repeated after the final narrow validation fix; relevant focused tests were run on each database instead.

| Actual command                                                                                                                                                                                                        | Result                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `APP_ENV=testing vendor/bin/pest --configuration=phpunit.xml`                                                                                                                                                         | **651 passed, 21 expected PostgreSQL-only skips, 4,373 assertions**, exit 0 |
| `APP_ENV=testing vendor/bin/pest --configuration=phpunit.pgsql.xml`                                                                                                                                                   | **672 passed, 4,453 assertions**, identity guard passed, exit 0             |
| `CI=true npm run test:e2e -- --workers=4`                                                                                                                                                                             | **379 passed**, production bundle, exit 0                                   |
| `APP_ENV=testing vendor/bin/pest tests/Feature/Admin/HalCr002DocumentReviewTest.php tests/Feature/Admin/HalalIssuerRegistryTest.php tests/Feature/RolePermissionSeederTest.php` after the final malformed-input guard | **52 passed, 1 PostgreSQL-only skip, 284 assertions**, exit 0               |
| Same final focused files with `--configuration=phpunit.pgsql.xml`                                                                                                                                                     | **53 passed, 285 assertions**, identity guard passed, exit 0                |
| `npm run check`, `npm run types:check`, `composer lint:check`, `composer types:check`                                                                                                                                 | Formatting/lint, TypeScript, Pint and PHPStan pass; PHPStan zero errors     |
| `npm run build`                                                                                                                                                                                                       | Passed, exit 0; no dependency additions or provider activation              |
| `git diff --check`                                                                                                                                                                                                    | Passed                                                                      |

A strengthened populated-upgrade snapshot was also run separately on each database: **1 passed / 12 assertions on each**, covering original restaurant, qualified evidence/decisions, issuer/audits, geographic proof, photo, Saved Places and lifecycle table contents.

The full PHP counts precede the single added malformed-input regression and final `bail` validation guard. The final focused results cover that last source change plus all administrative-review, registry and permission regressions; counts are not additive. Two PostgreSQL competing-session cases test qualified approval and administrative acceptance locks on restaurant/evidence/issuer rows. Existing qualified, expiry, revocation, private-file, scope-round-trip, geography, photo/map, reporting and Saved Places assertions remain. The issuer candidate count expectation changes from 8 to 15 and permission definitions from 13 to 15 solely as required by this amendment; explicit no-default-grant assertions were added.

New checks cover actual database issuer selection/reference maintenance/idempotent aliases, documentation-only acceptance without activation, pending/private evidence, separate permissions/MFA, denial of qualified approval to document reviewers, eight confirmations, current immutable hash/policy/epoch, printed expiry and reassessment, terminal decisions, global same-issuer/reference suspension/revocation and duplicate/fallback prevention, stronger-class precedence, disabled declarations, permanent material-scope invalidation, missing-geography rejection, successful isolated publication, allowlisted public payloads/private document denial, public filters/photos/Saved Places, additive upgrade preservation and rollback refusal. UAT-F01 navigation and busy-state checks are preserved. The combined browser run retains the existing map/Google handoff, theme/responsive and photo regression coverage.

Failures and corrections were reported rather than waived: new fixture assertions initially read an unloaded database-default epoch, compared JSON key order and hit mass-assignment protection before the append-only hook; the fixtures/assertions were corrected without changing their intended guarantees. TypeScript caught an unsupported reload option/optional form-error type, and PHPStan caught a relation passed instead of its builder; these were corrected. The first browser focus used an exact-label locator that included nested option text; an accessible combobox role locator fixed it. The first full SQLite run had two stale 13-permission expectations. The first full Chromium run had three original discovery tests fail because the new fixture remained published (four listings instead of three); the fixture now returns to draft in finally through the audited lifecycle service, and all original discovery assertions remain unchanged. Final source review reproduced malformed-name array input as HTTP 500; validating the string shape before alias lookup now returns a normal field validation error, with passing focused tests on both databases.

The administrative screenshot was recaptured after resetting the scrollable dialog to its top: `CI=true npm run test:e2e -- tests/browser/halal-evidence-integration.spec.ts --grep HAL-CR-002 --workers=1` passed **1 test**, exit 0, with no application-code change. Screenshots and visual-inspection scope are in screenshots/README.md. ENG-TEST-001's full text remains unavailable locally/through connected search; the supplied/documented risk-based requirements were applied without claiming checks of unavailable policy text. Human founder acceptance, full assistive-technology/WCAG review, genuine document review and source naming/accreditation remain distinct from synthetic verification. Government accreditation and religious verification are outside administrative review responsibility. DEP-01 still lacks a real approved containment adapter/proof. No commit/push/merge/deployment/real migration or grant/paid service/Phase 5 work was performed. GitHub CI has not validated this uncommitted checkpoint.

## HAL-CR-002 source review and commit preparation — 2026-12-06

The founder authorized source review and local commits, with push retained by the founder. Every modified/untracked file, including all six PNG screenshots, was inspected before staging. A real permission-boundary issue was reproduced: a reference-only manager received qualified accreditation fields and assessment notes in issuer page props. The new test initially failed because `issuers.data.0.accreditation_reference` was present. The controller now allowlists reference fields and filters history to reference updates for that permission; qualified managers retain full assessment access. Frontend types reflect the conditional fields. The same test verifies both actual MFA-authenticated roles and preserved reference-edit history. No assessment data, status, epoch or grant was mutated by the correction.

Focused checks justified by that finding:

- `APP_ENV=testing vendor/bin/pest tests/Feature/Admin/HalCr002DocumentReviewTest.php tests/Feature/Admin/HalalIssuerRegistryTest.php`: **47 passed, 1 expected PostgreSQL-only skip, 300 assertions**, exit 0.
- Same files with `--configuration=phpunit.pgsql.xml`: **48 passed, 301 assertions**, actual database/user guard passed, exit 0.
- `npm run types:check` and `composer types:check`: passed; PHPStan zero errors.

These focused files also retain the populated migration snapshot/rollback, administrative/qualified separation, expiry, reassessment, issuer/certificate restrictions, scope invalidation, private document and geographic rejection cases. Earlier full-suite results remain historical checkpoint evidence; no full PHP or Chromium suite was rerun during this source review. The desktop discovery screenshot was dark despite its filename/caption, so only the filename/caption/future capture path were corrected; image pixels and application theme behavior were not changed.

The migration is reviewed as an additive schema/decision-value change: existing fields/decisions are retained, new review metadata is nullable, existing `approved` rows are not updated or converted, and rollback refuses populated administrative/reference history. Previously applied migration files remain unchanged. Geographic provider/contracts/proof conditions and private no-store/scoped download enforcement are preserved. See hal-cr-002-source-review.md for the review matrix and commit boundaries. No real migration, installation, grant, approval, activation, push, merge, deployment, paid service or Phase 5 work is authorized or performed here.

Local integration: `5038a81` commits the UAT-F01 navigation foundation; `3b0a2fd` commits HAL-CR-002 and the issuer payload-boundary correction. The final documentation commit follows them. Navigation-only portions of six shared files were staged separately; the first commit introduces no document-review schema/API dependency. All 82 reviewed paths (including this review's documentation) are accounted for across the three commits. Formatter/lint, Pint and staged diff checks passed. Full local suites were not repeated; GitHub CI remains pending the founder's push.

## GEO-CR-001 administrator location confirmation — 2026-12-07

Authority: requirements-amendment-004-geo-cr-001.md. Actual starting checkout was clean on `feat/v1.1-publication-discovery-trust-maps`, HEAD `ccc6220`; local tracking showed three commits ahead of origin (no fresh remote CI claim). Read-only PostgreSQL inspection found 22 applied migrations, 15 issuers, Seafood Tail ID 20 in draft, Evidence #2 explicitly `document_accepted` / `certificate_provided`, reassessment 2026-12-09, and no geographic proof/new permission. A starting checksum/row-count baseline for 29 application tables excluded transient cache/session tables.

The implementation extends existing proof/history and shared eligibility, with separate administrator source/policy/reviewer/method/decision/snapshot, explicit reviewer-chosen reassessment date, normal MFA and a separate ungranted permission. Confirmation is bound to the locked persisted draft and shared revision; material edits and confirmations advance revision. Unchanged-scope confirmation preserves accepted halal decisions. Independent containment remains deferred rather than being inferred from a marker or locality code.

Risk-based development verification:

- Initial new SQLite file: 9 of 11 passed; two new test mistakes were corrected (an existing acting-as login carried between users, and discovery uses `places`, not `places.data`). No authorization requirement or assertion was removed.
- Focused SQLite: `GeoCr001LocationConfirmationTest`, `TrustReactivationRegressionTest`, `HalCr002DocumentReviewTest`, `RestaurantPublicationLifecycleTest`, `UpdateRestaurantDraftTest`, `RolePermissionSeederTest`: **130 passed, 1,111 assertions** at that checkpoint. Additional assertions were then added to the same 11 new GEO cases for missing session MFA, fresh actor revocation, public photos/Saved Places/directions and expiry.
- First corresponding PostgreSQL focus: 129 passed, one fixture error. The existing coordinate-pair CHECK correctly rejected the fixture's attempted single-null coordinate. The test now uses a valid both-null persisted pair and checks malformed coordinate input through the existing validator, without dropping/relaxing constraints. Corrected GEO file: **11 passed, 156 assertions** at that checkpoint. Final expanded SQLite GEO file: **11 passed, 184 assertions** before the added fresh-actor assertion; totals overlap rather than add.
- Browser development exercised real Fortify login/MFA and the actual UI. Incorrect new exact-label locators were corrected to use accessible textbox/action names; explicit accessible names were added for the new confirmation inputs. A navigation assertion now waits for the actual publication URL before checking page text. The new complete journey passed **1 test**, including disabled Publish before confirmation, unsaved-edit blocking, in-flight detail/navigation guards, reviewer history, unchanged accepted document, fictional publication and return to draft.

Final PHP gates were run serially because both configurations share the fake-media directory:

| Command                                                             | Actual final result                                                                 |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `APP_ENV=testing vendor/bin/pest`                                   | **664 passed, 21 expected PostgreSQL-only skips, 4,617 assertions**, exit 0         |
| `APP_ENV=testing vendor/bin/pest --configuration=phpunit.pgsql.xml` | **685 passed, 4,697 assertions**, actual database/user safety guard passed, exit 0  |
| `composer types:check`                                              | PHPStan passed, zero errors                                                         |
| `npm run types:check`                                               | Passed                                                                              |
| `vendor/bin/pint --dirty`                                           | Passed after formatting                                                             |
| `npm run check:fix`                                                 | Formatting/lint passed                                                              |
| `npm run build`                                                     | Production bundle passed                                                            |
| `CI=true npm run test:e2e -- --workers=1`                           | **380 passed**, real production-bundle Chromium, exit 0; one final full browser run |

The first full runs were mistakenly launched concurrently and produced fake-media collisions: SQLite 662 passed / one file failure / one date-fixture error / 21 skips; PostgreSQL 682 passed / two file failures / one date-fixture error. They were not accepted as final results. The date-boundary regression created issuer validity from the wall clock before traveling back to 2026-12-05; as the actual date advanced, that made its fixture issuer not yet valid. Its clock now freezes before issuer setup. The original inclusive-expiry assertions and production expiry rules remain intact. Both corrected complete suites subsequently passed serially as recorded above; no passing full suite was rerun afterward.

Coverage retains authorized/unauthorized/MFA/default-denial checks, malformed fields/references, saved scope/replay, five nationwide locality examples, A → B → A permanent invalidation and fresh confirmation, unchanged-scope accepted documentation, independently required halal evidence, explicit deadline/Manila expiry/policy withdrawal, reserved administrator source, provider/synthetic protections, populated migration preservation and rollback refusal. Shared discovery/detail/photos/Saved Places/directions close together at expiry. Existing HAL-CR-002 issuer restrictions/qualified separation/classification/private document and all previous public regressions remain in the full suites.

The real development comparison after implementation found **all 29 baseline tables unchanged**, still 22 migrations, no `places.confirm-location` definition/grant, zero Seafood Tail proofs, Evidence #2 accepted and Seafood Tail draft. The read-only schema audit correctly reports the four pending geographic metadata columns and declines eligibility evaluation. The new migration was applied only to guarded disposable tests; all previously applied migration files remain unchanged. No real seeder, migration, grant, location/evidence decision, publication, issuer activation, paid service, push, merge, deployment or Phase 5 action occurred. Changes remain uncommitted.

The complete ENG-TEST-001 text remains unavailable locally (earlier connected search also did not find it); the supplied risk-based constraints were followed without claiming unavailable checks. Human source/location review, complete assistive-technology/WCAG acceptance, real schema/grant authorization and operational release/remote CI remain separate. Screenshot coverage is documented in screenshots/README.md; fictional fixtures never establish real publication readiness.

Final Chromium covered the new GEO-CR-001 journey plus every existing browser regression, including actual qualified/administrative evidence journeys, directory/navigation, map/manual fallback/directions, public discovery/locality filters, Saved Places, private photos and responsive/light/dark interactions. The four final screenshots were copied unchanged from this passing run and visually inspected. No repeated full browser run was needed after it passed. `git diff --check` and final Pint checks passed; the index remains unstaged and HEAD remains `ccc6220`.

## GEO-CR-001 source-review timestamp correction — 2026-12-07

Source review found that the actual PostgreSQL session timezone is Asia/Manila, while Laravel drops offsets from bound DateTime objects. The new absolute-deadline assertion reproduced the mismatch in the guarded database: intended Manila `23:59:59`, actual `15:59:59` (one failed test). Geography writes and reads now use explicit UTC offsets for PostgreSQL and UTC text for SQLite. The first correction used fractions; PostgreSQL's existing whole-second columns rounded them up, causing five focused failures. Formatting now matches the existing second precision; new administrator expiry is exclusive next Manila midnight, with an explicit final-second assertion; no existing database timestamp is rewritten.

The four focused files `GeoCr001LocationConfirmationTest`, `TrustReactivationRegressionTest`, `HalCr002DocumentReviewTest` and `RestaurantPublicationLifecycleTest` passed **68 tests / 586 assertions** on SQLite and **68 tests / 586 assertions** on guarded PostgreSQL (database/user guard passed), serially, exit 0. PHPStan and Pint passed. This was justified by a material source finding. No full PHP/Chromium suite was repeated; the earlier complete results above precede this correction. No rendered UI or dependency was changed, and the existing screenshots remain unchanged. See geo-cr-001-source-review.md for findings, restrictions and preservation checks.

## Final founder local publication acceptance and integration — 2026-12-07

Evidence basis: the founder's explicit report of successful manual testing and screenshot observations in the integration instruction, corroborated by read-only database inspection. The existing four GEO screenshots in screenshots/README.md remain fictional automated captures; no real founder screenshot was copied, relabeled or represented as an agent-generated capture.

| Founder-reported local observation                                  | Corroboration and boundary                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrative certificate documentation acceptance                 | Evidence #2 remains `document_accepted` under HAL-CR-002; current effective status is `certificate_provided`. This is not qualified certification/authenticity/accreditation verification.                                                                                        |
| Administrator location confirmation                                 | Proof #1 records `administrator-location`, `GEO-CR-001-v1`, reviewer ID 2, physical-visit method, supporting reference/saved snapshot and current matching scope; nonsynthetic and not invalidated. The source's underlying reliability was not independently authenticated here. |
| Readiness requirements satisfied                                    | Read-only `PublicationReadiness` returns no errors at the inspection time. Eligibility remains time-sensitive.                                                                                                                                                                    |
| Draft → published transition and publication history                | Seafood Tail ID 20 is `published`, lifecycle revision 2, with a retained draft → published audit entry. No transition was invoked by the agent in this checkpoint.                                                                                                                |
| Visible in local public discovery and detail renders                | Founder-reported browser observations; centralized read-only predicate also includes ID 20 and the aggregate audit reports one published/eligible restaurant.                                                                                                                     |
| Certificate-provided classification and disclosure displayed        | Founder-reported public rendering, consistent with current effective status. This does not resolve the address discrepancy or establish genuine certificate authenticity.                                                                                                         |
| Photos and Leaflet map render                                       | Founder-reported rendering; one associated photo record remains. No new agent map/gallery interaction or live tile test was performed here.                                                                                                                                       |
| Google Maps directions, Saved Places and reporting controls visible | **Visibility only.** Do not record direction handoff, saving/removing, reporting submission or their end-to-end outcomes as manually tested based on this observation.                                                                                                            |

Actual local setup: **23 migrations applied, no pending migrations**, GEO-CR-001 migration in batch 17; **15 issuer references**. The read-only audit reports `schema_ready: true`, published 1, eligible 1 and published-ineligible 0. Administrator ID 2 remains active, with enrolled MFA, existing user/administrator roles and direct `halal-evidence.review`, `halal-issuers.manage-reference`, `places.confirm-location`. Qualified certification and accreditation-management authority remain absent. Earlier migration/grant/draft-only handoff text is historical and superseded for this local setup; it does not establish production deployment status.

Source/security review is in geo-cr-001-source-review.md. Implementation commit **`0f88e1e`**, `feat(geography): add administrator location confirmation`, includes the reproduced geographic timezone correction. Its final focused checks passed **68 tests / 586 assertions on each database**, serially. No full suite was rerun in this integration checkpoint; the earlier complete 664 SQLite / 685 PostgreSQL / 380 Chromium results precede this correction. PHPStan, Pint, formatter/lint and diff checks passed. The final documentation commit records these founder observations and the separate backlog; its hash is returned in the completion report.

The certificate-address discrepancy is **unresolved** absent genuine supporting reconciliation evidence. The existing location proof's stored expiry is **2026-12-07 15:59:59 Asia/Manila**; the source correction does not shift, extend or reconfirm that real record. Evidence #2's printed expiry/reassessment is **2026-12-09**. These deadlines must be reviewed at actual use time. No real restaurant description/address, proof, evidence, decision, permissions or publication history was modified by this checkpoint. A fresh baseline for all 29 nontransient application tables was checked during integration and retained unchanged; cache/session data are excluded from that record-preservation comparison.

All ten requested UI/UX findings and the data-quality concerns are recorded separately in ui-ux-improvement-backlog.md. No backlog feature was implemented. Successful local application workflow acceptance does not complete a human accessibility audit, validate the underlying certificate/location source, authorize production or resolve those concerns. Remote branch/PR metadata still report `0286410a93906e779a44dfcf4efd4dd5a7a128ce`; PR #50 is open/draft/unmerged. The local commits have not been pushed; remote CI for them remains pending. No merge, deployment, additional approval, fabricated confirmation or Phase 5 work occurred.

## Browser CI shared-SQLite fixture contention — 2026-12-07

[GitHub run 47679960669](https://github.com/codewithgaf/halalspot/actions/runs/47679960669), head `06e75f1`, passed Application CI Checks but failed Browser E2E Tests: **379 passed / 1 failed**. The failed qualified-evidence journey stopped before browser interaction because `fixture('setup')` returned formatted Laravel exception output instead of JSON. CI logs show **380 tests using 2 workers**; the earlier final local browser gate explicitly used one worker. The original CI JSON parser hid the underlying SQL message, so its precise failed query is not recoverable from that log alone.

The same failure shape was reproduced against only the guarded disposable SQLite database: eight concurrent evidence fixture setup processes produced five valid JSON responses and **three `database is locked` failures** while inserting synthetic issuers. Those failures returned process status 0 with Laravel console output on stdout, causing the misleading JSON parsing error. No production issuer, evidence, permission or database configuration was involved.

`playwright.config.ts` now defaults to **one worker**, matching the single mutable SQLite database/private-media fixture design. Worker parallelism requires separate per-worker databases/media before it can safely be enabled; do not override the worker count for the current shared fixture setup. All 380 existing tests and their assertions remain present. The evidence CLI helper now handles uncaught fixture exceptions by reporting their type/message to stderr and exiting 1; stdout remains reserved for its expected payload. Errors are surfaced rather than stripped, skipped or retried. Application authorization, MFA, evidence/issuer rules and publication guards are unchanged.

Actual targeted verification:

- Eight serial evidence fixture setups: **8 valid JSON responses**.
- Deliberate unknown-action fixture failure: **exit 1**, stdout empty, actionable stderr message.
- `CI=true npm run test:e2e -- tests/browser/halal-evidence-integration.spec.ts`: **2 passed using 1 worker**, exit 0, without a `--workers` override. Includes actual qualified and HAL-CR-002 administrative MFA/browser journeys; the guarded browser database/media were freshly prepared.
- `npm run types:check`, formatter/lint, Pint for the changed PHP helper and `git diff --check`: passed.

No full PHP/Chromium suite was rerun, no existing assertion was removed, and no application build or live-provider check is claimed for this test-only correction. Changes are local and uncommitted pending founder review; no push/PR mutation/merge/deployment, real migration/data change, paid service or Phase 5 action occurred. A new remote CI result is still required after the founder commits/pushes this correction.

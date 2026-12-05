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

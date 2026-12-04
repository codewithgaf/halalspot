# UI.2F.3 — Edit Restaurant acceptance

Follow-up: [UI.2F.3-P01 photo refinement](restaurant-edit-photo-refinement.md)
records the shared photo cards, centered deletion modal, EDT-R02/EDT-R04 fixes
and newer verification. Results below describe the original UI.2F.3 checkpoint.

Implemented locally on `feat/ui2f3-restaurant-edit`, starting from clean `main` at
`ced65cf938d12ca2a2b2afa2a14047ac8239eb22` (PR #47). Origin was fetched and
`main` and `origin/main` matched before branching. No applicable AGENTS.md was
found. Authentication, policies, classification transactions, routes, schema and
application shell are unchanged. No dependencies were added.

## Final local acceptance update — 2026-12-04

The founder completed R05 manual acceptance at commit
`3762e5d1cafd363f7c61840d9364be5cdcf893bb`, reporting 44/44
passing checks with no additional comments.

The final test-only refinement strengthens EDP-12 background pointer
protection and EDP-26 failed-cover preservation in the existing
Playwright workflows.

Both targeted tests passed, followed by the complete Chromium
regression suite: 325 passed, zero failures and zero skips.

These results supersede earlier pending founder visual and local
persisted-media acceptance statements within the completed R05 scope.

Historical implementation results below remain unchanged. See
[photo refinement acceptance](restaurant-edit-photo-refinement.md)
for final evidence and remaining limitations.

## Architecture and behavior

`RestaurantDetailsSection` shares typed presentation, labels, counters, field
limits, styling and errors between Create and Edit. Each page retains its own
form state and submission workflow. Create keeps its existing IDs and behavior.

Edit uses the centered Create workspace and separate details, classification,
location and saved-photo cards. The saved gallery spans both desktop columns to
retain its existing five-column controls without clipping; this is a width
correction, not a gallery redesign. Below `xl` the cards follow DOM order.
City and province are read only, including independent cities with null province;
only street address is editable. Locality and maps remain deferred to UI.2F.5.

The classification section still contains Radix checkbox inputs inside the
`relative` cuisine scrollport. It accepts optional persisted records for Edit;
Create's unavailable-selection behavior is unchanged.

### Inactive selections and refreshed props

The initial category ID and cuisine ID set are frozen for the mounted restaurant.
Eligibility uses the intersection of that baseline and current server-provided
persisted assignment records. A matching inactive record displays its saved name
and an Inactive indicator. It may be retained or removed and counts toward five.
It never appears in active cuisine search. The inactive category option exists
only while selected; clearing or replacing it removes it from available choices.
Removed inactive cuisines cannot be reselected.

Missing references, newly unavailable selections and IDs outside the original
baseline do not gain historical eligibility from refreshed props. They remain
visible and removable, with recovery guidance and server errors. Tests include
newly selected IDs appearing in refreshed persisted metadata after another write.
Server validation remains authoritative.

Photo or validation responses update available options and the persisted gallery,
but do not reset unsaved details, selected classifications or the original
comparison baseline. The entire workspace is keyed by restaurant ID so a different
restaurant starts with its own fields, baseline and request state.

### PATCH contract and concurrency

Details use the existing non-file JSON PATCH endpoint. The request includes name,
description and address. Unchanged category is omitted; replacement sends an ID;
clearing sends null. Cuisine arrays are compared as sets, so order alone does not
cause an update. An unchanged set and `cuisine_ids_present` are omitted. Changed
cuisines send the complete intended array, including an actual JSON `[]` when
clearing. No presence marker is needed for this transport.

City, province, coordinates, slug, ID, publication fields, photos and certification
claims are not sent. Existing backend protections remain intact. The existing
API's optional locality/coordinate support is not removed; this editor omits those
fields.

An unrelated stale editor omitting classifications preserves another
administrator's changes. Explicit classification updates replace the supplied
field/set; the last successful explicit update wins. Refreshes do not silently
rebase the original form baseline. There is no version check, merge conflict UI or
optimistic locking. Changing a selection back to its original set produces an
omission even if another administrator changed the persisted set meanwhile.

### Independent photos and recovery

The existing saved gallery, private URLs, upload endpoint, permanent-removal
dialog, cover selection and cover fallback remain. The editor states:
“Photo uploads, removals and cover changes are saved separately from restaurant
details.” Cancel does not reverse these independently saved changes.

A local synchronous operation ref coordinates details, cover, upload and removal
requests before React processing state updates. Conflicting mutations are blocked,
and controls restore after success, validation, network failure or unexpected
HTTP responses. Normal Cancel and page Back controls block conflicting navigation
while a request is active. Global browser navigation warnings remain out of scope.

Detail errors retain values, aggregate indexed cuisine messages, associate them
with search and focus the first invalid field after rendering and reenabling
controls. Field changes clear only relevant errors. Removal restores focus to a
remaining gallery control (or upload input). Safe generic feedback avoids
rendering response diagnostics. Lifecycle/access rejection is explicitly reported
and directs the administrator back to the directory.

## Safety and integration

Default PHP tests use isolated SQLite. PostgreSQL uses the existing guarded
`testing` environment, pgsql connection at `127.0.0.1`, and
`halalspot_testing_clean`. The bootstrap verifies configured database/user and
actual connected identity before tests. Default and PostgreSQL suites ran
sequentially because their fake storage roots are shared.

Playwright uses the existing guarded `playwright/.cache/database.sqlite` database.
The CLI fixture helper verifies testing environment, SQLite and the exact real
path before any access. Its dedicated Edit draft never uses shared restaurant
records or the founder's account. The browser completes real password login and
Fortify MFA without mocked routes, shared authenticated state, bypasses or new
HTTP endpoints. It retains historical inactive assignments, replaces them,
clears category/cuisines and edits the resulting unclassified draft. Each PATCH,
redirect/toast and database snapshot is checked. ID, slug, coordinates, locality,
restaurant type and private draft lifecycle remain intact; guest public access
returns 404. Dedicated taxonomy changes are restored in `finally`.

**Persisted-photo browser integration limitation:** the existing local disk is
rooted at shared `storage/app/private`; database isolation alone does not isolate
media. This milestone does not upload or delete real files through the browser.
Photo browser tests use intercepted Inertia responses and synthetic images.
Existing backend photo tests use `Storage::fake('local')` for real controller,
storage, private-access, authorization and cover-fallback verification. Founder
local browser acceptance of saved photo operations remains required. No storage
or authentication infrastructure was changed to bypass this limitation.

## Verification and evidence

Evidence directory: `/tmp/halalspot-ui2f3-evidence/`.
Full review patch: `/tmp/halalspot-ui2f3-review.patch`.
Engineering report: `/tmp/halalspot-ui2f3-engineering-report.md`.
The report records final HEAD, local commits, Git status, artifact sizes and patch
correspondence after this documentation is committed.

Fresh baseline, before implementation:

| Command                     | Result                                               |
| --------------------------- | ---------------------------------------------------- |
| `composer ci:check`         | Exit 0; 510 passed, 18 skipped; 3,298 PHP assertions |
| `composer test:pgsql`       | Exit 0; 528 passed; 3,361 assertions                 |
| `npm run test:e2e`          | Exit 0; 248 passed                                   |
| Baseline screenshot capture | Exit 0; 4 captures, 390/1280px, both themes          |

RED/GREEN evidence:

- `red-browser.log`: three new workflow tests failed on the unchanged Edit page
  because classification controls were absent; their later assertions were not
  reached. The same workflows passed after implementation (`targeted-edit-first.log`).
- Screenshot review found clipped controls in an interim half-width saved gallery.
  After correcting the visible-control assertion, `red-gallery-visible-controls.log`
  reproduced it at 1280px dark. The full-width card passed the strengthened check
  across all 22 combinations (`targeted-edit-green.log`, `targeted-edit-final.log`).
- The first clipping assertion incorrectly included hidden dialog buttons, and a
  photo test counted unrelated shell images. Assertions were scoped to rendered
  gallery controls/images and rerun. A backend snapshot initially missed a
  database-populated model default; the baseline now uses `fresh()` before comparing
  unchanged fields. These were harness corrections, not application fixes.
- `targeted-browser.log`: 96 passed, including all Create tests and the first Edit
  matrix. `targeted-edit-final.log`: 32 passed, including real integration and the
  final gallery/state/failure coverage.
- `targeted-backend.log`: 110 passed, 929 assertions, covering classification,
  update/photo/security behavior and privileged fixture safety.

Final regression gates completed successfully (all exit codes 0):

| Gate                                                       | Actual result                                                                                                                  | Evidence            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------- |
| `composer ci:check`                                        | Formatting, lint, TypeScript, Pint and PHPStan pass; 511 PHP tests passed, 18 expected PostgreSQL-only skips; 3,309 assertions | `final-ci.log`      |
| `composer test:pgsql`                                      | 529 passed, 3,372 assertions; database safety check passed                                                                     | `final-pgsql.log`   |
| `npm run test:e2e`                                         | 278 Chromium tests passed; no skipped browser tests                                                                            | `final-browser.log` |
| `npm run build`                                            | Production build passed                                                                                                        | `final-build.log`   |
| `git diff --check` / `git diff --check origin/main...HEAD` | Passed; final committed range verified in handoff report                                                                       | `final-git.txt`     |

The 18 default-suite skips retain the preexisting PostgreSQL requirements for
constraints, schema/migration and independent-session concurrency behavior. The
PostgreSQL suite runs them. Non-blocking tooling notices remain: optional
`fontaine` font fallback optimization, `NO_COLOR`/`FORCE_COLOR` precedence, and
Rolldown plugin timing diagnostics. No dependency or tooling changes were made to
suppress them. Browser assertion counts are not reported by this Playwright
configuration; the completed test count is 278.

### Responsive and accessibility evidence

The Edit matrix tests 320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440 and
1920px in both themes. Each case exercises long text, five cuisines including an
inactive assignment, empty gallery, five long selected filenames, upload refresh
and full gallery. Assertions cover document overflow, control bounds and clipping,
five-cuisine enforcement, layout breakpoint, navigation visibility, normal bottom
padding, Save touch target/visibility and Cancel-to-Save keyboard order.

All 22 full-gallery screenshots use `edit-{width}-{light|dark}.png` in the evidence
directory; baseline screenshots use `baseline-{390|1280}-{light|dark}.png`.
Representative screenshots were visually inspected at 320px light and 1280px dark,
in addition to baseline mobile inspection. Synthetic photo pixels are intentional.
Native file inputs abbreviate long filenames; they do not expose or overflow the
layout. Validation/search keyboard and removal-focus behavior have separate tests.
These checks do not establish formal accessibility compliance.

## Acceptance traceability

All paths below are relative to the repository. “Automated” means verified by the
listed coverage; founder visual/manual acceptance is still pending.

| Criterion                                      | Evidence                                                                                               | Status                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------- |
| EDT-01 Create visual language                  | Shared details component; Edit matrix screenshots and card/breakpoint assertions                       | Automated; founder visual review pending       |
| EDT-02 22 responsive combinations              | `tests/browser/restaurant-edit-workflow.spec.ts`, `populated edit fits …`                              | Automated                                      |
| EDT-03 Saved details populated                 | Existing `restaurant-edit.spec.ts`; real Edit integration; read-only location screenshots              | Automated                                      |
| EDT-04 Category/cuisines preselected           | Historical workflow; cuisine set-order test; real integration active/inactive checks                   | Automated                                      |
| EDT-05 Category replace/clear                  | Historical JSON clearing test; real integration replacement and null clearing                          | Automated                                      |
| EDT-06 Cuisine search/add/remove               | Set-order/search/Space test; historical recovery; real integration                                     | Automated                                      |
| EDT-07 Maximum five                            | All 22 populated cases disable a sixth active cuisine; backend classification tests                    | Automated                                      |
| EDT-08 Inactive labels/retention               | Historical workflow, real integration and `RestaurantClassificationTest.php`                           | Automated                                      |
| EDT-09 Reject new inactive                     | Newly unavailable recovery with refreshed metadata; existing backend inactive and rollback tests       | Automated                                      |
| EDT-10 Unclassified editing                    | Real integration revisits and edits cleared draft; existing lazy-unclassified backend cases            | Automated                                      |
| EDT-11 Omit unchanged                          | Exact JSON assertions; actual reordered set test; stale-editor backend test                            | Automated                                      |
| EDT-12 Explicit clearing persists              | Exact null/empty-array assertion; real integration DB snapshot; backend clearing cases                 | Automated                                      |
| EDT-13 Preserve other fields/coordinates       | Real integration complete snapshot; stale-editor backend snapshot; existing update tests               | Automated                                      |
| EDT-14 Retain values on validation             | Existing Edit tests; unavailable recovery; indexed error/focus test                                    | Automated                                      |
| EDT-15 Focus/keyboard/errors                   | Cuisine-only errors, accessible description, Space selection, remove focus, 22 Cancel/Save order cases | Automated; assistive-technology review pending |
| EDT-16 Duplicate submits                       | Synchronous double-click details/upload tests; shared operation guards                                 | Automated                                      |
| EDT-17 Network recovery                        | Details network/HTTP/lifecycle test; photo upload/cover/removal retry test                             | Automated                                      |
| EDT-18 Existing photos functional              | Existing Edit browser scenario; new photo scenario; existing backend fake-storage photo tests          | Automated; real local media acceptance pending |
| EDT-19 Preserve unsaved details/classification | Upload/cover/removal scenario; concurrent photo refresh/baseline test                                  | Automated                                      |
| EDT-20 Redirect/toast on success               | Real integration checks actual PATCH, directory URL and success toast after each save                  | Automated                                      |
| EDT-21 ID/slug unchanged                       | Real integration and backend snapshot                                                                  | Automated                                      |
| EDT-22 Authorization/MFA/draft boundaries      | Real MFA challenge/pre-MFA denial; existing classification/update/photo policy and lifecycle suites    | Automated                                      |
| EDT-23 Private and no halal claims             | Real DB lifecycle and guest 404; unchanged backend allowlists; visible classification/private guidance | Automated                                      |
| EDT-24 Full regression gates                   | Final results and logs below                                                                           | See final results                              |

## Founder review and deferred work

Founder manual acceptance has not been performed on the founder's behalf. Review
the recorded viewport/theme screenshots, keyboard and screen-reader experience,
real local saved-photo operations (including cover removal), and visual alignment
with Create. Prior milestone acceptance counts are historical, not new results.

UI.2F.4 gallery redesign, UI.2F.5 locality/maps, menus, new taxonomy administration,
public filters, published editing, optimistic locking and global unsaved-navigation
protection remain deferred. Review, GitHub CI, merge authorization and deployment
are separate gates. Nothing was pushed, merged or deployed.

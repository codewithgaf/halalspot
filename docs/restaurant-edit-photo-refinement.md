# UI.2F.3-P01 — persisted photo and deletion modal refinement

Starting checkpoint: `0c4745ea19e5533001774db28f457ae26dd2d43d` on
`feat/ui2f3-restaurant-edit`. Preflight found a clean tree, no applicable
AGENTS.md, and no feature upstream. After fetching origin, main still matched
`ced65cf938d12ca2a2b2afa2a14047ac8239eb22`; the feature was three commits ahead
and zero behind.

The original supplied assignment ended mid-sentence in section 6. The founder
subsequently supplied the authoritative EDP-01–33 definitions in the R04 Final
Acceptance Traceability assignment. All 33 are reconciled below; the missing
definitions/truncated-assignment blocker is removed. Evidence gaps and founder
manual acceptance remain distinct and are not reported as passed.

## Final local acceptance — R05 and automated evidence closure

Date: 2026-12-04.

Starting checkpoint:
`3762e5d1cafd363f7c61840d9364be5cdcf893bb`.

Branch: `feat/ui2f3-restaurant-edit`.

### Founder manual acceptance

The founder reported all 44 R05 manual acceptance checks passing,
with no additional comments.

| Acceptance group                           | Passed | Total |
| ------------------------------------------ | -----: | ----: |
| A — Visual presentation                    |      6 |     6 |
| B — Confirmation modal                     |      9 |     9 |
| C — Persisted photo operations             |     12 |    12 |
| D — Failure recovery and operation guards  |      7 |     7 |
| E — Restaurant details and classifications |     10 |    10 |
| Total                                      |     44 |    44 |

R05 covers the founder's actual local authenticated browser workflow,
including persisted photo operations and preservation of unsaved
restaurant details and classifications.

These are founder-reported manual results, not independently
executed automated tests.

### Remaining evidence gaps

- EDP-01: Founder visual acceptance completed through R05.
- EDP-12: T3 now attempts a real browser pointer click on a
  background cover-selection control while the modal is open.
  The test verifies viewport coordinates, modal exclusion,
  zero background click events, zero cover requests, unchanged
  URL, retained gallery count and restored controls after Cancel.
- EDP-26: T10 now verifies the original displayed cover immediately
  after a simulated HTTP 500 response and before retry. Assertions
  cover a single Cover badge, selected-card styling, the rejected
  target remaining unselected, displayed photo order and retained
  unsaved fields.

### Final browser and quality verification

| Verification                   | Result                                 |
| ------------------------------ | -------------------------------------- |
| EDP-12 targeted Chromium test  | 1 passed                               |
| EDP-26 targeted Chromium test  | 1 passed                               |
| Full Chromium regression suite | 325 passed; 0 failed; 0 skipped        |
| Full browser suite duration    | 2.1 minutes                            |
| Project formatting             | 182 files passed                       |
| Project linting                | 166 files passed; 0 warnings or errors |
| Git diff whitespace check      | Passed                                 |

The final automated changes extend two existing test functions.
No new test functions were added.

Application source, schema, authorization, dependencies and
storage infrastructure were not changed during this final
test-only refinement.

### Historical verification retained

The earlier implementation verification at `99c7ac2` remains
historical evidence:

- Default PHP: 511 passed, 18 expected PostgreSQL-only skips,
  3,309 assertions.
- PostgreSQL: 529 passed, 3,372 assertions.
- Production build passed.
- Authenticated modal positioning: 144 measurements with zero
  maximum centering error across the recorded scrollbar modes.

These gates and the separate 144-measurement audit were not
independently rerun as complete verification exercises during
the final test-only refinement.

### Remaining limitations

The new photo failure tests use mocked Inertia responses.
The photo-order assertion verifies displayed alternative-text
labels rather than unique persisted image identities.

Automated real persisted-media browser integration remains
limited by the shared local media disk. Existing backend
fake-storage coverage and founder manual acceptance provide
complementary evidence.

Formal accessibility compliance, dedicated screen-reader testing
and cross-browser verification are not claimed.

GitHub CI, merge authorization and deployment remain separate
gates. UI.2F.4 has not been started.

## Final outstanding findings — after 74f448c

This follow-up starts from clean `74f448c7b2ebed837b3551a883594f52dd840793`
on the existing feature branch. P01-R06 positioning, EDT-R02 category descriptions
and EDT-R04 taxonomy restoration are preserved. There is no application backend,
schema, dependency, authentication, storage infrastructure or global layout change.

### R01 and R02 — icon and consequences

The native modal now includes a red Lucide Trash2 icon in a subtle destructive
tint above its heading. The icon is decorative and explicitly aria-hidden.
The permanent deletion warning remains associated with the dialog. Additional
context is based on current persisted photo props:

- Cover removal with other photos: “The first remaining photo will become the cover.”
- Final-photo removal: “No cover photo will remain until you upload another photo.”
- Other non-cover removal: no additional cover warning.

Context and recovery messages have unique IDs included in the native dialog's
accessible description. Backend behavior was verified in the existing controller
and three actual fake-storage feature tests: non-cover deletion compacts positions,
cover deletion promotes the first remaining record ordered by position, and final
photo deletion leaves an empty gallery. No fallback behavior was modified.

### R03 — uncertain removal and authoritative reconciliation

A network interruption, cancelled request or unexpected HTTP response does not
prove that deletion rolled back. The component retains uncertainty across modal
Cancel/reopen and offers **Check photo status**, rather than another DELETE.
That action uses the existing `router.reload({ only: ['restaurant'], fresh: true })`.
Inertia preserves component state and scroll, bypasses matching cached prefetch
responses and sends the existing no-cache refresh request. It does not reset the
parent form, editable classifications or the frozen initial comparison baseline.

A successful refresh that still contains the target enables a separate explicit
Remove photo confirmation; it never retries deletion automatically. If the target
is absent, the authoritative gallery is rendered, the modal closes and existing
parent focus recovery selects a remaining gallery control or the upload input.
Cover replacement comes from server props. A failed refresh retains uncertainty,
keeps the modal recoverable and permits checking again without issuing DELETE.
The same synchronous operation coordination blocks conflicting saves/photos while
deleting or checking, then restores controls. Safe feedback never renders raw
response diagnostics. Known Laravel validation errors retain ordinary retry.

The two pre-existing mocked network-retry scenarios were extended to include and
assert the mandatory GET check, preserving their original gallery, cover, form
state, count and focus assertions. The accepted viewport positioning and native
keyboard behavior were not reimplemented or replaced.

### R04 — acceptance traceability reconciled

The documentation-only audit starts from clean
`c382b6e4e99282224721ffc9dc98a8d481b16d44` on the existing branch. The supplied
33 original criteria are mapped in the [EDP matrix](#edp-01–33-acceptance-traceability).
Thirty have adequate automated evidence for their stated behavior; EDP-01,
EDP-12 and EDP-26 require additional evidence described below. This is an evidence
audit, not a new implementation or a claim of founder acceptance. The separate
[EDT-01–24 matrix](restaurant-edit-acceptance.md#acceptance-traceability) is unchanged.

Application source, tests and the accepted corrections are unchanged. The full
suite results below belong to implementation commit `99c7ac2`, verified against
existing execution logs; no application tests were rerun for this audit.
Documentation formatting, criterion reconciliation and Git diff checks are the
only new verification. R05 real persisted-media founder acceptance stays pending.

### New evidence and results

Evidence directory: `/tmp/halalspot-ui2f3-p01-final-evidence/`.
Genuine RED: `red-outstanding.log` records six failures before the corrections,
including actual repeated DELETE traffic without a GET after both simulated
pre-commit and post-commit network loss. GREEN: the same six tests passed in
`green-outstanding-first.log`; expanded coverage then passed 77 focused browser
tests (`targeted-browser.log`). Backend fallback: three passed, 41 assertions
(`backend-fallback.log`).

The added cases cover lost responses before commit, after commit, after the final
photo, HTTP response failure after commit, network/HTTP reconciliation failures,
explicit retry, no repeated DELETE after confirmed absence, cover fallback, empty
state/focus recovery, operation guards, unsaved fields/classifications and exact
PATCH omission after returning to the original category/cuisine baseline.
Transport/commit outcomes are simulated in browser fixtures; the existing backend
fake-storage tests exercise actual persistence and cover fallback. Real
persisted-media manual acceptance remains explicitly pending.

Updated light/dark 390px and 1280px screenshots:
`modal-cover-{width}-{theme}.png`, `modal-final-{width}-{theme}.png`, and
`modal-uncertain-{width}-{theme}.png`. Existing authenticated scrollbar regression
tests run unchanged; their new captures use the `final` phase so prior R06
before/after evidence is retained.

Latest implementation verification at `99c7ac2` (historical executions, all exit code 0):

| Gate                                                                   | Actual result                                                                                             | Evidence                                                        |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `composer ci:check`                                                    | Formatting/lint/TypeScript/Pint/PHPStan pass; 511 default PHP passes, 18 expected skips; 3,309 assertions | `final-ci.log`                                                  |
| `composer test:pgsql`                                                  | 529 passed, 3,372 assertions; identity safety check passed                                                | `final-pgsql.log`                                               |
| `npm run test:e2e`                                                     | 325 Chromium tests passed, including the unchanged real authenticated scrollbar regression                | `final-browser.log`                                             |
| `npm run build`                                                        | Production build passed                                                                                   | `final-build.log`                                               |
| Final formatting/lint, accepted-fix preservation and range diff checks | Passed; final ranges recorded in handoff                                                                  | `final-check.log`, `preservation-checks.json`, `final-git.json` |

The unchanged authenticated centering workflow also passed in overlay mode
(two tests). Fresh classic and overlay captures contain 144 measurements with
zero maximum horizontal/vertical error (`final-centering-summary.json`).

The full gates ran sequentially, including default PHP before PostgreSQL.
No new PHP skips or browser skips were introduced. Existing optional font/tooling
notices remain. Preservation checks confirm the accepted category/taxonomy fixes,
authenticated regression test, application backend, schema, auth, storage,
dependencies and global layout are unchanged from 74f448c; the native viewport
positioning class list is identical.

| Outstanding finding     | Status                                         | Traceability                                                                                                                 |
| ----------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| R01 modal icon          | Implemented; automated checks pass             | Three icon/consequence cases and updated modal screenshots                                                                   |
| R02 contextual warnings | Implemented; automated and backend checks pass | Cover/non-cover/final dialog descriptions; actual fallback feature tests                                                     |
| R03 uncertain deletion  | Implemented; automated checks pass             | Four pre/post-commit outcomes, two failed-refresh modes, existing updated retry cases, frozen-baseline PATCH assertion       |
| R04 EDP-01–33 matrix    | Complete documentation audit; 33/33 reconciled | Original definitions supplied; 30 adequately automated, 3 evidence limitations recorded; missing-definitions blocker removed |

Real persisted-media manual acceptance remains pending. R01–R03 implementation
and R04 documentation reconciliation are complete at their stated review scope;
this does not close the additional evidence or founder acceptance items. Nothing
was pushed, merged or deployed; UI.2F.4 was not started.

## P01-R06 — authenticated runtime modal reconciliation

R06 starts at `96d2831758b6fe4097d0daf0451d36ff7ad36563`. The original P01
centering evidence did not cover a classic scrollbar gutter. This section
supersedes those positioning claims; earlier P01 verification remains historical.

### Reproduction and root cause

The new real-browser workflow completes administrator login and actual Fortify
MFA, verifies denial before MFA, then requests the real Laravel Edit page with
real persisted fixture metadata and shared props. Only thumbnail response bytes
are synthetic. No login, page, Inertia props or mutation response is mocked; no
shared media file is accessed. The guarded CLI helper creates a dedicated draft
and five photo metadata rows only in the isolated Playwright SQLite database.

The default headless Chromium launch includes `--hide-scrollbars`. With that
flag, the actual authenticated page passed 72 centering measurements, just as the
previous mocked tests did. Removing the flag reproduced the founder's leftward
offset in all 72 measurements: a 15px scrollbar gutter left a 1265px available
containing width at a 1280px viewport. `inset: 0; margin: auto` placed the dialog
center at x=632.5 rather than x=640. Horizontal error was -7.5px; vertical error
was zero. The existing mocked modal cases also failed once the native gutter was
retained. No synthetic margin/transform override was used to manufacture the bug.

Computed dialog/ancestor styles, matched stylesheet declarations, inset, margins,
rectangles, viewport/client/visual viewport dimensions, scroll coordinates,
transforms, containment and native top-layer state are exported as JSON. The
dialog was a native `:modal`, `position: fixed`, with a null offset parent.
Ancestor transforms/containment did not explain the offset; the sidebar's 248px
workspace padding was not the centering reference. The width difference and
resolved auto margins explained it exactly.

### Correction and coverage

The same native dialog now uses `left: 50vw; top: 50dvh`, zero margins and a
negative half-size translation. Resetting the remaining insets removes native
automatic positioning. The anchor uses the full viewport rather than the area
remaining after the scrollbar. No scrollbar-width or sidebar-width compensation,
portal, global overflow change, dependency or backend application change is used.
Backdrop, focus wrap, Escape/Cancel, permanent confirmation, loading, synchronous
operation guards and viewport height limits are retained.

The authenticated matrix uses 320, 390, 1023, 1024, 1280 and 1440px, both themes,
top/middle/bottom scroll positions and both server-provided sidebar cookie values
(72 measurements per scrollbar mode). Every center is compared with actual
`window.innerWidth/2` and `window.innerHeight/2`, tolerance **at most 2 CSS pixels**.
All 72 classic-scrollbar and all 72 default hidden-scrollbar measurements after
the correction have zero horizontal and vertical error.

The current AdminLayout has no desktop collapse control: its 248px sidebar is
fixed above the 1024px breakpoint, while smaller widths hide it and show bottom
navigation. `sidebarOpen=false` does not collapse this particular layout. Both
cookie values and both supported responsive sidebar states were tested; desktop
collapse is unsupported, and no unrelated collapse UI was added.

Mocked photo/modal tests still render the real AdminLayout from `app.tsx`.
Their launch now retains classic gutters, addressing the relevant runtime
condition omitted by the old harness. Existing focus/confirmation/guard tests
remain unchanged. The authenticated test verifies that no photo mutation occurs
while capturing/opening/dismissing the modal.

Evidence: `/tmp/halalspot-ui2f3-p01-r06-evidence/`.
`authenticated-before-{390|1280|1440}-{light|dark}.png` and corresponding
`authenticated-after-…` files are actual authenticated viewport screenshots.
`authenticated-{before|after}-{theme}.json` records 36 measurements per theme.
Overlay control/after captures and JSON are retained separately. The initial
before JSON stores physical scroll coordinates; the updated test additionally
records the named scroll position. Baseline values are not rewritten.

- Actual RED: `red-authenticated.log`, two failed theme workflows, 72 horizontal
  errors of 7.5px; `red-mocked-scrollbar.log`, seven failed modal cases.
- GREEN: `green-authenticated-and-mocked.log`, 33 passed; authenticated classic
  measurements and all existing photo/modal regressions passed.
- Overlay GREEN: `green-overlay-authenticated.log`, two passed, 72 measurements.
- Targeted backend: 57 passed, 528 assertions (`targeted-backend.log`).

Final R06 gates (all exit codes 0; PHP suites ran sequentially):

| Gate                                        | Actual result                                                                                 | Evidence                            |
| ------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------- |
| `composer ci:check`                         | Format/lint/TypeScript/Pint/PHPStan pass; 511 PHP passed, 18 expected skips, 3,309 assertions | `final-ci.log`                      |
| `composer test:pgsql`                       | 529 passed, 3,372 assertions; database identity safety check passed                           | `final-pgsql.log`                   |
| `npm run test:e2e`                          | 312 Chromium tests passed, including real authenticated centering                             | `final-browser.log`                 |
| `npm run build`                             | Production build passed                                                                       | `final-build.log`                   |
| Final formatting/lint and range diff checks | Passed; exact final commit ranges recorded in the report                                      | `final-check.log`, `final-git.json` |

`centering-summary.json` aggregates the raw before/after data: maximum final
horizontal and vertical error is 0 CSS pixels in both scrollbar modes. Reports
and full/P01-incremental patches are refreshed at their existing P01 handoff
paths. A separate R06 patch starts at `96d2831`. Prior P01 report/patch copies are
retained in the R06 evidence directory. The application change is limited to the
native dialog's positioning classes; no sidebar, header, backend, dependency,
authentication, confirmation or operation-guard implementation was changed.

## Presentation and state ownership

`RestaurantPhotoCard` shares square object-cover thumbnails, the top-left Cover
badge, emerald cover border/ring and stable caption structure. Shared visual
styles and `RestaurantPhotoCoverLabel` give Create and Edit matching 44px removal
and cover controls. It receives URLs, strings and rendered controls; it has no
file, form, router, deletion or persistence responsibilities.

Create retains its parent-owned File/Object URL lifecycle, immediate preview
removal, filename/alternative text, radio cover selection and initial form
submission. Native radio labels, keyboard selection, object URL cleanup and
existing gallery breakpoints remain. Edit supplies persisted private URLs,
unchanged `Restaurant photo N` alternative text and truthful `Photo N` captions.
It does not invent saved filenames.

Persisted photos now have circular top-right X buttons with position-specific
accessible names. They open permanent-removal confirmation; they never delete
immediately. The selected cover has a badge, emerald highlight and Cover photo
caption. Other records retain the real Set as cover PATCH operation. Controls
keep consistent heights and thumbnail geometry when covers change. Existing
upload, five-photo limit, position order and automatic cover fallback remain.

Unsaved details/classification state, the frozen comparison baseline and local
synchronous mutation coordination are unchanged. The separate-save warning is
retained. No application backend, model, route, authorization, MFA, storage,
schema, dependency, CI or shell change is included.

## Modal correction and accessibility

Baseline captures reproduced the native dialog at the viewport's top-left.
The R06 viewport-unit anchor and half-size translation center the same native modal. It
retains its dimmed top-layer backdrop and uses a viewport-limited scrollable
panel. The permanent-removal warning is associated through `aria-describedby`.
Native modality keeps the page inert; Cancel initially receives focus.

Expanded keyboard testing reproduced Tab leaving the native dialog's action
cycle. A local Tab/Shift+Tab wrap handler keeps focus between its two enabled
actions. Escape and Cancel return focus to the opener. Escape/Cancel cannot close
a pending deletion, including the synchronous interval before React renders
processing state. Duplicate requests remain guarded. Failure keeps the modal
open, reports a safe error and restores controls; success removes the record,
updates cover/positions and lets the existing parent restore gallery focus.

**EDT-R02:** the saved inactive category explanation now has a stable ID and is
included in the select's descriptions alongside any server error. Replacing or
clearing that category removes the obsolete association. Create unavailable
category recovery and the relative cuisine scrollport are unchanged.

## Fixture restoration

**EDT-R04:** the guarded CLI helper now reads pre-mutation category/cuisine active
states and requires those exact boolean values for restoration. Both Create and
Edit workflows use snapshots in `finally`, rather than forcing active=true.
Edit setup and initial database reads are inside the guarded try/finally, so
post-setup failures also restore taxonomy. Missing/malformed restoration states
fail before writes; restoration updates both references in a transaction.

The regression deliberately starts with inactive references, simulates a workflow
exception and verifies exact restoration. It also covers mixed states and both
active. The two Edit integration cases run serially because they share the same
dedicated fixture references. Create uses different references and remains
independent. Existing exact testing-environment/SQLite-path guards precede every
CLI action; no authentication bypass or testing HTTP route was added.

## Evidence and verification

Evidence: `/tmp/halalspot-ui2f3-p01-evidence/`.

Fresh baseline before gallery changes:

- `composer ci:check`: 511 passed, 18 expected skips; 3,309 PHP assertions.
- `composer test:pgsql`: 529 passed; 3,372 assertions. PHP suites ran sequentially.
- `npm run test:e2e`: 278 passed.
- Four baseline capture cases produced gallery and modal images at 390/1280px in
  both themes (eight PNGs). Full-page baseline captures were taken while scrolled
  to the gallery, so fixed navigation appears at that captured scroll position.

Actual RED/GREEN:

- `red-corrections.log`: four failures before correction: icon trigger, modal
  position, inactive-category accessible description and prior-inactive taxonomy
  restoration. A read-only guarded CLI taxonomy getter was added for observation
  before the restoration behavior changed.
- `green-corrections.log`: the same four checks passed after correction.
- `targeted-modals.log`: six cases reproduced the native Tab-cycle failure;
  `green-modal-keyboard.log`: all six passed after the local focus wrap.
- The first expanded modal run expected an rgba CSS string; Chromium serialized
  the same backdrop as oklab. The assertion now checks normalized black RGBA
  pixels with alpha 153/255 (60%), retaining the intended contrast assertion.

A focused run invoked Playwright directly after the baseline and reused an
already-populated test database: Create correctly rejected the duplicate smoke
slug (131 passed, one failure). The rerun uses the supported `npm run test:e2e`
command and its guarded database preparation. Neither the uniqueness rule nor
existing Create assertions were changed.

The photo matrix covers all 11 approved widths in both themes. It verifies five
persisted photos, square cropping, private URLs/order, X geometry/touch targets,
badge separation, selected-cover styling, stable image and caption geometry,
unclipped controls, absence of horizontal overflow, real PATCH method and
preservation of unsaved details/classifications. Six modal cases cover 320px
(with a 480px-high viewport), 390px and 1280px in both themes, including centering,
warning association, dimming, focus order, Escape/Cancel, duplicate guard,
network failure/retry, cover deletion/fallback and focus recovery.

Screenshots: `gallery-card-{width}-{theme}.png` (focused gallery captures),
`gallery-{width}-{theme}.png` (full page), `modal-{320|390|1280}-{theme}.png`,
`baseline-gallery-{390|1280}-{theme}.png` and
`baseline-modal-{390|1280}-{theme}.png`. Representative before/after mobile and
desktop images were visually inspected. These checks do not establish formal
accessibility compliance or founder acceptance.

Initial P01 verification before R06 (all commands exited 0):

| Command                               | Actual result                                                                                                 | Evidence                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Targeted backend tests                | 110 passed, 929 assertions                                                                                    | `targeted-backend.log`              |
| Isolated focused browser run          | 132 passed                                                                                                    | `targeted-browser-isolated.log`     |
| `composer ci:check`                   | Formatting, lint, TypeScript, Pint, PHPStan pass; 511 default PHP passes, 18 expected skips; 3,309 assertions | `final-ci.log`                      |
| `composer test:pgsql`                 | 529 passed, 3,372 assertions; identity safety check passed                                                    | `final-pgsql.log`                   |
| `npm run test:e2e`                    | 310 Chromium passed, no skips                                                                                 | `final-browser.log`                 |
| `npm run build`                       | Production build passed                                                                                       | `final-build.log`                   |
| Final formatting/lint and diff checks | Passed; final committed ranges verified in the report                                                         | `final-check.log`, `final-git.json` |

The default skips retain existing PostgreSQL-only constraints/migration/concurrency
requirements; PostgreSQL executes those cases. The existing optional fontaine
notice, NO_COLOR/FORCE_COLOR precedence and build plugin timing diagnostics remain.
No tooling configuration or dependency change was used to suppress them. Browser
assertion counts are not reported by this Playwright configuration.

Post-run guarded CLI reads verified that both Create and Edit taxonomy fixture
pairs match their freshly seeded original states (`post-run-taxonomy.json`).
The additional regression separately verifies preserving inactive/mixed states.
A final screenshot-only refinement waits two frames after scrolling and adds
focused gallery captures; its 22 photo matrix cases passed again
(`final-gallery-captures.log`). Application behavior was unchanged.

## Approved-scope traceability

| Approved item                      | Verification                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1. Reuse Create photo presentation | Shared card/control styles; existing complete Create browser coverage                                   |
| 2. Circular top-right X            | Three initial correction cases and 22 populated photo geometry cases                                    |
| 3. Top-left Cover badge            | Single-badge, position and separation assertions in all 22 cases                                        |
| 4. Emerald cover highlight         | Selected-card class and stable geometry checks after server-backed mock response                        |
| 5. Polished cover controls         | Shared presentation; caption/control heights, unclipped labels and existing native-radio keyboard tests |
| 6. Centered dimmed modal           | Six viewport/theme cases including short viewport, normalized backdrop color and focus cycle            |
| 7. Preserve persisted operations   | Existing Edit browser scenarios; actual photo controller/private-access fake-storage backend tests      |
| 8. Confirm permanent removal       | No DELETE on Escape/Cancel; duplicate/pending guards and explicit confirmation in modal cases           |
| 9. Preserve unsaved state          | Photo matrix, all existing Edit workflow tests and modal recovery cases                                 |
| 10. EDT-R02 association            | Retention help plus server error accessible description; focus and removal of stale association         |
| 11. EDT-R04 restoration            | Real workflow snapshots plus inactive/mixed/active cleanup and simulated-failure regression             |

## EDP-01–33 acceptance traceability

Authoritative input: the founder's **HalalSpot UI.2F.3-P01 — R04 Final Acceptance
Traceability** assignment, supplied after `c382b6e`. Criterion wording below is
verbatim. All 33 definitions are reconciled: **30 have adequate automated evidence;
3 require additional evidence (EDP-01, EDP-12, EDP-26)**. No functional defect was
established by this audit, and no implementation/test change was made in this
documentation reconciliation. A green suite alone is not criterion evidence.

**Evidence types:** T1–T3, T5–T11 and T15 use real React/AdminLayout with mocked
Inertia responses and synthetic thumbnails; they do not prove real persisted-media
browser behavior. T4, T17 and T18 complete real password/MFA and Laravel page requests
in the guarded isolated SQLite database. T4 uses persisted metadata and synthetic
thumbnail bytes, with no photo mutation. T12–T14 execute real backend/controller
persistence using fake storage. T16 exercises the real guarded CLI fixture helper.
Source inspection is supporting evidence, not an execution or founder acceptance.

Artifact prefixes are absolute local handoff directories: **F** =
`/tmp/halalspot-ui2f3-p01-final-evidence/` (latest implementation logs/captures),
**P** = `/tmp/halalspot-ui2f3-p01-evidence/` (initial photo presentation captures).
`{width}` and `{theme}` denote the recorded matrix filenames. All F execution
results belong to implementation commit `99c7ac291a51997632aef5fa764c684fddaf94c4`;
older P captures are identified as presentation evidence, not newly executed tests.
The R04 audit artifact is `/tmp/halalspot-ui2f3-p01-r04-evidence/audit.json`.

### Specific source references

- **S1:** [restaurant-photo-card.tsx](../resources/js/components/admin/restaurants/restaurant-photo-card.tsx): `RestaurantPhotoCard`, `RestaurantPhotoCoverLabel`, shared removal/cover styles.
- **S2:** [restaurant-photos-section.tsx](../resources/js/components/admin/restaurants/restaurant-photos-section.tsx): Create preview composition and parent-owned file/radio callbacks.
- **S3:** [restaurant-edit-form.tsx](../resources/js/components/admin/restaurants/restaurant-edit-form.tsx): persisted gallery, cover PATCH, frozen baseline, unsaved form and operation/focus coordination.
- **S4:** [restaurant-photo-remove.tsx](../resources/js/components/admin/restaurants/restaurant-photo-remove.tsx): native dialog, opening/closing, confirmation, uncertainty reconciliation, accessible warnings and focus wrap.
- **S5:** [restaurant-photo-upload.tsx](../resources/js/components/admin/restaurants/restaurant-photo-upload.tsx): existing upload lifecycle.
- **S6:** [restaurant-classification-section.tsx](../resources/js/components/admin/restaurants/restaurant-classification-section.tsx): category guidance and accessible description.
- **S7:** [RestaurantPhotoController.php](../app/Http/Controllers/Admin/RestaurantPhotoController.php): `store`, `setCover`, `destroy`, actual cover/position fallback.
- **S8:** [admin-layout.tsx](../resources/js/layouts/admin/admin-layout.tsx): real sidebar/header/workspace; unchanged viewport positioning environment.
- **S9:** [restaurant-smoke.php](../tests/browser/support/restaurant-smoke.php): exact testing/database guards, taxonomy snapshots/restoration and authenticated fixture setup.

### Specific test names

Matrix references T1–T18 resolve to these exact test names and files, including
template parameters; combined references name separate assertions supporting the
same criterion rather than implying every assertion exists in each test.

- **T1:** [restaurant-photo-refinement.spec.ts](../tests/browser/restaurant-photo-refinement.spec.ts): `persisted photo presentation ${width}px ${theme} preserves geometry and edits` (320, 390, 640, 767, 768, 1023, 1024, 1279, 1280, 1440, 1920px; light/dark).
- **T2:** same file: `persisted photos use an icon removal trigger inside the thumbnail`.
- **T3:** same file: `deletion modal ${width}px ${theme} traps focus and recovers a failed removal` (320, 390, 1280px; light/dark); `permanent deletion dialog is centered and describes the consequence`.
- **T4:** [restaurant-modal-position-integration.spec.ts](../tests/browser/restaurant-modal-position-integration.spec.ts): `real authenticated AdminLayout modal centers in ${theme} theme`, classic and overlay scrollbar launches; 320, 390, 1023, 1024, 1280, 1440px × three scroll positions × both sidebar cookie values × both themes × both modes = 144 measurements.
- **T5:** [restaurant-edit.spec.ts](../tests/browser/restaurant-edit.spec.ts): `prefills restaurant details and submits edited values` (includes no-delete cancellation, upload, validation-retry deletion and form submission).
- **T6:** [restaurant-photo-recovery.spec.ts](../tests/browser/restaurant-photo-recovery.spec.ts): `modal icon and accessible ${scenario} deletion consequences` (cover/non-cover/final).
- **T7:** same file: `uncertain ${http ? 'HTTP' : 'network'} response ${committed ? 'after' : 'before'} ${last ? 'final-photo ' : ''}commit reconciles before any repeated DELETE`; `failed ${refreshFailure} reconciliation remains recoverable and cannot repeat an uncertain DELETE` (network/HTTP); `updated cover, uncertain and final-photo modals ${width}px ${theme}`.
- **T8:** [restaurant-create.spec.ts](../tests/browser/restaurant-create.spec.ts): `polished photo cards at ${width}px in ${theme} mode`; `photo removal and cover selection preserve keyboard focus and revoke preview URLs`; `photo overlay and cover controls cannot mutate previews while saving`.
- **T9:** [restaurant-edit-workflow.spec.ts](../tests/browser/restaurant-edit-workflow.spec.ts): `photo refresh preserves frozen baseline and unsaved classifications; mutations exclude one another`.
- **T10:** same file: `upload, cover and removal refreshes retain all unsaved fields and selections, with photo failure recovery`.
- **T11:** same file: `populated edit fits ${width}px ${theme}, empty and full galleries` (same 22 combinations as T1).
- **T12:** [UpdateRestaurantDraftTest.php](../tests/Feature/Admin/UpdateRestaurantDraftTest.php): `deletes a non-cover draft photo and closes the position gap`; `promotes the first remaining photo when deleting the cover`; `allows deleting the last photo from a restaurant draft`.
- **T13:** same file: `rejects cover changes for published restaurants`; `rejects cover changes for archived restaurants` (explicit persisted original-cover assertions).
- **T14:** same file: `appends photos to a draft without replacing its existing cover`; upload validation, authorization and rollback cases in that file.
- **T15:** [restaurant-photo-refinement.spec.ts](../tests/browser/restaurant-photo-refinement.spec.ts): `inactive category explains retention through its accessible description`.
- **T16:** [restaurant-edit-integration.spec.ts](../tests/browser/restaurant-edit-integration.spec.ts): `taxonomy cleanup restores prior inactive assignments even after a failed workflow`.
- **T17:** [restaurant-create-integration.spec.ts](../tests/browser/restaurant-create-integration.spec.ts): `real administrator completes MFA recovers unavailable classifications and creates a private draft`.
- **T18:** [restaurant-edit-integration.spec.ts](../tests/browser/restaurant-edit-integration.spec.ts): `real administrator MFA edits, retains inactive assignments and explicitly clears a private draft`; remaining named regression tests are mapped individually in the unchanged [EDT matrix](restaurant-edit-acceptance.md#acceptance-traceability).

### Criterion matrix

Founder statuses below are **pending**, including where automated evidence is
adequate. R05 means founder acceptance with actual private persisted media in the
real local browser; fake storage and intercepted pixels do not substitute for it.

| ID     | Authoritative criterion                                                  | Specific source                                                                       | Specific test reference/name                                         | Evidence artifact                                                                                  | Automated verification                                                                                                                                          | Founder manual acceptance                                                                          |
| ------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| EDP-01 | Persisted photo cards match the approved Create visual language.         | S1 shared card/labels; S2 Create and S3 Edit composition                              | T1 + T8                                                              | P/gallery-card-320-light.png; P/gallery-card-1280-dark.png; F/final-browser.log                    | Additional evidence: shared renderer and geometry assertions; approved visual match needs founder comparison.                                                   | Pending: compare approved Create/Edit visuals in both themes.                                      |
| EDP-02 | Every photo has a top-right circular X trigger.                          | S1 removal styles; S3 persisted card slot                                             | T1 + T2                                                              | F/final-browser.log; P/gallery-card-390-light.png                                                  | Adequate: five top-right circular icon triggers across 22 cases.                                                                                                | Pending: visual X placement.                                                                       |
| EDP-03 | Remove triggers have accessible names and 44px targets.                  | S1 size-11 styles; S4 position-specific aria-label                                    | T1 + T2                                                              | F/final-browser.log                                                                                | Adequate: accessible button names and width/height at least 44 CSS px.                                                                                          | Pending: touch and assistive-technology review.                                                    |
| EDP-04 | The current cover displays a top-left Cover badge.                       | S1 Cover badge; S3 is_cover props                                                     | T1                                                                   | F/final-browser.log; P/gallery-card-390-light.png                                                  | Adequate: unique badge, top-left bounds and X separation.                                                                                                       | Pending: badge visual review.                                                                      |
| EDP-05 | The current cover uses an emerald selected-card highlight.               | S1 selected emerald border/ring                                                       | T1                                                                   | F/final-browser.log; P/gallery-card-1280-dark.png                                                  | Adequate: selected card emerald class after confirmed cover response.                                                                                           | Pending: highlight appearance.                                                                     |
| EDP-06 | Cover photo and Set as cover controls use consistent polished styling.   | S1 shared cover styles/label; S2 radio and S3 PATCH controls                          | T1 + T8                                                              | F/final-browser.log; P/gallery-card-320-dark.png                                                   | Adequate: shared styles, caption heights, control bounds and labels; aesthetics remain manual.                                                                  | Pending: polished appearance and consistency.                                                      |
| EDP-07 | Changing cover does not alter ordering or card dimensions.               | S3 server-prop cover updates; S1 fixed square structure                               | T1                                                                   | F/final-browser.log                                                                                | Adequate: image URLs/order and all card rectangles stable within 1px after cover change.                                                                        | Pending R05: actual saved-photo cover change.                                                      |
| EDP-08 | The gallery remains responsive across all 22 combinations.               | S1 responsive card; S3 gallery grid                                                   | T1 + T11                                                             | F/final-browser.log; P/gallery-{width}-{theme}.png                                                 | Adequate: 11 widths × 2 themes, five photos, control clipping and document overflow assertions.                                                                 | Pending: visual review across supported viewports.                                                 |
| EDP-09 | Clicking X opens a centered confirmation modal.                          | S4 showModal and exact viewport anchor; S8 real AdminLayout                           | T3 + T4                                                              | F/final-centering-summary.json; F/authenticated-final-1280-dark.png; F/final-browser.log           | Adequate: 144 real-auth measurements, classic/overlay, 0px center error (limit 2px); scroll and sidebar responsive states.                                      | Pending: founder runtime confirmation; no desktop collapse control exists.                         |
| EDP-10 | Opening the modal sends no DELETE request.                               | S4 opener only calls showModal                                                        | T4 + T5                                                              | F/final-browser.log; F/authenticated-final-light.json                                              | Adequate: photo mutation counter spans authenticated opening/dismissal; mocked Cancel flow records zero DELETE.                                                 | Pending R05: observe no deletion on opening.                                                       |
| EDP-11 | Modal title and warning are accessible.                                  | S4 title, permanent/context/error IDs and aria descriptions                           | T3 + T6                                                              | F/final-browser.log; F/modal-cover-390-light.png; F/modal-final-1280-dark.png                      | Adequate: accessible name and exact permanent/context description assertions; icon aria-hidden.                                                                 | Pending: screen-reader announcement.                                                               |
| EDP-12 | The modal backdrop blocks background interaction.                        | S4 native showModal and backdrop:bg-black/60                                          | T3 + T4                                                              | F/final-browser.log; F/authenticated-final-dark.json; P/modal-390-dark.png                         | Additional evidence: native :modal, dimming and keyboard trap verified; no direct background-pointer attempt/assertion.                                         | Pending: try background pointer interaction with modal open; targeted automated assertion missing. |
| EDP-13 | Cancel closes the modal without mutation.                                | S4 idle Cancel close; synchronous request guards                                      | T3 + T5                                                              | F/final-browser.log                                                                                | Adequate: Cancel closes, gallery count unchanged and mutation count zero.                                                                                       | Pending R05: Cancel with actual saved media.                                                       |
| EDP-14 | Escape safely closes the idle modal.                                     | S4 native cancel handler and idle guard                                               | T3 + T4                                                              | F/final-browser.log                                                                                | Adequate: idle Escape closes; pending Escape does not close.                                                                                                    | Pending: founder keyboard check.                                                                   |
| EDP-15 | Keyboard focus remains within the open modal.                            | S4 local Tab/Shift+Tab wrap and Cancel autofocus                                      | T3                                                                   | F/final-browser.log; P/modal-320-light.png                                                         | Adequate: forward/backward focus cycles inside dialog at mobile/desktop in both themes.                                                                         | Pending: keyboard and assistive-technology check.                                                  |
| EDP-16 | Cancellation restores focus to the original trigger.                     | S4 native close/open trigger focus lifecycle                                          | T3                                                                   | F/final-browser.log                                                                                | Adequate: both Escape and Cancel restore original removal-trigger focus.                                                                                        | Pending: founder keyboard check.                                                                   |
| EDP-17 | Only explicit confirmation initiates deletion.                           | S4 explicit confirmation handler; uncertain check separate                            | T5 + T7                                                              | F/final-browser.log; F/targeted-browser.log                                                        | Adequate: zero DELETE on Cancel/open; explicit confirmation issues DELETE; reconciliation never auto-retries.                                                   | Pending R05: explicit confirmation with actual saved media.                                        |
| EDP-18 | Duplicate confirmation is prevented.                                     | S4 synchronous operation ref; S3 parent coordination                                  | T3 + T7                                                              | F/final-browser.log; F/targeted-browser.log                                                        | Adequate: double confirmation/check makes one request while pending.                                                                                            | Pending R05: rapid confirmation check.                                                             |
| EDP-19 | Processing feedback and conflicting-operation guards work.               | S3 parent operation guards; S4 deleting/reconciling feedback                          | T3 + T7 + T10                                                        | F/final-browser.log; F/modal-uncertain-390-dark.png                                                | Adequate: pending labels, Save/photo/Cancel guards, Escape blocking and re-enabled controls.                                                                    | Pending R05: processing feedback and guards.                                                       |
| EDP-20 | Successful deletion updates the confirmed gallery.                       | S4 success/reload callbacks; S3 confirmed prop gallery; S7 destroy                    | T3 + T7 + T12                                                        | F/final-browser.log; F/backend-fallback.log                                                        | Adequate: confirmed response removes target; lost response reconciles before retry; backend deletes record/file.                                                | Pending R05: real persisted-media browser removal.                                                 |
| EDP-21 | Removing a non-cover preserves the current cover.                        | S7 destroy retains non-target cover and compacts positions                            | T12 non-cover case                                                   | F/backend-fallback.log; F/final-ci.log; F/final-pgsql.log                                          | Adequate: actual fake-storage persistence asserts original cover, remaining positions and files.                                                                | Pending R05: non-cover removal through real media browser.                                         |
| EDP-22 | Removing the cover promotes the appropriate remaining photo.             | S7 destroy promotes first remaining position; S4 cover warning                        | T12 cover case + T7                                                  | F/backend-fallback.log; F/final-browser.log                                                        | Adequate: backend cover/positions/files and mocked gallery recovery after uncertain committed removal.                                                          | Pending R05: actual cover replacement in browser.                                                  |
| EDP-23 | Removing the last photo produces the correct empty state.                | S7 final deletion; S3 empty gallery; S4 final warning                                 | T12 final case + T7 final-photo case                                 | F/backend-fallback.log; F/final-browser.log; F/modal-final-390-light.png                           | Adequate: zero persisted photos/removed file; empty browser gallery and upload focus.                                                                           | Pending R05: real final-photo deletion and subsequent upload.                                      |
| EDP-24 | Successful removal restores appropriate focus.                           | S3 gallery/upload focus recovery; S4 onRemoved                                        | T3 + T7                                                              | F/final-browser.log                                                                                | Adequate: remaining removal control or empty-gallery upload receives focus.                                                                                     | Pending R05: actual browser removal focus.                                                         |
| EDP-25 | Failed deletion provides recoverable modal feedback.                     | S4 validation retry, uncertain check and failed-reload feedback                       | T3 + T7 + T5                                                         | F/targeted-browser.log; F/final-browser.log; F/modal-uncertain-1280-light.png                      | Adequate: validation/network/HTTP failure, pre/post commit, failed check, Cancel/reopen and explicit retry.                                                     | Pending R05: real connection-loss recovery.                                                        |
| EDP-26 | Failed cover changes preserve the confirmed cover.                       | S3 cover props, no optimistic cover update; S7 cover lifecycle guard                  | T10 + T13                                                            | F/final-browser.log; F/final-ci.log; F/final-pgsql.log                                             | Additional evidence: browser 500 feedback/retry and backend rejected-cover preservation pass; browser does not assert original cover immediately after failure. | Pending R05: confirmed cover remains after failed change; targeted browser assertion missing.      |
| EDP-27 | Unsaved restaurant details and classifications survive photo operations. | S3 useForm, frozen baseline and prop-only gallery; S4 partial reload                  | T7 + T9 + T10                                                        | F/targeted-browser.log; F/final-browser.log                                                        | Adequate: all unsaved text/classifications retained; exact omission after returning to frozen baseline, despite refreshed classifications.                      | Pending R05: actual saved-photo operations with unsaved edits.                                     |
| EDP-28 | Existing upload behavior remains operational.                            | S5 upload and S3 capacity/refresh; S7 store                                           | T5 + T10 + T14                                                       | F/final-browser.log; F/final-ci.log; F/final-pgsql.log                                             | Adequate: append, validation/network retry, five-photo limit, fake-storage persistence/rollback and cover retention.                                            | Pending R05: private persisted-media upload/display.                                               |
| EDP-29 | EDT-R02 accessible inactive-category guidance is corrected.              | S6 stable inactive-category description and stale association removal                 | T15                                                                  | F/final-browser.log                                                                                | Adequate: retained guidance plus server error, focus, then obsolete association removal on replacement.                                                         | Pending: assistive-technology review.                                                              |
| EDP-30 | EDT-R04 restores exact original taxonomy fixture states.                 | S9 pre-mutation boolean snapshot and transactional restoration                        | T16                                                                  | F/final-browser.log                                                                                | Adequate: real isolated CLI tests inactive/mixed/active originals and simulated workflow exception with exact finally restoration.                              | Pending: founder review of fixture safety evidence.                                                |
| EDP-31 | Existing Create Restaurant photo behavior remains unchanged.             | S2 File/object-URL/radio state; S1 presentation-only reuse                            | T8 + T17                                                             | F/final-browser.log; F/final-ci.log; F/final-pgsql.log                                             | Adequate: existing 22-case Create photos, focus/URL cleanup, saving guards, full Create regressions and real MFA draft creation.                                | Pending: existing Create photo acceptance in local browser.                                        |
| EDP-32 | Existing EDT-01–EDT-24 behavior remains protected.                       | S3/S5/S6; existing EDT-01–24 matrix retained separately                               | T9 + T10 + T11 + T18; EDT matrix named tests                         | F/final-browser.log; F/final-ci.log; F/final-pgsql.log; restaurant-edit-acceptance.md              | Adequate regression evidence within original EDT matrix scope; its visual/assistive-technology/real-media manual limits remain.                                 | Pending: original EDT founder checks remain pending.                                               |
| EDP-33 | All mandatory automated regression gates pass.                           | composer/package scripts and guarded isolated test preparation; no new implementation | Named gates in execution table; full suites (not an individual test) | F/final-gate-exits.json; F/final-ci.log; F/final-pgsql.log; F/final-browser.log; F/final-build.log | Adequate: logged implementation gates pass at 99c7ac2; counts verified; documentation-only audit does not rerun them.                                           | Pending: founder evidence review; no manual gate pass claimed.                                     |

### Evidence limitations and remaining acceptance

- **EDP-01:** shared Create/Edit rendering, 22-case geometry checks and existing
  screenshots support consistency, but do not establish approval of visual
  language. Founder comparison against the approved Create appearance is pending;
  no pixel comparison or founder approval is claimed.
- **EDP-12:** actual authenticated `:modal`, native top-layer state, normalized
  dimming and focus trapping are covered. No existing assertion attempts a pointer
  action on the background and proves it is blocked. This is a specific coverage
  gap, not a reproduced defect in native modality.
- **EDP-26:** source uses confirmed props with no optimistic cover switch; actual
  backend rejection tests assert the original persisted cover. The mocked browser
  500 case checks feedback, retry and retained unsaved fields, but not the original
  displayed cover immediately after failure. That browser assertion remains missing.

These three limitations are reported without changing tests or reopening the
accepted implementation. R05 remains pending for real private image display,
upload, cover changes, non-cover/cover/final removal, connection-loss recovery,
focus and unsaved details/classifications in the founder's authenticated local
browser. Visual, keyboard and assistive-technology checks above are also pending.
The missing criterion definitions are no longer a blocker; outstanding evidence
and manual acceptance prevent an unconditional P01 acceptance claim.

## Founder review and remaining limits

- [ ] Compare Create and Edit photo cards in light/dark themes, especially 320px.
- [ ] Check X/badge separation, cover changes and image/card stability.
- [ ] Confirm centered deletion, dimming, warning announcement and keyboard focus.
- [ ] Cancel and retry deletion; remove the cover and verify its replacement.
- [ ] Verify unsaved details and classifications survive saved photo operations.

Persisted-photo browser requests remain intercepted with synthetic images because
the existing real local media disk is shared with development. Existing backend
fake-storage tests exercise the actual photo controllers, private access and
fallback behavior. Founder real local media acceptance remains pending.
No development/production data or founder account was used. The unchanged real
Create/Edit administrator/MFA workflows remain in regression coverage.

The former missing-definitions blocker is resolved by the R04 assignment.
Founder manual acceptance, external CI and merge authorization remain separate
from this local verification. Nothing was pushed,
merged, published or deployed. No broader gallery/editor redesign, menus, locality
editing or maps were added.

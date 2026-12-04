# UI.2F.3-P01 — persisted photo and deletion modal refinement

Starting checkpoint: `0c4745ea19e5533001774db28f457ae26dd2d43d` on
`feat/ui2f3-restaurant-edit`. Preflight found a clean tree, no applicable
AGENTS.md, and no feature upstream. After fetching origin, main still matched
`ced65cf938d12ca2a2b2afa2a14047ac8239eb22`; the feature was three commits ahead
and zero behind.

The supplied assignment ended mid-sentence at “Do not invent original filenames
for” in section 6. The remainder was requested. This implementation covers the
11 explicit founder-approved refinements and the requirements present in the
received sections; additional instructions remain pending.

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

### R04 — EDP traceability source still required

The received P01 attachment ends in section 6 and contains no EDP-01–33 criteria.
Repository and supplied-attachment searches found no numbered EDP list. The exact
criteria were requested before implementation and remain pending. The existing
11-item approved-scope table and EDT-01–24 matrix are different lists; neither is
being relabelled or expanded into invented EDP identifiers. The truncated-assignment
blocker remains until all 33 supplied requirements can be reconciled. R04 is not
reported complete, and no founder manual acceptance is claimed.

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

Current full verification (all completed with exit code 0):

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

| Outstanding finding     | Status                                         | Traceability                                                                                                           |
| ----------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| R01 modal icon          | Implemented; automated checks pass             | Three icon/consequence cases and updated modal screenshots                                                             |
| R02 contextual warnings | Implemented; automated and backend checks pass | Cover/non-cover/final dialog descriptions; actual fallback feature tests                                               |
| R03 uncertain deletion  | Implemented; automated checks pass             | Four pre/post-commit outcomes, two failed-refresh modes, existing updated retry cases, frozen-baseline PATCH assertion |
| R04 EDP-01–33 matrix    | Pending exact criterion definitions            | `documentation-gap.json`; criteria requested; truncated-assignment blocker retained                                    |

Real persisted-media manual acceptance remains pending. This is a local engineering
handoff of R01–R03 and an explicit R04 input gap, not a claim that all 33 EDP
requirements or all four findings are complete. Nothing was pushed, merged or
deployed; UI.2F.4 was not started.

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

The missing assignment remainder, founder manual acceptance, external CI and merge
authorization remain separate from this local verification. Nothing was pushed,
merged, published or deployed. No broader gallery/editor redesign, menus, locality
editing or maps were added.

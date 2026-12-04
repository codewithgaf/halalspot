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
Explicit fixed insets and automatic margins center the same native modal. It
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

Final verification completed (all commands exited 0):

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

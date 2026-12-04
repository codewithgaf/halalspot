# Restaurant Create — independent review follow-up

Review baseline: `f3df629` on `feat/cls-ui2f2-restaurant-create`. Founder visual acceptance remains separate from automated verification.

## Confirmed findings and corrections

### REV-01: reference options refreshed after validation

Reproduced both with controlled Inertia responses and a real Laravel validation redirect. When a selected cuisine disappeared from active reference props, its ID remained in form state/count but its chip disappeared. A missing category option visually showed Unclassified while the form retained the old ID.

Every selected cuisine ID now renders a removable chip. If its active reference is missing, the chip explicitly says `Unavailable cuisine (ID …)` and recovery guidance explains removal. No stale label cache or automatic clearing was introduced. A selected category missing from active options remains visible as a disabled `Unavailable category (ID …)` option, with instructions to clear or replace it. Administrators can recover without guessing which hidden state caused the rejection. Server validation and inactive-assignment rules remain unchanged.

### REV-02: populated controls and accessibility

Five cuisines and five photo previews with long filenames were exercised at 320, 390, 1280 and 1920 pixels in light/dark appearance. No horizontal overflow was reproduced, so gallery layout was retained. Cover removal continues to select the first remaining photo automatically.

Two accessibility issues were reproduced and corrected:

- Cuisine-only errors already focused the search input, but its accessible description omitted the error. Search and its group now reference the same count/error/unavailable-help IDs; references disappear when the error is cleared.
- Mobile actions visually showed Save before Cancel while keyboard order visited Cancel first. Removing the reversed column style aligns visual and DOM order as Cancel then Save on mobile and desktop. No positive tab indices or duplicated actions were added.

### REV-03: real administrator/MFA integration

The existing isolated Playwright setup safely supports this workflow. `E2eRestaurantAdministratorSeeder` is called only by the browser preparation script and refuses any environment/connection other than the existing exact Playwright SQLite file. It creates a test administrator with normal role permissions and a randomly generated Fortify MFA enrollment. A backend guard test verifies refusal before any writes outside that database.

`restaurant-create-integration.spec.ts` uses real HTTP requests and React forms without route mocks or preauthenticated storage. It verifies pre-MFA rejection, performs password login and the real TOTP challenge, selects real reference data/locality, deactivates only isolated taxonomy fixtures between GET and POST, recovers from refreshed validation props, saves, verifies the success toast and persisted classification/private draft, and checks guest access returns 404.

The CLI-only fixture helper obtains the test user's current OTP, changes/restores the two isolated taxonomy fixtures and reads the resulting draft. It checks the testing environment and exact existing SQLite file before database access. It adds no HTTP route, session injection, MFA bypass, fixed MFA secret or application authentication change. Taxonomy fixtures are restored in `finally`.

The smoke deliberately creates without photos: media storage roots are shared with the local application in the existing server configuration. This avoids application media writes while covering a valid optional-gallery creation. Populated gallery behavior remains covered by mocked browser tests, real backend upload/cleanup tests and the founder checklist.

### Additional confirmed transport blocker

The real smoke exposed a no-photo submission failure: Inertia serialized `cover_photo_index=null` as an empty multipart scalar, rejected by the existing integer validation rule. A focused request-payload regression reproduced it before correction. The form now omits the cover index when its photo array is empty; populated galleries still submit their chosen index. The backend's required/index/membership rules were retained. The existing locality test's exact empty-gallery payload expectation was updated to explicitly assert the cover field is absent; its location and photo assertions were not removed.

## Verification and evidence

Run browser checks with the existing isolated servers and development ports free. Run SQLite and PostgreSQL suites sequentially: separate database engines still share Laravel's fake filesystem directory, and concurrent suites can remove one another's photo fixtures.

```sh
composer test:pgsql -- --filter='RestaurantClassification|RestaurantDraft|RestaurantAdministratorSeeder|PlacePhotoAccess'
npm run test:e2e -- tests/browser/restaurant-create.spec.ts tests/browser/restaurant-create-integration.spec.ts tests/browser/restaurant-locality-filter.spec.ts tests/browser/restaurant-edit.spec.ts
composer ci:check
composer test:pgsql
npm run test:e2e
npm run build
git diff --check origin/main...HEAD
```

RED evidence: the initial 12 review browser cases yielded 8 failures and 4 passes (two unavailable selections, two missing error descriptions, four mobile action-order mismatches). A separate real-MFA test reproduced the category problem, and the empty-cover payload test failed before the transport correction. Subsequent focused verification passed 176 backend tests with 1,341 assertions and all 48 Create/locality/Edit browser cases, including the real smoke. Final full-suite results and patches are included in the exported review follow-up report.

Remaining limits: Chromium automation does not establish formal WCAG compliance or replace screen-reader/OS/zoom checks and founder acceptance. Unavailable labels use the retained identifier because refreshed active props no longer contain their names. No menu, map, Edit redesign, production data test or deployment was added. The founder's [local acceptance checklist](restaurant-create-acceptance.md) remains applicable.

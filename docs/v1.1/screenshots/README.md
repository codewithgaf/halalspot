# Actual UI evidence — isolated fictional fixtures

Captured by the real application/Playwright browser on 2026-12-05, after real Fortify MFA where required. These images show implemented screens, not theoretical mockups. Names, evidence and geographic acceptance are explicitly synthetic and restricted to the disposable browser database/media. The map grids say SYNTHETIC UI TEST TILE; they are not OSM imagery or production map data. The existing-photo fixture is a tiny synthetic image, not an actual restaurant photograph.

| Screenshot                                                    | Actual coverage                                                                       |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [Create desktop/light](admin-create-desktop-light.png)        | Private draft form, selected locality, shared location picker and coordinates         |
| [Create picker detail](admin-create-location-picker.png)      | Actual click-selected marker, coordinate feedback, attribution and manual fields      |
| [Create mobile/dark](admin-create-mobile-dark.png)            | Responsive map/coordinate view with unsaved selection preserved                       |
| [Edit existing marker](admin-edit-existing-location.png)      | Existing valid coordinates initialize the same picker; retained photo controls        |
| [Private evidence history](private-evidence-history.png)      | Authorized private workspace after material location change/invalidation              |
| [Publication readiness](publication-readiness.png)            | Missing current prerequisites remain explicit; no marker-derived publication approval |
| [Public desktop/light](public-profile-desktop-light.png)      | Eligible fictional detail, trust summary, public location and Google handoff          |
| [Public mobile/dark](public-profile-mobile-dark.png)          | Actual mobile map/directions section; no embedded origin/distance/ETA controls        |
| [Public map/directions detail](public-map-and-directions.png) | Actual persisted marker/name popup, complete address, attribution and external action |

Agent visual inspection and automated keyboard/overflow/selection assertions were performed. This is not a complete human screen-reader/WCAG audit or a live-provider accuracy/coverage assessment. The configured local OSM source was separately checked with one identified HEAD probe, not bulk/headless tile rendering.

To reproduce/step through these fictional screens: build assets, prepare the guarded browser fixture database with `node scripts/prepare-e2e.mjs`, then run `CI=true npx playwright test tests/browser/admin-restaurant-map.spec.ts tests/browser/restaurant-directions.spec.ts --headed --debug`. Use Playwright Inspector to pause at the relevant screen. Never reproduce accepted fixture evidence/geography in the actual development or production database. Normal local private map QA uses the configured OSM source and actual draft records under founder control; public onboarding remains blocked on real requirements.

## HAL-CR-002 — 2026-12-06

These additional screenshots come from the passing real Chromium administrative-document flow, using a fictional pending issuer, private synthetic document and test-only geographic proof. The fixture is returned to draft in a finally block through the normal audited lifecycle service, preserving the original three-public-restaurant discovery regressions. No real organization, evidence approval or geographic proof is demonstrated. Public profiles show the disabled-tile fallback and Google Maps handoff; live tile functionality remains covered by the existing synthetic-tile regressions.

| Screenshot                                                                  | Coverage                                                                                       |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Mobile dark submission](hal-cr-002-document-submission-mobile-dark.png)    | Actual database issuer search/selector, document fields and reference-only disclosure          |
| [Mobile dark review](hal-cr-002-administrative-review-mobile-dark.png)      | Administrative checklist and private source/reason; dialog content scrolls within its viewport |
| [Mobile dark publication](hal-cr-002-publication-readiness-mobile-dark.png) | Accepted documentation plus missing geography; Publish remains disabled                        |
| [Mobile dark public profile](hal-cr-002-public-profile-mobile-dark.png)     | Certificate-provided label/disclosure and public-safe fields                                   |
| [Desktop light public profile](hal-cr-002-public-profile-desktop-light.png) | Responsive label/disclosure, stated issuer and external directions                             |
| [Desktop dark discovery](hal-cr-002-discovery-desktop-dark.png)             | Certificate-provided filter and matching public card/disclosure                                |

Agent visual inspection covered mobile/desktop profiles, administrative checklist and publication readiness; automated checks cover responsive overflow and both the qualified and administrative journeys. Full-page screenshots include fixed navigation at the capture viewport's position. They are not a complete screen-reader/WCAG audit. Reproduce via `npm run build` then `CI=true npm run test:e2e -- tests/browser/halal-evidence-integration.spec.ts --workers=1` in the guarded disposable test environment.

## GEO-CR-001 — 2026-12-07

Actual Chromium UI with real Fortify MFA, a fictional Cebu restaurant, pending synthetic issuer reference and administratively accepted synthetic document, in the guarded disposable browser database/media. Administrator confirmation is submitted through the actual form; successful fictional publication is returned to draft in a finally block through the normal audited lifecycle service. No real location, issuer accreditation or certificate authenticity is established. The tiny retained photo is synthetic. Map grids say SYNTHETIC UI TEST TILE and are not live OSM imagery or boundary proof.

| Screenshot                                                          | Coverage                                                                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [Details desktop/light](geo-cr-001-details-desktop-light.png)       | Existing map/coordinates, classification/photos, saved-scope feedback and source-backed confirmation form           |
| [Confirmation mobile/dark](geo-cr-001-confirmation-mobile-dark.png) | Actual responsive source/method/deadline/explicit attestation and submit action                                     |
| [Readiness mobile/dark](geo-cr-001-readiness-mobile-dark.png)       | Current administrator confirmation, unchanged certificate-provided classification and enabled fictional Publish     |
| [Readiness desktop/light](geo-cr-001-readiness-desktop-light.png)   | All readiness requirements, accurate distinction from independent containment and shared three-workspace navigation |

All four captures were visually inspected. Browser assertions cover 390px overflow, unsaved edits, in-flight input/navigation blocking, history, unchanged document acceptance and actual fictional publication. Full-page captures include fixed navigation at the capture viewport's position; the mobile form viewport shows the lower form rather than the entire long Details page. These are not a complete human screen-reader/WCAG audit or an assessment of real geographic accuracy. Reproduce with `npm run build`, then `CI=true npm run test:e2e -- tests/browser/admin-location-confirmation.spec.ts --workers=1`; this prepares only guarded disposable browser fixtures. Never copy synthetic sources or confirmations into the development/production database.

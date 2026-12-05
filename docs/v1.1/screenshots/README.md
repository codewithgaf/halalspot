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

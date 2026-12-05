# HalalSpot v1.1 — authoritative current status

Updated 2026-12-05 (Asia/Manila). This summary supersedes older current-status wording in stage reports, the original MAP-01 scope and the no-push handoff. Historical reports remain evidence for their timestamps. The current decision is founder-decision-map-cr-001.md / requirements-amendment-002-map-cr-001.md.

## Completed milestones

| Milestone                    | Actual application status                                                                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1 foundation           | Existing Laravel/Inertia/React architecture, authentication, role/policy/MFA, database and regression infrastructure preserved                                                                       |
| Phase 2 profiles/dashboard   | Existing accounts/profiles, avatars, contributor privacy, dashboard and private Saved Places preserved                                                                                               |
| Phase 3 administration       | Existing account status workflows, restaurant directory, private draft create/edit, classification and private photo management preserved                                                            |
| A-02B publication            | Audited/revision-checked publish, unpublish, archive/restore and revalidation; records/IDs/slugs/photos/associations/history preserved                                                               |
| DIS-01 discovery/information | Shared current eligibility; server search/filters, 12/page stable pagination, Iligan default and explicit nationwide/locality preference, public-safe trust summary/photos                           |
| HAL-01 evidence/lifecycle    | Private immutable evidence, separately authorized reviews/issuer management, current scope/dates/reassessment, expiry/revocation, declaration distinction/gate, staff attention and private reports  |
| MAP-01A                      | Shared Create/Edit click/drag Leaflet picker and manual coordinates; actual stored public marker/popup/address and fixed Google Maps directions link; tile failures preserve form/details/directions |
| MAP-01B                      | Intentionally deferred; future contracts/validation/security tests retained, live routing closed, no default public origin/distance/ETA controls                                                     |

## Current checkpoint

Branch: `feat/v1.1-publication-discovery-trust-maps`. Approved main baseline `ac001858995d2f3016789366d0e60458563406b1`; last pre-consolidation commit `864db99`. Verified implementation commits: `19f37b1` (shared picker), `0398a0e` (external directions/deferred routing) and `f4a0686` (resolved private media boundaries). Documentation-only commits follow these; use `git rev-parse HEAD` for the checkout's exact current commit. All changes are committed for the final handoff.

Local migration status: all four v1.1 additive migrations already ran in batch 14 after the earlier private backup. They were not rerun for the picker/directions consolidation. No new migration is needed. Existing local data is not populated with accepted fake evidence/geographic proof. Production migration/deployment is not authorized.

Tile provider actually configured in ignored local .env: OSM Standard raster, explicitly for limited local development, no account/key/billing. Committed defaults keep tiles off; test environments explicitly disable live tiles and use labeled synthetic browser fixtures. Production tile suitability/activation remains a launch gate. See map-provider-local-setup.md for official policies, request/caching behavior, GeoNames display-only viewport provenance and the limited HTTP probe.

## Remaining application work

No incomplete software functionality was identified within the approved MAP-01A consolidation after final source review and the passing local gates below. No software bypass is planned for the unresolved real-world prerequisites below. The map picker does not provide automatic locality centering beyond the sourced Iligan starting viewport; other localities use pan/manual coordinates. No paid address autocomplete is required.

## Operational launch gates — distinct from application completion

- Authoritative licensed Philippine coordinate-to-locality data and real adapter: obtain the exact dataset/permissions in geographic-dependency-follow-up.md. No manual/synthetic production bypass.
- Actual current issuer accreditation/scope and certificate authenticity/branch checks; verifier/issuer-manager appointments and MFA.
- Qualified halal/Islamic advisory review before enabling declaration acceptance.
- Evidence/report retention, legal holds, erasure/redaction, backup expiry and operational owners; no destructive purge executed.
- Production map tile traffic/terms/privacy/contact review and explicit configuration; no billing.
- Isolated production backup/restore drill, founder manual QA/accessibility acceptance and production release authorization.
- GitHub PR CI result for the final pushed head; never infer a pass from local tests.

## Deferred scope and next phase

Embedded live driving routes, road distance/ETA, paid geocoding and in-app routing activation are MAP-01B, separately budgeted/approved later. Phase 5 — Community Features is the next development phase only after review; none is implemented now. Operational trust/geographic onboarding is still needed before genuine public launch.

See founder-operations-and-qa.md for actual routes and intake/verification/publication/privacy/manual QA steps. Screenshots are clearly labeled isolated fictional examples; screenshot evidence does not activate real evidence or geographic proof.

## Latest local verification

SQLite: **596 passed**, 20 expected PostgreSQL-specific skips, 3,895 assertions. PostgreSQL: **616 passed**, 3,967 assertions with actual database/user guard. Production-bundle Chromium: **371 passed**, exit 0. PHPStan level 7, TypeScript, Pint, formatting/lint, build, Composer validation, npm/Composer advisory audits and diff checks pass. No additional dependency was installed. Screenshots and manual QA boundaries are in screenshots/README.md and founder-operations-and-qa.md. The final combined review is final-source-review.md.

## GitHub integration status

The founder initially authorized push/PR integration, then explicitly selected **“Leave the final push commands for me”** after the local authentication check. Push is now a founder-owned manual handoff. No further remote publication is attempted in this session. The local branch and all review materials are ready; no feature-branch PR exists and new GitHub CI has not run.

Authentication diagnostics: HTTPS dry-run returned `fatal: could not read Username for 'https://github.com': terminal prompts disabled`; an existing-credential SSH probe with GitHub's verified official host key returned `Permission denied (publickey)`. No global SSH trust settings, Git history or remote refs were changed. The connected GitHub app confirms repository access but does not supply local Git credentials for a normal history-preserving push. No replacement history was manufactured through API commits.

Run these commands locally when ready. The PR command is for a new draft; if one already exists by then, inspect/update that PR rather than creating a duplicate.

```bash
gh auth login --hostname github.com --git-protocol https --web
gh auth setup-git --hostname github.com
git push -u origin feat/v1.1-publication-discovery-trust-maps
gh pr create --draft --base main --head feat/v1.1-publication-discovery-trust-maps --title "feat: complete evidence-based restaurant publication, discovery and zero-budget maps" --body-file docs/v1.1/pull-request.md
gh pr checks --watch
```

PR number/URL: **not created**. GitHub CI: **not run/unverified for this feature head**. No merge or deployment is authorized. Local passing checks are not a remote CI result.

## Main changed file groups

- Shared map/picker: resources/js/components/halalspot/restaurant-map.tsx, admin/restaurants/restaurant-location-picker.tsx, both restaurant forms/pages and lib/restaurant-coordinates.ts.
- Public handoff/configuration: PublicPlaceController, GoogleMapsDirections, RestaurantDirectionsController, config/maps.php, restaurants/show.tsx and the public detail type. Existing provider contracts/validation remain deferred.
- Private media hardening: RestaurantPhotoResponse and RestaurantEvidenceController, with targeted trust/evidence tests.
- Browser/feature regressions and isolated tile configuration: admin/public map tests, safe support fixtures, the exact locality payload assertion, phpunit configurations and Playwright environment.
- Consolidated decisions/status, final review, operating/QA/provider/geographic instructions, revised PR text and nine actual fictional UI screenshots. Historical decisions and original acceptance records are retained.

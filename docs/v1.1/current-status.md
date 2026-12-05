# HalalSpot v1.1 — authoritative current status

Updated 2026-12-05 (Asia/Manila). This summary supersedes older current-status wording in stage reports, the original MAP-01 scope and the no-push handoff. Historical reports remain evidence for their timestamps. The map scope remains founder-decision-map-cr-001.md / requirements-amendment-002-map-cr-001.md. The latest engineering checkpoint addresses the founder’s PR #50 independent review of `9ae45b9`.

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

Branch: `feat/v1.1-publication-discovery-trust-maps`. Approved main baseline `ac001858995d2f3016789366d0e60458563406b1`. PR #50 reviewed head `9ae45b9e1a33ad31547471a3caf264793e61c7a7` passed both GitHub Actions jobs in run `47510659254`. Corrective implementation commits are `6c386fd` (trust invalidation and additive metadata) and `7e7fab2` (tile recovery). The documentation handoff follows them; use `git log -3 --oneline` for the final checkpoint IDs.

PR50-F01/F02/F03 were each reproduced before production code changes. Geographic proofs now retain permanent supersession metadata; certificate approvals must match the issuer’s current verification generation after suspension/deactivation or material scope change; subsequent successful Leaflet tile batches recover the ready state. Routine unchanged-scope issuer renewals preserve current approvals. See final-source-review.md for reproductions, file inventory and limitations.

Migration status: the original four v1.1 migrations remain unchanged and were previously applied locally in batch 14. **One new additive migration**, `2026_12_05_000004_add_verification_invalidation_metadata.php`, was applied only to disposable SQLite/PostgreSQL/Playwright databases. It has NOT been applied to the real development or production database. This checkout requires that migration before normal application use against those databases; approval and a coordinated backed-up migration/code release are still required. The read-only eligibility audit reports missing corrective columns without querying eligibility. Existing real records/files were preserved; no real or synthetic production proof was activated.

Tile provider actually configured in ignored local .env: OSM Standard raster, explicitly for limited local development, no account/key/billing. Committed defaults keep tiles off; test environments explicitly disable live tiles and use labeled synthetic browser fixtures. Production tile suitability/activation remains a launch gate. See map-provider-local-setup.md for official policies, request/caching behavior, GeoNames display-only viewport provenance and the limited HTTP probe.

## Remaining application work

The three PR #50 corrective findings are implemented and covered by focused regression tests. Local verification is reported below; the corrective commits still need founder review and CI on the newly pushed head. No software bypass is planned for the unresolved real-world prerequisites below. The map picker does not provide automatic locality centering beyond the sourced Iligan starting viewport; other localities use pan/manual coordinates. No paid address autocomplete is required.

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

Combined corrective checkpoint: SQLite **608 passed**, 20 expected PostgreSQL-only skips, **3,964 assertions**; guarded PostgreSQL **628 passed**, **4,040 assertions**; production-bundle Chromium **372 passed**, exit 0. The final schema-readiness guard was also verified by rerunning the 12 focused trust regressions serially on both databases after the combined run; see qa.md for separate assertion totals. PHPStan level 7, TypeScript, Pint, formatting/lint, production build, Composer validation, npm/Composer audits (zero advisories) and diff checks pass. No dependency was added or upgraded. These are local results; corrected-head GitHub CI is pending. Screenshots/manual QA boundaries remain in screenshots/README.md and founder-operations-and-qa.md.

## GitHub integration status

[PR #50](https://github.com/codewithgaf/halalspot/pull/50) exists and is an open draft. The connected GitHub app confirms both **Application CI Checks** and **Browser E2E Tests** succeeded for the reviewed head in [run 47510659254](https://github.com/codewithgaf/halalspot/actions/runs/47510659254). That result does not validate the later corrective commits.

The founder owns the final push. No push, remote PR edit, merge or deployment was performed for this checkpoint. Run:

```bash
git push origin feat/v1.1-publication-discovery-trust-maps
gh pr checks 50 --watch
```

The updated proposed PR description is pull-request.md. Keep PR #50 in draft until corrective-head CI and founder review pass. Do not create a duplicate PR. Production authorization and operational launch gates remain separate.

## Main changed file groups

- PR #50 trust corrections: permanent geographic invalidation, issuer/approval generation matching, additive schema metadata, safe schema-readiness audit, focused trust regressions and issuer assessment form.
- Shared map/picker: resources/js/components/halalspot/restaurant-map.tsx, admin/restaurants/restaurant-location-picker.tsx, both restaurant forms/pages and lib/restaurant-coordinates.ts.
- Public handoff/configuration: PublicPlaceController, GoogleMapsDirections, RestaurantDirectionsController, config/maps.php, restaurants/show.tsx and the public detail type. Existing provider contracts/validation remain deferred.
- Private media hardening: RestaurantPhotoResponse and RestaurantEvidenceController, with targeted trust/evidence tests.
- Browser/feature regressions and isolated tile configuration: admin/public map tests, safe support fixtures, the exact locality payload assertion, phpunit configurations and Playwright environment.
- Consolidated decisions/status, final review, operating/QA/provider/geographic instructions, revised PR text and nine actual fictional UI screenshots. Historical decisions and original acceptance records are retained.

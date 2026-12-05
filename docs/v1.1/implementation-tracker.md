# MVP v1.1 implementation tracker

Directive: founder's master engineering directive received 2026-12-05 (Asia/Manila).
Base: `ac001858995d2f3016789366d0e60458563406b1`, local/main, origin/main and remote main matched; clean working tree. No AGENTS.md found in repository or ancestor directories. No PRD, SRS, ARD, approved verification SOP, retention policy or provider contract was available in the checkout. Historical documents remain unchanged.

## Sequence and acceptance status

| Stage                                 | Status                                           | Remaining acceptance evidence                                                                           |
| ------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| 0 Audit and baseline                  | Implemented and verified                         | See audit.md and qa.md                                                                                  |
| 1 HAL-01A private evidence foundation | Implemented and verified (foundation)            | Public integration is stage 2; actual issuer verification/advisory gates remain                         |
| 2 A-02B publication/geography         | Implemented and verified (provider-neutral core) | Real authoritative coordinate verification/source remains blocked; full final integration gates pending |
| 3 DIS-01A discovery                   | Not started                                      | Server search/filtering, 12-per-page pagination, default Iligan and explicit locality selection         |
| 4 DIS-01B details/photos              | Not started                                      | Safe public photo controller, trust summaries, all Saved Places surfaces                                |
| 5 HAL-01B lifecycle/reports           | Not started                                      | Reports, admin queue, operational expiry surfacing and ownership reassessment                           |
| 6 MAP-01                              | Blocked on DEP-04                                | Approved provider/account, live smoke test; no live maps or routes implemented                          |
| 7 Combined release verification       | Not started                                      | Full integrated gates, representative manual QA, remote CI after authorized push                        |

Do not release this incremental foundation as the complete v1.1 policy implementation. Existing public listing behavior must be reconciled in stage 2 before release. No new publication HTTP action may be enabled until geography and evidence checks are integrated. Existing published records must never acquire fabricated evidence.

## Dependencies requiring founder decisions

| ID     | Resolved                                                                                       | Missing decision                                                                      | Independent work / safe behavior                                                                                    |
| ------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| DEP-01 | Philippines nationwide, Iligan launch/default, existing 1,642-locality PSGC directory          | Coordinate-to-locality verification source and operational procedure                  | Preserve locality directory; no invented polygons or bounding-box proof; block new publication lacking verification |
| DEP-02 | Manual SOP/source policy and 180-day limits approved; separate verification/issuer permissions | Actual issuer accreditation/scope verification; qualified declaration advisory review | Data-driven pending registry; no active real issuers; declaration acceptance disabled pending advisory              |
| DEP-03 | Founder approved business-only private intake/access and 12-month post-withdrawal retention    | Operational erasure/hold/backup process; report-specific policy                       | Versioned approved intake; no automatic deletion or public documents                                                |
| DEP-04 | No provider or map dependency installed                                                        | Provider licensing, quota/cost cap, account/token, origin data handling               | Evaluate providers; no network demo endpoints, location collection, fake routing or purchases                       |
| DEP-09 | No deployment authorization                                                                    | Backup/restore test, rollout window, operational ownership/budget                     | Additive migrations only on isolated tests; no development/production migrations, push, merge or deployment         |

## Resume checklist

- [x] Verify branch/HEAD/remote and clean baseline.
- [x] Read routes, models, policies, permissions, MFA, controllers, storage, forms, locality directory, migrations, test guards and CI.
- [x] Execute baseline checks (actual results in qa.md).
- [x] Prepare versioned requirements amendment, architecture assessment and policy/provider drafts.
- [x] Implement and verify HAL-01A independently, preserving existing behavior until coordinated activation.
- [ ] Obtain consequential policy/source decisions using concrete documents; never infer approval from elapsed time.
- [x] Integrate one fail-closed public eligibility policy across existing public paths before enabling lifecycle HTTP actions (new photos/maps paths must also reuse it).
- [ ] Implement later stages in dependency order, then run integrated gates.
- [ ] Obtain separate push/release authorization; verify remote CI before merge.

No milestone is complete merely because a configuration interface or draft document exists.

## Subsequent founder decisions (same session)

DEP-02: approved manual SOP, data-driven initially closed issuer registry, source policy, 180-day certificate/issuer reassessment and declaration validity, and 30/7-day reminders. Qualified declaration advisory review remains a production gate. DEP-03: approved business-only intake/access and proposed 12-month post-supersession/withdrawal retention; operational erasure/hold/backup process remains outstanding. See founder-decision-dep02-dep03.md.

DEP-01/04: explicitly retain live integration closure and a ₱0 external spending budget, but continue all independent stages, contracts, UI and deterministic tests. See founder-decision-dep01-dep04.md. Do not interpret this as permission to purchase services, create accounts, activate billing or establish synthetic production eligibility.

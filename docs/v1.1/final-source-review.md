# Final combined source review

Review baseline: ac001858995d2f3016789366d0e60458563406b1. Feature branch: feat/v1.1-publication-discovery-trust-maps. Review covers the combined publication/discovery/evidence/maps changes and the MAP-CR-001 consolidation, with existing authentication/MFA/media/tests treated as regression boundaries.

## Critical and high-priority findings

No unresolved critical/high-severity application finding was identified in the inspected combined implementation. This is a scoped engineering review, not a penetration test or certification. Final regression and CI outcomes are reported in current-status.md / qa.md; a failed final gate is not waived.

Resolved findings:

- The administrator Create form lacked any coordinate entry and Edit lacked a map. One shared controlled picker now supports both, without selecting/saving the default viewport or rewriting stored coordinates at initialization. The map instance survives form updates; marker events read current disabled/callback state; cleanup and ResizeObserver handle navigation/layout changes. Manual fields remain authoritative form inputs.
- Default public controls still implied embedded live routing. Public details now offer a fixed official Google Maps destination handoff with no origin, alongside the actual persisted marker/name popup/address. Embedded routing has a separate default-false software gate beyond legacy environment flags and keeps its unavailable provider binding.
- Generated-path checks alone did not exclude a filesystem symlink at an otherwise valid photo/evidence path. Retrieval now requires a non-symlink resolved file inside the exact local root/restaurant directory. Targeted public-photo/private-evidence regression cases cover rejection of unrelated content. No real file was deleted or modified by these tests.
- Earlier current documents conflicted with the local migration repair, the revised mapping scope and push authorization. current-status.md is now authoritative; dated historical reports are retained with explicit supersession notices.

## Reviewed safeguards

- PublicRestaurantEligibility remains shared by discovery/detail, photos, saving/account reads and the dormant route endpoint. It requires published restaurant type, PH, current source-approved geographic proof and current accepted scope-matching evidence. No map selection or Google URL creates proof. Expiry/reassessment/issuer loss remove read eligibility without deleting saved associations/history.
- Evidence approvals use parent → submission → issuer locks, expected latest decision and fresh authority checks. Publisher/report/issuer permissions stay separate under active administrator/Fortify MFA routes. Actual issuer authenticity/scope is a human operational verification, not established by code or historical lists. Declaration acceptance remains gated on qualified review.
- Private media retains parent/path/type/permission controls and no-store responses; internal evidence/declarant/report fields are absent from public props. Report validation avoids session input flash and ordinary SQL-binding logging; duplicate/throttle controls and private audited resolution remain independent of certification decisions.
- New external URLs are generated server-side from validated persisted coordinates using a fixed Google domain and RFC3986 query encoding. No request-supplied redirect/destination/origin is trusted. New-tab links use noopener/noreferrer. No HalalSpot device-location request is part of the external workflow.
- Default production tiles remain closed; local OSM configuration is explicit and untracked. Normal browser caching/referrers/attribution apply; automated tests intercept local labeled tiles. No private key, purchase, account, billing, bulk fetching or routing service was added.
- The four existing additive migrations remain unchanged by the mapping consolidation. Local batch 14 is already applied; no new migration/reset/backfill was performed. Rollback guards preserve populated trust metadata/history. Prior targeted dependency security patches remain in place and current audits are rerun.
- Test fixtures guard testing environment, disposable database identity and private storage. SQLite/PostgreSQL suites run serially; browser database/storage are isolated. Existing authorization, real MFA, taxonomy/photo recovery, Saved Places and concurrency assertions remain. The locality payload assertion was updated to expect the two newly supported empty coordinate fields without dropping its previous checks.

## Nonblocking application limitations

Only the sourced Iligan initial viewport is supplied; other localities use pan/manual coordinates until reliable display references exist. A marker can be placed outside the selected locality in a private draft, but cannot establish geographic eligibility or public access. A user may retain data/URLs already delivered while a restaurant was eligible; the application does not claim to recall downloaded information. Application immutability/locks do not prevent a database superuser bypassing approved maintenance workflows.

## Operational blockers / founder decisions

Authoritative licensed coordinate containment data/adapter; actual issuer/certificate review and staff appointments; qualified declaration advice; approved retention/redaction/erasure/legal-hold/backup execution; production tile traffic/privacy/operator suitability; production backup/restore drill, founder manual/accessibility acceptance and explicit release authorization. See founder-operations-and-qa.md and geographic-dependency-follow-up.md for exact actions. MAP-01B live routing is intentionally deferred, not a launch requirement for MAP-01A. GitHub publication/CI status must be reported from the actual pushed head, with authentication limitations disclosed if present.

GitHub handoff: the founder subsequently chose to run the final push commands personally after local credential diagnostics. No automatic push/PR is performed. The reviewable local branch remains ready; actual feature-head GitHub CI is unavailable until that handoff is executed.

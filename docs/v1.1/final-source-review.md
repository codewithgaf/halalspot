# Final combined source review

Review baseline: ac001858995d2f3016789366d0e60458563406b1. Feature branch: feat/v1.1-publication-discovery-trust-maps. Review covers the combined publication/discovery/evidence/maps changes and the MAP-CR-001 consolidation, with existing authentication/MFA/media/tests treated as regression boundaries.

## Critical and high-priority findings

The original combined review did not identify the later PR #50 findings. The corrective review below supersedes that earlier conclusion for geographic proof reactivation, issuer trust reactivation and tile recovery. All three findings were confirmed and corrected locally; corrective-head CI and founder review remain pending. This is a scoped engineering review, not a penetration test or certification. Final regression and CI outcomes are reported in current-status.md / qa.md; a failed final gate is not waived.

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
- The four original additive migrations remain unchanged. Local batch 14 was previously applied. The PR #50 correction adds migration 000004, exercised only in disposable test databases; it remains unapplied to real development/production databases. Rollback guards preserve populated trust metadata/history. Prior targeted dependency security patches remain in place and current audits are rerun.
- Test fixtures guard testing environment, disposable database identity and private storage. SQLite/PostgreSQL suites run serially; browser database/storage are isolated. Existing authorization, real MFA, taxonomy/photo recovery, Saved Places and concurrency assertions remain. The locality payload assertion was updated to expect the two newly supported empty coordinate fields without dropping its previous checks.

## Nonblocking application limitations

Only the sourced Iligan initial viewport is supplied; other localities use pan/manual coordinates until reliable display references exist. A marker can be placed outside the selected locality in a private draft, but cannot establish geographic eligibility or public access. A user may retain data/URLs already delivered while a restaurant was eligible; the application does not claim to recall downloaded information. Application immutability/locks do not prevent a database superuser bypassing approved maintenance workflows.

## Operational blockers / founder decisions

Authoritative licensed coordinate containment data/adapter; actual issuer/certificate review and staff appointments; qualified declaration advice; approved retention/redaction/erasure/legal-hold/backup execution; production tile traffic/privacy/operator suitability; production backup/restore drill, founder manual/accessibility acceptance and explicit release authorization. See founder-operations-and-qa.md and geographic-dependency-follow-up.md for exact actions. MAP-01B live routing is intentionally deferred, not a launch requirement for MAP-01A. GitHub publication/CI status must be reported from the actual pushed head, with authentication limitations disclosed if present.

GitHub handoff: PR #50 is an existing open draft. Run 47510659254 passed both jobs for reviewed head `9ae45b9`; the corrective commits require their own CI after the founder’s manual push. No push, remote PR edit, merge or deployment was performed in this checkpoint.

## PR #50 corrective checkpoint — 2026-12-05

Implementation commits: `6c386fd` (trust corrections) and `7e7fab2` (map recovery), followed by the documentation handoff. All reproductions ran against isolated fixtures before production changes. Baseline trust regression: **4 failed, 1 passed, 18 assertions**. The passing case was routine unchanged-scope renewal. Baseline browser recovery: **1 failed** after successful synthetic tile responses, because the error remained visible.

### PR50-F01 — confirmed; corrected and verified locally

Root cause: scope fingerprints are deterministic, so A → B → A matches the original unexpired proof again. The draft transaction invalidated halal evidence but never permanently superseded geographic proof.

Fix: on a changed trust fingerprint, the locked draft transaction stamps all existing unsuperseded proofs with `invalidated_at` and `invalidated_by`, including proofs matching a restored historical scope. Shared geographic eligibility excludes these rows. Source, fingerprint, validity and original proof rows remain intact. Verification reloads the restaurant under its own transaction/row lock before consulting the provider and storing a fresh result; stale caller objects cannot supply the verified scope. Cosmetic edits leave proof eligible.

Changed files: RestaurantDraftController.php, VerifyRestaurantGeography.php, PublicRestaurantEligibility.php, migration 000004 and TrustReactivationRegressionTest.php. AuditRestaurantEligibility.php now recognizes all corrective schema fields.

Regression evidence: authenticated/MFA draft edits A → B → A keep old proof ineligible; its expiry/source/history remain; the unavailable default verifier cannot restore eligibility; explicitly injected test-only verification creates a separate fresh proof and restores geographic eligibility. Tests also cover cosmetic edits, transaction rollback after invalidation and stale caller reload.

Limitations: real geographic verification remains unavailable pending DEP-01. New metadata cannot reconstruct scope transitions that occurred before this patch. Existing proof history needs operational review if prior transitions are suspected. Approved application writes are protected; direct privileged SQL can bypass application workflows.

### PR50-F02 — confirmed; corrected and verified locally

Root cause: approved certificate decisions were tied only to current issuer status/dates, with no record of the issuer trust state when approved. Reactivation or material scope change therefore made old decisions eligible again.

Fix: an issuer verification generation advances on suspension/deactivation, reactivation from those states, changed scope wording, or an explicitly recorded material accreditation scope change with unchanged wording. Routine active reassessment/renewal with unchanged relevant scope preserves the generation, even when dates or accreditation references change. New authorized certificate approvals capture the generation under the existing parent → evidence → issuer locks. Shared eligibility requires a matching generation and all existing status/date/scope checks. Issuer updates and audit generations commit atomically under the issuer lock; no reverse parent lock order or batch rewrite of evidence decisions was introduced.

Changed files: IssuerRegistry.php, RestaurantEvidenceWorkflow.php, PublicRestaurantEligibility.php, HalalIssuer.php, RestaurantHalalDecision.php, admin/halal-issuers/index.tsx, migration 000004 and TrustReactivationRegressionTest.php.

Regression evidence: both suspension/reactivation and deactivation/reactivation leave earlier approvals ineligible. Material scope changes, including restored wording and an explicit unchanged-wording material change, also block old approvals. Routine renewal preserves current certificates; overdue issuers fail closed until authorized reassessment. A new private submission and authorized evidence review restores certification under the current generation without rewriting earlier decisions/files or detaching Saved Places. A separately accepted current declaration survives only while the existing declaration policy gate is explicitly enabled in the test; disabling it removes that fallback.

Limitations: authorized reviewers must establish actual scope and record material changes; source verification is manual. Scope wording changes are conservatively treated as material. Read-time expiry/overdue checks block claims immediately; authorized routine unchanged-scope renewal can restore date eligibility. Actual suspension/revocation must be recorded as such. Existing rows receive baseline generation zero, preserving valid baseline decisions, without reconstructing prepatch incidents or approving any real issuer. Reassessment uses the existing new-submission/review flow.

### PR50-F03 — confirmed; corrected and verified locally

Root cause: one closure-level `tileFailed` flag survived every later tile batch. A successful `load` event could never set ready after an earlier error.

Fix: reset failure tracking on Leaflet’s normal `loading` event and allow ready only when the resulting batch finishes without an error. A failed batch remains failed. No timer, redraw, automatic retry or new external request source was added.

Changed files: resources/js/components/halalspot/restaurant-map.tsx and tests/browser/admin-restaurant-map.spec.ts.

Regression evidence: deterministic local tiles fail first, then succeed after a user zoom; the error/loading status clears, aria-busy becomes false, and unsaved name, manually entered coordinates and marker remain. All four administrator map tests pass, covering initial coordinates, click/drag selection, manual fallback, responsive layouts and outage preservation. Existing public map/address/external Google directions checks remain in the full browser suite.

Limitations: recovery requires a subsequent normal tile batch, such as user pan/zoom. The implementation does not automatically retry a failed tile or establish external provider reliability.

### Migration and release implications

Migration `2026_12_05_000004_add_verification_invalidation_metadata.php` adds four columns across existing tables: geographic invalidation timestamp/actor, issuer generation and decision issuer generation. No historical migration was edited. Baseline upgrade regression compares existing restaurant/issuer/evidence/decision/proof rows, verifies continued baseline eligibility and confirms populated invalidation metadata blocks rollback. The read-only audit detects missing columns without running unsafe eligibility queries.

Only disposable tests received the migration. The real development/production databases and real files were not modified. Applying this code to either requires an explicitly approved, backed-up coordinated schema/code release. Normal queries require the added columns. Keep invalidation metadata during rollback; dropping it could revive stale approvals, and the migration refuses recorded invalidation history. No retrospective proof/issuer approvals, synthetic production data, paid service, Phase 5 work, merge or deployment is included. External spending remains ₱0.

See qa.md and current-status.md for actual final gate counts and handoff. Recommend keeping PR #50 in draft until the founder pushes, corrective-head CI passes and the source/migration review is accepted. Operational launch gates remain independently closed.

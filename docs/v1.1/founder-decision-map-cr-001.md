# MAP-CR-001 — final consolidation decision

Recorded from the founder directive on 2026-12-05. This supersedes earlier MAP-01 requirements and the earlier prohibition on pushing this feature branch; it does not change evidence/geographic publication requirements or authorize merging/deployment.

- MAP-01A: shared interactive administrator Create/Edit location picker, embedded eligible public location map and external Google Maps directions. Use Leaflet already installed; preserve manual coordinates and draft-only editing. A viewport or marker is not authoritative geographic proof.
- MAP-01B: embedded route/origin geocoding, distance and ETA are intentionally deferred. Retain maintainable provider contracts, validation, safeguards and deterministic tests; keep live routing closed and hide its controls from the default public page.
- External directions use the fixed official Google Maps URL, actual eligible persisted destination, driving mode and no supplied origin. No API key or HalalSpot user geolocation collection is required.
- External spend stays ₱0. Limited local development may explicitly configure a policy-compliant no-account/no-billing tile source. Production suitability/activation remains an operational review; no accounts or billing may be created. No fake production tiles or synthetic production geographic/evidence records.
- DEP-01 remains fail-closed until an authoritative, legally usable source and actual verification adapter can be established. It must not block private draft management or a reviewable PR.
- Preserve approved DEP-02/03, qualified declaration advisory gate, separate verifier authority, MFA, private media/reports and audits. Do not execute destructive retention operations or production migrations.
- Founder authorizes logical commits, a normal push of feat/v1.1-publication-discovery-trust-maps and creation/update of a reviewable PR targeting main. Inspect GitHub CI and report actual results. No merge, force-push, history rewrite or deployment.
- Finish the existing application milestone first. Phase 5 community work is next only after review, and is not implemented in this checkpoint.

Historical stage/QA records remain valid for their timestamps. current-status.md is the authoritative current summary; the new mapping scope supersedes the earlier requirement for an embedded live route to complete the application checkpoint.

Subsequent same-session steering: after the local Git authentication check, the founder selected “Leave the final push commands for me.” Complete local verification/commits and hand off exact push/PR/CI commands; do not publish the branch or PR automatically in this session. This later instruction takes precedence over the earlier push authorization for the final handoff.

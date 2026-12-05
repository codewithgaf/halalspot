# Prepared pull request

Status: local preparation only. No push, remote PR, merge or deployment is authorized/performed. Because these commits coordinate one public eligibility policy across existing routes, review the combined diff before any live rollout.

## Title

feat: enforce evidence-based restaurant publication and Philippine discovery

## Description

Restaurants previously relied on stored publication status for public access. Public discovery, detail, photos, saving and directions now require current accepted halal evidence and current approved geographic proof for the exact restaurant scope. Expiry, overdue reassessment, issuer suspension and material identity/location changes remove eligibility at read time while preserving restaurant records, photos, Saved Places and history.

Adds private evidence submission/review, a data-driven initially closed issuer registry, separate verification/issuer permissions within existing MFA infrastructure, audited lifecycle transitions, validated server search/filters with 12-result pagination and Iligan defaults, public trust summaries/photos, staff renewal attention and private report investigation. Founder-approved intake/report policies are versioned; destructive retention execution remains an operational release gate.

Adds provider-neutral Leaflet presentation and directions contracts/UI with explicit location consent, manual origins, validated road metrics, cancellation, request limits and unavailable states. No live geographic, map, geocoding or routing adapter is installed or activated. External spending stays ₱0. Fake providers/synthetic proof are restricted to isolated tests. Vite+, ws, Laravel, Symfony and WebAuthn baseline advisories are patched with targeted compatible updates; see dependency-review.md.

Four additive migrations preserve existing records and intentionally do not backfill proof or evidence. Rollback guards refuse removing populated trust/history metadata. Deploy all public guards together only after an authorized backup/restore test and reconciliation plan. The development database has not been migrated.

## Validation

Final gates: SQLite 591 passed/20 expected skips, guarded PostgreSQL 611 passed and production-bundle Chromium 368 passed; build, PHPStan, TypeScript, Pint and frontend formatting/lint pass. npm/Composer audits report zero known advisories. See qa.md for exact assertions and verification boundaries. Full isolated SQLite and guarded PostgreSQL suites pass, including independent-session evidence locks. Existing and new Chromium tests exercise authentication/MFA, Saved Places, drafts/photos, trust/publication, reporting and deterministic maps/directions. PHPStan, TypeScript, Pint, formatting/lint and production build are required gates. No live provider, actual issuer/certificate verification or production backup/restore test is claimed.

## Release gates

Authoritative licensed geographic source and containment adapter; actual issuer accreditation/scope and certificate checks; authorized verifier appointments; qualified declaration advisory review; operational retention/hold/erasure/redaction/backup procedure; approved live provider/account/privacy/quotas and separately authorized smoke tests; representative manual/accessibility QA; authorized push and passing GitHub CI; separate rollout/deployment authorization.

## Reviewer focus

Review shared public predicates and private media access first, then permissions/MFA and lifecycle/approval lock ordering, date/scope validity, report privacy and origin handling. Check the explicit declaration distinction and ensure no configuration flag or synthetic fixture is treated as real-world verification. Historical records remain; absence of current proof restricts exposure rather than deleting data.

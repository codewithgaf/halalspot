# Backup, migration, rollout and rollback draft

No deployment, non-test migration, live data mutation or push is authorized by this checkpoint.

1. Before release, obtain approved DEP-01..04/09 decisions and run a read-only audit listing published restaurant IDs and reasons for evidence/geographic ineligibility. Review counts and owner assignments; no migration may fabricate evidence or change publication states. Preserve records, photos, slugs, taxonomies and saved relationships.
2. Back up PostgreSQL with the established encrypted backup process plus private media and approved policy configuration. Verify restoration on an isolated environment; record restore point, owner, expected downtime and retention. Never write database credentials into instructions or logs.
3. Deploy additive evidence/decision migrations before code that reads them. Apply to isolated SQLite/PostgreSQL in testing first. Do not run migrate:fresh/reset on live or development data. Existing tables/records remain intact; no evidence backfill.
4. Before policy activation, reconcile eligible records through authorized reviews, explain the intentional mandatory-evidence business-policy change, and deploy centralized visibility checks across all public surfaces together. Noncompliant records become unavailable without losing associations; do not mass-republish or delete. Release is blocked until this integration is complete.
5. Test code rollback with additive tables retained. Do not run down() on populated evidence tables: that destroys audit history. Migration rollback should explicitly refuse populated evidence/decision tables; a later approved retention/recovery process is required. Restoring older visibility code after mandatory-trust activation can re-expose noncompliant listings: use maintenance/read-only public shutdown until a safe fix is deployed, rather than reverting the trust policy accidentally.
6. Verify expiry boundaries, private file authorization, roles/MFA, affected public surfaces, provider failures and operational queues. Separately obtain production authorization. Monitor review backlog, expiry/ineligibility and provider errors without recording private evidence or origins in ordinary logs.

No production backup/restore or operational expiry/report queue verification has been performed. These remain release gates.

## Read-only reconciliation command

Run `php artisan restaurants:audit-public-eligibility` to obtain aggregate published/eligible/ineligible counts. It never writes records. If required schema is missing, it reports missing columns and eligibility_evaluated=false rather than pretending to assess records. The development audit on 2026-12-05 found one published restaurant and missing v1.1 schema; no migrations or eligibility changes were applied. An authorized operator must perform record-by-record reconciliation privately after the reviewed additive migration and before policy activation. Aggregate counts are a starting point, not an authenticity or geographic assessment.

Rollback of the geographic/lifecycle migration refuses populated locality, fingerprint, revision or history data. The candidate registry also makes ordinary down() inappropriate once populated. Retain additive tables on code rollback and preserve the mandatory trust gate. No destructive retention job exists; approved 12-month policies require their operational holds, erasure/redaction, backup expiry and responsible owner before production.

Before staff activation, review existing permission assignments and install the new certification-issuers.manage permission through the established authorized process. RolePermissionSeeder synchronizes default role grants; review its effect on any operational custom grants before using it. It does not appoint verifiers or issuer managers. HalalIssuerCandidateSeeder only adds missing pending candidates and must never be treated as current accreditation approval. Do not run the general development DatabaseSeeder against production to obtain these records. Record actual reviewer appointments and MFA enrollment separately.

## Existing local checkout upgrade

The subsequent missing-schema report authorized repair of the existing local development database. Its four pending v1.1 migrations have now been applied after a private backup; preservation and HTTP verification are recorded in qa.md. This does not authorize a production migration or release.

When updating another existing local checkout, check `php artisan migrate:status`, confirm the intended local database, take a private backup and apply the pending additive migrations with `php artisan migrate`. Apply schema updates before using new pages. Do not use `migrate:fresh`, reset, rollback or development seeding to resolve missing tables/columns in a database containing existing records. Do not bypass evidence/geographic checks to fill public listings: newly added proof/evidence tables are deliberately empty until real authorized review.

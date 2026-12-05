# Backup, migration, rollout and rollback draft

No deployment, non-test migration, live data mutation or push is authorized by this checkpoint.

1. Before release, obtain approved DEP-01..04/09 decisions and run a read-only audit listing published restaurant IDs and reasons for evidence/geographic ineligibility. Review counts and owner assignments; no migration may fabricate evidence or change publication states. Preserve records, photos, slugs, taxonomies and saved relationships.
2. Back up PostgreSQL with the established encrypted backup process plus private media and approved policy configuration. Verify restoration on an isolated environment; record restore point, owner, expected downtime and retention. Never write database credentials into instructions or logs.
3. Deploy additive evidence/decision migrations before code that reads them. Apply to isolated SQLite/PostgreSQL in testing first. Do not run migrate:fresh/reset on live or development data. Existing tables/records remain intact; no evidence backfill.
4. Before policy activation, reconcile eligible records through authorized reviews, explain the intentional mandatory-evidence business-policy change, and deploy centralized visibility checks across all public surfaces together. Noncompliant records become unavailable without losing associations; do not mass-republish or delete. Release is blocked until this integration is complete.
5. Test code rollback with additive tables retained. Do not run down() on populated evidence tables: that destroys audit history. Migration rollback should explicitly refuse populated evidence/decision tables; a later approved retention/recovery process is required. Restoring older visibility code after mandatory-trust activation can re-expose noncompliant listings: use maintenance/read-only public shutdown until a safe fix is deployed, rather than reverting the trust policy accidentally.
6. Verify expiry boundaries, private file authorization, roles/MFA, affected public surfaces, provider failures and operational queues. Separately obtain production authorization. Monitor review backlog, expiry/ineligibility and provider errors without recording private evidence or origins in ordinary logs.

No production backup/restore or operational expiry/report queue verification has been performed. These remain release gates.

# HAL-CR-002 operating and review handoff

2026-12-06, Asia/Manila. Read alongside requirements-amendment-003-hal-cr-002.md. This guide records authorized implementation and future steps; it does not authorize real migrations, installation, permission grants, evidence decisions or publication.

## Source-review integration update — 2026-12-06

The founder subsequently authorized local commits after source review, while retaining the push. The initial uncommitted handoff and proposed staging instructions below describe the earlier checkpoint. Current source-review findings, scoped verification and commit boundaries are in hal-cr-002-source-review.md. Reference-only managers now receive only reference data/history; qualified assessment fields and notes remain under qualified issuer-management authority. Real migration/installer/grant/approval and geographic prerequisites remain separately unauthorized.

## Starting state and impact

Inspected branch `feat/v1.1-publication-discovery-trust-maps`, HEAD `0286410`. UAT-F01 was uncommitted: four restaurant controllers, shared PHP/React workspace navigation, directory publication action, three restaurant pages, directory/evidence/editor regressions and operating/QA documentation. Those changes are retained, including draft-only editor navigation and busy-state protection.

Read-only development PostgreSQL inspection found **21 applied migrations**, including `2026_12_05_000004_add_verification_invalidation_metadata`, **zero issuer rows**, and Seafood Tail **ID 20, draft**. Its evidence **ID 1** references `fhcp`, has printed validity 2025-12-09 through 2026-12-09, and has an **invalidated** decision. There are **zero geographic proof rows** for ID 20. These are observed stored values, not verification of the document or a readiness approval. The earlier current-status migration statement was stale and has been corrected from actual inspection.

Why this change needs a distinct pathway: an address book of issuers cannot prove accreditation, and checking a document for consistency cannot prove authenticity or religious compliance. The implementation records exactly which review occurred. Publication is the stored lifecycle switch; evidence and geography are independently checked on every public request. A published switch does not make stale or restricted evidence acceptable.

## Architecture and migration

- `RestaurantEvidenceWorkflow` retains immutable submissions and append-only decisions. `document_accepted` is a new decision, separate from `approved`. Eight checklist confirmations, policy version, reviewer, timestamp, reason/source, immutable evidence ID/document hash and issuer epoch are recorded. Existing qualified approvals are not converted.
- `PublicRestaurantEligibility` remains the shared SQL predicate for discovery, details, photos, Saved Places and relevant public access. Its qualified branch retains active issuer/accreditation dates, reassessment and generation matching. Its administrative branch requires a named pending/active reference, a current explicit administrative acceptance, matching hash/checklist/policy/scope/dates/deadline and no certificate restriction. `EffectiveHalalStatus` supplies consistent precedence: qualified verified certification, certificate provided, accepted policy-enabled declaration, unknown.
- The issuer epoch is a numbered assessment generation. Existing suspension, deactivation, reactivation and material-scope changes advance it. Older administrative acceptances cannot revive after such changes; reference spelling edits cannot reset it. A suspended/revoked certificate reference also blocks document-only replacements and previously accepted duplicates for the same issuer/reference, including across restaurants. A genuinely different permitted document needs a separate decision. There is no administrative override for these restrictions.
- Existing restaurant/evidence/issuer row locks, latest-decision checks, current actor checks, transaction rollback, MFA and parent-scoped private downloads are reused. Both review pathways are covered by PostgreSQL competing-session lock tests.
- UAT-F01 navigation is preserved. The directory has an explicit publication action; readiness distinguishes completeness, geography, evidence state/restrictions and overall readiness. The issuer selector searches actual authorized directory records. Qualified accreditation tools remain separate and hidden from reference-only managers.
- `2026_12_06_000001_add_administrative_document_review.php` adds issuer abbreviation, review checklist JSON/document-hash columns, and the explicit decision value/check. It registers two permission definitions without role/user assignments. PostgreSQL changes the existing varchar CHECK; SQLite uses its table-rebuild mechanism while preserving data/indexes. Historical migrations are unchanged. Rollback refuses populated administrative/reference history; permission definitions are retained rather than deleting possible assignments.

The new migration was tested only in isolated databases. The real development database remains at 21 migrations and needs this new migration before normal use of the changed code. No real permission, evidence, issuer, photo, proof, report, Saved Place or lifecycle data was mutated. No dependency or external paid service was introduced. Geographic provider/contracts/conditions were not changed.

## Issuer inventory and identification sources

The previous installer contained eight keys: `idcp`, `hdip`, `minha`, `mmhcb`, `hiccip`, `prime`, `philulama`, `islah`. HAL-CR-002 adds seven: `fhcp`, `buscfi`, `maslaha`, `philcosed`, `bpcc`, `ahip`, `uczp`. The proposed installer inventory is fifteen; the observed real database inventory remains zero until separately authorized installation.

| Key       | Candidate reference name                                                      | Installer status |
| --------- | ----------------------------------------------------------------------------- | ---------------- |
| fhcp      | Fiqhi and Halal Council of the Philippines, Inc.                              | New              |
| idcp      | Islamic Da'wah Council of the Philippines                                     | Existing key     |
| hdip      | Halal Development Institute of the Philippines, Inc.                          | Existing key     |
| minha     | Mindanao Halal Authority                                                      | Existing key     |
| mmhcb     | Muslim Mindanao Halal Certification Body                                      | Existing key     |
| hiccip    | Halal International Chamber of Commerce and Industry of the Philippines, Inc. | Existing key     |
| philulama | Philippine Ulama Congress Organization, Inc.                                  | Existing key     |
| prime     | Prime Certification and Inspection Asia Pacific, Inc.                         | Existing key     |
| buscfi    | Basilan Ulama Supreme Council Foundation, Inc.                                | New              |
| maslaha   | Maslaha Halal Certification Board, Inc.                                       | New              |
| philcosed | Philippine Liguasan Marsh Conservation and Socio-Economic Development, Inc.   | New              |
| bpcc      | Bangsamoro Provincial Consultative Council, Inc.                              | New              |
| ahip      | Alliance for Halal Integrity of the Philippines, Inc.                         | New              |
| uczp      | Ulama Council of Zamboanga Peninsula                                          | New              |
| islah     | Islamic Advocate on Halal and Development                                     | Existing key     |

The [TESDA Halal Food Processing Level II competency standard](https://tesda.gov.ph/Downloadables/CS/CS%20-%20Halal%20Food%20Processing%20Level%20II.pdf), printed pages 60–61/65, identifies candidate organizations and uses aliases FIQHI, PUCOI, BUSC and BPCCI, and a Ligwasan/Liguasan spelling variant. The installer recognizes these alongside the existing HICCIP “Industries” spelling and previous names with abbreviation suffixes. It preserves a matching existing key/row and fails for conflicting multiple aliases rather than guessing which historical organization to replace. Additional issuer records are retained. Repeated installation never overwrites existing names, status, accreditation, revisions, epochs, audits or evidence relationships. Missing candidates are inserted pending with no fabricated accreditation, dates or scope.

The supplied [historical NCMF list](https://ncmf.gov.ph/wp-content/uploads/2022/08/Final-HCB.pdf), [PNA identification reference](https://www.pna.gov.ph/articles/1211901) and [secondary directory](https://musliminmanila.com/halal-certification-bodies) are investigation leads only. The first two were inaccessible through the current research tool; the secondary URL returned a guide shell, not a usable current organization list. None establishes current accreditation. Candidate spelling follows the founder's approved list where current legal naming is not independently established. NCMF and DTI-PAB are accreditation authorities in this policy, not ordinary restaurant certificate issuers, and are not installed as issuers.

## Permissions and founder appointment

No default role receives either new permission. Reference maintenance and administrative review are distinct responsibilities; appoint them explicitly only after separate approval.

| Permission                       | Meaning                                                                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `places.update`                  | Existing private restaurant management and evidence submission authority                                                                            |
| `halal-issuers.manage-reference` | Register/correct reference names and abbreviations; no status, accreditation, epoch or assessment changes                                           |
| `halal-evidence.review`          | Administrative document acceptance and document lifecycle decisions; cannot approve qualified verification or change an existing qualified approval |
| `certifications.verify`          | Existing qualified verification authority; does not automatically grant administrative acceptance                                                   |
| `certification-issuers.manage`   | Existing qualified issuer assessments; also retains reference management ability                                                                    |
| `places.publish`                 | Existing lifecycle publication authority; does not confer either review permission                                                                  |

Active administrator status and completed privileged MFA remain mandatory for HTTP workspaces. Permissions are door keys, not professional qualifications. The founder may be explicitly appointed a document reviewer without claiming competence in accreditation or religious assurance. Do not rerun the broad RolePermissionSeeder on the real database to appoint someone: it synchronizes default-role permissions and is not a user-grant procedure.

After separate approval, an authorized operator can make a specific direct grant through the existing Spatie process. Review the exact account ID/email first; do not use User::first(). An example to adapt and execute only after approval:

```php
$user = App\Models\User::whereKey(APPROVED_ACCOUNT_ID)->firstOrFail();
// Confirm exact identity, active account, administrator role and MFA enrollment first.
$user->givePermissionTo('halal-evidence.review');
// Only if separately approved for reference maintenance:
$user->givePermissionTo('halal-issuers.manage-reference');
```

This does not grant `certifications.verify` or `certification-issuers.manage`. No real grants were performed.

## Safe next steps for the founder

1. Review `git status --short`, `git diff` and new untracked files. Compare the HAL-CR-002 amendment, implementation and screenshots. Keep PR #50 unmerged and leave production/Phase 5 closed.
2. Review the QA checkpoint and source changes. ENG-TEST-001's full text was unavailable; documented risk-based verification was used, and unavailable policy details are not claimed as checked.
3. Separately approve a backed-up, coordinated development code/schema update. Inspect `php artisan migrate:status` and `php artisan migrate --pretend` first. After approval, run `php artisan migrate` against the confirmed development connection; do not reset/refresh it. The new migration adds permission names only, not user grants. The previously applied metadata migration must not be reapplied manually.
4. Separately approve reference installation. Then run `php artisan halal:install-issuer-candidates` against the confirmed development connection. It installs only candidate references. Inspect the directory count/aliases/statuses and retain existing rows. Do not run DatabaseSeeder or activate candidates.
5. Separately approve exact-account administrative-review and optional reference-maintenance grants. Use the procedure above, clear permission cache if required with `php artisan permission:cache-reset`, and sign in with MFA. Do not assign professional verification permissions merely to complete onboarding.
6. Perform the private Seafood Tail steps below. Leave real publication blocked unless an approved authoritative geographic adapter/proof and every other requirement actually pass.
7. Review/stage logical commits only after founder acceptance; recommended messages: `fix(admin): make restaurant publication navigation discoverable`, `feat(halal): add administrative certificate document review`, `docs(halal): record HAL-CR-002 policy and operating guide`. UAT-F01 and HAL-CR-002 share files: use `git add -p`/review new files and validate each staged change instead of blindly staging whole shared files. No commit/push/merge/deployment has been performed.

## Seafood Tail, ID 20 — private onboarding after the separate approvals above

1. Open the existing ID 20 record from `/admin/restaurants`; retain its identity, photos and history. Confirm it is a private draft. Verify the actual restaurant name, branch address, recognized locality and coordinates. Finish material corrections before collecting replacement evidence because later identity/location edits invalidate it again.
2. Keep evidence ID 1 and its invalidated decision intact. Do not reapprove, edit, delete or revive it. Use a new submission for the current restaurant scope.
3. In **Halal Evidence**, search the actual issuer directory by organization or abbreviation. If the printed organization is FHCP, confirm the document actually names that organization before selecting it; do not infer it only from the old stored key. An authorized reference manager may register a missing organization without accreditation details. No activation is required for the document pathway.
4. Obtain current redacted supporting documentation and complete provenance, establishment/branch coverage, issuer, reference, issuance, valid-from and printed expiry dates exactly as documented. The old stored expiry is 2026-12-09, so check actual current validity/renewal needs; do not invent a new expiry or reference. Upload the private document. Pending submission alone remains insufficient.
5. An explicitly authorized administrative reviewer opens the supporting document, checks all eight completeness/consistency criteria and records **Accept certificate documentation** with a meaningful private reason/source. Reject or request a corrected submission if incomplete or inconsistent; record known revocation/fraud appropriately. Do not select or claim qualified verification. The result, if all checks pass, is **Halal certificate provided**, with the required public disclosure once eligible.
6. Choose **Publication** or **Review publication**. Resolve missing information or evidence using authorized readiness links. Geographic verification remains a separate unresolved dependency: DEP-01 needs an approved authoritative dataset/provider adapter and genuine current proof. A Leaflet marker/manual coordinate or administrator confirmation cannot satisfy it.
7. Publish only when every actual applicable requirement is satisfied and the server accepts it. Otherwise leave the record private. This implementation does **not** establish that Seafood Tail is ready to publish.

Government accreditation competence, independent certificate authentication and substantive religious verification are outside this administrative review responsibility. Future qualified verification remains available to appropriately appointed reviewers under its original rules. Self-declaration acceptance stays disabled pending qualified advisory review. No operational launch or professional assurance is implied by passing synthetic tests.

## Verification and remaining limits

See qa.md for exact commands and all corrections: combined SQLite 651 pass/21 expected skips, PostgreSQL 672 pass, Chromium 379 pass; after the final malformed-name validation guard, focused SQLite 52 pass/1 skip and PostgreSQL 53 pass. Static checks and production build pass. The full counts precede the last narrow guard; passing whole suites were not repeated. Screenshots are linked in screenshots/README.md. No remote CI result is claimed for uncommitted work.

Candidate references are identification leads, not verified current legal identities/accreditation. Administrative reviewers must actually read the document and resolve concerns; checklist attestations are not automatic authentication. Structured issuer restrictions and certificate suspension/revocation are enforced; the app does not infer fraud from free-text reports or automatically adjudicate an unreviewed allegation. Geographic onboarding remains blocked on DEP-01. Full human screen-reader/WCAG acceptance and production release/backup/retention procedures remain operational work. All real migration, installation, appointments, approvals and publication require the separate authorizations described above.

## Changed-file inventory for review

This working-tree inventory includes preserved uncommitted UAT-F01 changes, HAL-CR-002 implementation/tests and the six actual fictional screenshots. It is not a commit history. The main architecture groups are the existing workflow/eligibility services, policies/requests/controllers, one additive migration/reference installer, shared navigation/evidence/issuer/public UI, regressions and versioned policy/operating documentation.

```text
.env.example
app/Console/Commands/AuditRestaurantEligibility.php
app/Http/Controllers/Admin/EvidenceAttentionController.php
app/Http/Controllers/Admin/HalalIssuerController.php
app/Http/Controllers/Admin/RestaurantDirectoryController.php
app/Http/Controllers/Admin/RestaurantDraftController.php
app/Http/Controllers/Admin/RestaurantEvidenceController.php
app/Http/Controllers/Admin/RestaurantLifecycleController.php
app/Http/Controllers/PublicPlaceController.php
app/Http/Requests/Admin/ManageHalalIssuerRequest.php
app/Http/Requests/Admin/ReviewRestaurantEvidenceRequest.php
app/Http/Requests/Public/RestaurantSearchRequest.php
app/Models/RestaurantHalalDecision.php
app/Policies/HalalIssuerPolicy.php
app/Policies/PlacePolicy.php
app/Services/Halal/EffectiveHalalStatus.php
app/Services/Halal/IssuerRegistry.php
app/Services/Halal/RestaurantEvidenceWorkflow.php
app/Services/Places/PublicRestaurantEligibility.php
app/Services/Places/PublicationReadiness.php
app/Services/Places/RestaurantDiscovery.php
app/Support/HalalIssuerCandidates.php
app/Support/RestaurantWorkspaceNavigation.php
config/halal.php
database/migrations/2026_12_06_000001_add_administrative_document_review.php
database/seeders/HalalIssuerCandidateSeeder.php
database/seeders/RolePermissionSeeder.php
docs/v1.1/current-status.md
docs/v1.1/discovery-and-information.md
docs/v1.1/evidence-lifecycle-and-reporting.md
docs/v1.1/evidence-sop-draft.md
docs/v1.1/founder-operations-and-qa.md
docs/v1.1/hal-cr-002-operations.md
docs/v1.1/implementation-tracker.md
docs/v1.1/issuer-investigation.md
docs/v1.1/permission-matrix.md
docs/v1.1/publication-architecture.md
docs/v1.1/qa.md
docs/v1.1/requirements-amendment-003-hal-cr-002.md
docs/v1.1/hal-cr-002-source-review.md
docs/v1.1/screenshots/README.md
docs/v1.1/screenshots/hal-cr-002-administrative-review-mobile-dark.png
docs/v1.1/screenshots/hal-cr-002-discovery-desktop-dark.png
docs/v1.1/screenshots/hal-cr-002-document-submission-mobile-dark.png
docs/v1.1/screenshots/hal-cr-002-public-profile-desktop-light.png
docs/v1.1/screenshots/hal-cr-002-public-profile-mobile-dark.png
docs/v1.1/screenshots/hal-cr-002-publication-readiness-mobile-dark.png
resources/js/components/admin/restaurants/evidence-review.tsx
resources/js/components/admin/restaurants/evidence-submission.tsx
resources/js/components/admin/restaurants/issuer-reference-form.tsx
resources/js/components/admin/restaurants/issuer-selector.tsx
resources/js/components/admin/restaurants/restaurant-cards.tsx
resources/js/components/admin/restaurants/restaurant-halal-status.tsx
resources/js/components/admin/restaurants/restaurant-publication-action.tsx
resources/js/components/admin/restaurants/restaurant-table.tsx
resources/js/components/admin/restaurants/restaurant-workspace-navigation.tsx
resources/js/components/admin/restaurants/types.ts
resources/js/components/halalspot/discovery-filters.tsx
resources/js/components/halalspot/halal-classification.tsx
resources/js/components/halalspot/restaurant-card.tsx
resources/js/pages/about.tsx
resources/js/pages/admin/halal-issuers/index.tsx
resources/js/pages/admin/halal-reports/attention.tsx
resources/js/pages/admin/restaurants/edit.tsx
resources/js/pages/admin/restaurants/evidence.tsx
resources/js/pages/admin/restaurants/publication.tsx
resources/js/pages/restaurants/show.tsx
resources/js/types/halalspot/discovery.ts
resources/js/types/halalspot/place-detail.ts
resources/js/types/halalspot/public-place.ts
resources/js/types/halalspot/restaurant-filters.ts
routes/console.php
routes/web.php
tests/Feature/Admin/HalCr002DocumentReviewTest.php
tests/Feature/Admin/HalalIssuerRegistryTest.php
tests/Feature/Admin/RestaurantDirectoryTest.php
tests/Feature/RestaurantEvidenceConcurrencyTest.php
tests/Feature/RolePermissionSeederTest.php
tests/browser/admin-restaurant-directory.spec.ts
tests/browser/halal-evidence-integration.spec.ts
tests/browser/restaurant-edit-workflow.spec.ts
tests/browser/support/halal-evidence.php
```

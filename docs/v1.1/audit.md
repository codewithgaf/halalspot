# Stage 0 audit and engineering assessment

## Existing implementation and gaps

Laravel 13.40.0, inertia-laravel 3.7.0 and spatie/laravel-permission 8.5.0 are pinned by composer.lock. React 19, Inertia React 3, TypeScript 5, Tailwind 4, Vite Plus, Pest 5 and Playwright use the existing lockfiles; PHP 8.4.27 and Node 22.22.2 were available. No new dependencies are necessary for private evidence management.

Reusable code: Place restaurant scope and draft-default publication fields; draft-only transactional editing/photo controls; private local filesystem with FILESYSTEM_LOCAL_ROOT isolation; policy authorization; Fortify TOTP and enrollment-bound MFA middleware; Spatie permissions; existing responsive AdminLayout, form/error components and dialogs; category/cuisine associations; PSGC directory and locality autocomplete; Saved Places and real-MFA browser fixtures.

Already complete: auth/accounts/profiles/avatars, account suspension, private Saved Places, admin directory/create/edit, optional classifications, private photo upload/recovery/removal and browser media isolation. Relevant acceptance documents exist under docs/restaurant-*.md. README roadmap is stale and is not an authoritative implementation inventory.

Missing: halal evidence/decisions; public trust classification; lifecycle HTTP operations/audit; coordinate-to-locality proof; retained locality code on restaurants (creation resolves name/province then discards the code); public pagination/filters (homepage downloads all published restaurants and searches in-browser); public photo access; evidence reports; live maps/geocoding/routing. Demo restaurant components are not authoritative database data. Do not extend fake ratings/trust data into real listing behavior.

Current PublishPlace locks/reloads persisted restaurants, supports draft->published and idempotent published no-op, checks address/coordinates, and preserves timestamp on repeat calls. It has no HTTP publication route. It does not establish Philippine geography or evidence eligibility. Public controllers and Saved Places currently use published status only. PlacePolicy::view also admits published records without evidence. These must be replaced together at policy activation; the foundation alone is not release-ready.

## Authorization matrix

| Operation                                                   | Ordinary user                       | Administrator                              | Explicit verifier                                                                                              |
| ----------------------------------------------------------- | ----------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Draft create/edit/private photos                            | No                                  | Existing places.create/update + role/MFA   | Only with same management permissions                                                                          |
| Evidence submission/read                                    | No                                  | places.update + active administrator + MFA | certifications.verify permits review/read; submission still needs places.update                                |
| Approve/reject/request correction/revoke/suspend/invalidate | No                                  | No automatic authority                     | Active administrator + certifications.verify + MFA; approval additionally needs configured approved SOP/source |
| Publication                                                 | No                                  | places.publish + MFA at HTTP boundary      | Verification alone cannot publish                                                                              |
| Public evidence document                                    | No                                  | No public route                            | Authorized private attachment only                                                                             |
| Reports (future)                                            | Existing reports.create is reusable | reports.moderate                           | Separate from evidence verification                                                                            |

The certification permission exists and is deliberately assigned to no default role. Preserve this. Do not broaden roles.manage into automatic verification authority. Evidence read allows management or explicit verification, with server authorization and matching parent restaurant.

## Database and migration assessment

Place status/type/coordinate checks and one-cover constraints target PostgreSQL; SQLite is an explicitly supported test backend. New evidence and append-only decision tables should use proper FKs, bounded enums, date checks, supporting indexes and restrictive evidence/place deletion. Preserve all existing rows and associations; no evidence backfill. No development or production migration is authorized by this checkpoint. Effective trust should be derived from latest decisions, approved policy version, inclusive Manila dates and current scope; avoid a separately editable halal-status field.

## Risks and mitigations

- Certificate authenticity and issuer acceptance cannot be inferred from an upload or stale accreditation PDF: policy approval and source provenance are mandatory.
- Private declarations may contain personal data: private generated filenames, limited formats/sizes, attachment-only responses, no-store/nosniff/sandbox, no public paths or notes; intake disabled pending retention decision.
- Repeated/concurrent decisions: lock restaurant before evidence, append decision atomically, require expected latest-decision ID and rollback on audit failure.
- Branch/location changes: evidence fingerprints bind name, address, locality text, country and coordinates; reassess on material changes. Ownership changes require explicit invalidation; ownership is not currently modeled and remains a later acceptance item.
- Expiry must be computed at read time; jobs are only operational assistance.
- Public secondary paths can leak private data: stage 2 must cover homepage/detail/save/list/account/dashboard/policy/photos/maps/directions consistently.
- No live restaurant/data audit was performed. Supply a read-only reconciliation report before release and review affected records; do not mutate statuses in migrations.

## Implementation sequence and teaching note

Build the private evidence and decision foundation first. Then introduce one public eligibility query shared by publication, discovery, details, photos, Saved Places and routing. Add lifecycle operations before discovery/UI integration, then reporting and map providers. An immutable submission plus append-only decisions preserves what was reviewed; a public label is a result of those records, never a dropdown chosen by an editor.

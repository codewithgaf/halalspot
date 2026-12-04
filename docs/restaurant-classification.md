# Restaurant classification — CLS-02 / CLS-03

Classification describes restaurant cuisine and format. It does not verify halal certification or change publication eligibility. The shared `places` identity and restaurant-only PostgreSQL constraint remain intact.

## Schema and relationships

- `restaurant_categories`: BIGINT `id`, unique required `name` and `slug` (100 characters), `is_active` default true, timezone-aware timestamps.
- `cuisines`: the same reference schema.
- `restaurant_details`: non-incrementing BIGINT primary key `place_id` referencing `places.id` with cascade deletion; nullable `restaurant_category_id` with restricted deletion and a lookup index; timezone-aware timestamps.
- `restaurant_cuisine`: composite primary key `(place_id, cuisine_id)`, references details with cascade deletion and cuisine with restricted deletion, required timezone-aware `created_at`, reverse lookup index `(cuisine_id, place_id)`.

Place has one RestaurantDetail; details belong to Place and RestaurantCategory, and belong to many Cuisines. Both taxonomy models expose inverse restaurant relationships. The pivot explicitly enables only `created_at` timestamps using the installed Laravel API.

Details are optional and created lazily when a nonempty classification is saved. Existing restaurants receive no invented classification. Referenced taxonomies should be deactivated, rather than deleted. The migration reverses in dependency order and never modifies existing application tables.

## Reference installation and future deployment

After deployment approval, apply additive migrations first, then install the reference taxonomy before serving the new Create page:

```sh
php artisan migrate --force
php artisan restaurants:install-classifications --force
```

These are future deployment instructions, not commands executed against application data during this assignment. The dedicated command runs only `RestaurantClassificationSeeder`, which transactionally invokes `RestaurantCategorySeeder` and `CuisineSeeder`. It does not run the development DatabaseSeeder or create users. Stable slugs identify records; repeated seeding preserves IDs, assignments, existing names, additional reference records, and deliberate deactivation. Review taxonomy edits separately.

The `--force` option retains Laravel's normal production confirmation behavior when omitted. Deploy migrations and reference records before switching application traffic. Rollback requires reviewing dependent classification data first: reversing this milestone removes classification metadata, while preserving Places, Saved Places and photos. No application-data rollback was executed during development.

## Type boundary

RestaurantDetail model saves reject nonrestaurant parents. Supported draft mutations also check the freshly locked parent type and lifecycle. Raw SQL bypasses model guards. Before supporting additional Place types, add stronger database enforcement of the relationship between parent type and restaurant metadata (and protect parent type changes). This milestone intentionally retains the existing PostgreSQL restaurant-only constraint and adds no mosque support or speculative menu schema.

## Request and concurrency contracts

`restaurant_category_id` is optional and nullable; `cuisine_ids` is an optional ordered list of distinct integer IDs, maximum five. Unknown IDs and newly assigned inactive records produce field-specific errors. On create, omitted/null category and omitted/empty cuisines mean unclassified. On update, omitted fields preserve current assignments; explicit null category clears it, and an explicit empty cuisine array clears cuisines. Existing inactive assignments can be retained or removed, but cannot be newly assigned to another restaurant or readded after removal.

Integer identifiers accept integer values or valid integer strings for multipart compatibility. JSON booleans, floats, arrays and other malformed values are rejected explicitly; Laravel's default integer validator alone permits coercion of booleans and whole-number floats.

Multipart clients must send `cuisine_ids_present=1` whenever intentionally submitting a cuisine set: FormData otherwise omits an empty array entirely. The requests normalize a true marker with an absent array to `[]`. Without the marker, absence preserves assignments on update. An explicit malformed/null `cuisine_ids` still fails array validation. The Create UI sends this marker; the existing Edit form omits classification fields and therefore preserves them. Edit responses include selected IDs and minimal selected records with `is_active`, separately from active options.

The Form Requests enforce the contract, then `RestaurantClassification::apply` revalidates the resulting state inside the controller's Place transaction. Updates reload and lock the restaurant parent and recheck draft status. The service locks referenced category and cuisine rows before the final eligibility check, preventing concurrent taxonomy deactivation/deletion from invalidating a checked assignment before commit. Classification, restaurant fields and photo metadata commit together; newly written private photo files are removed by the existing controller exception path on failure.

Explicit cuisine updates use full-set replacement. The last successful explicit update wins; a stale form can overwrite a more recent set. Row locks serialize writes and publication conflicts but do not provide optimistic version checking or merge user intent. Omitted cuisine/category fields preserve the current database state under the parent lock. Taxonomy locks are acquired category first and cuisines in ID order.

## Deferred scope

Menu galleries, public cuisine/category filters, public menu delivery, maps, the full Edit redesign and geographic eligibility implementation remain future milestones. Public discovery and future menu delivery must enforce the approved Iligan City eligibility rules before any expansion of availability.

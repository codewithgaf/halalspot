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

## Deferred scope

Menu galleries, public cuisine/category filters, public menu delivery, maps, the full Edit redesign and geographic eligibility implementation remain future milestones. Public discovery and future menu delivery must enforce the approved Iligan City eligibility rules before any expansion of availability.

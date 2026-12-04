<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use LogicException;

#[Fillable(['restaurant_category_id'])]
class RestaurantDetail extends Model
{
    protected $primaryKey = 'place_id';

    public $incrementing = false;

    protected static function booted(): void
    {
        static::saving(function (RestaurantDetail $detail): void {
            if ($detail->place?->place_type !== Place::TYPE_RESTAURANT) {
                throw new LogicException('Classification requires a restaurant Place.');
            }
        });
    }

    /** @return BelongsTo<Place, $this> */
    public function place(): BelongsTo
    {
        return $this->belongsTo(Place::class, 'place_id');
    }

    /** @return BelongsTo<RestaurantCategory, $this> */
    public function category(): BelongsTo
    {
        return $this->belongsTo(RestaurantCategory::class, 'restaurant_category_id');
    }

    /** @return BelongsToMany<Cuisine, $this> */
    public function cuisines(): BelongsToMany
    {
        return $this->belongsToMany(Cuisine::class, 'restaurant_cuisine', 'place_id', 'cuisine_id', 'place_id', 'id')
            ->withTimestamps('created_at', false);
    }
}

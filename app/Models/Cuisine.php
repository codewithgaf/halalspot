<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['name', 'slug', 'is_active'])]
class Cuisine extends Model
{
    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /** @return BelongsToMany<RestaurantDetail, $this> */
    public function restaurants(): BelongsToMany
    {
        return $this->belongsToMany(RestaurantDetail::class, 'restaurant_cuisine', 'cuisine_id', 'place_id', 'id', 'place_id')
            ->withTimestamps('created_at', false);
    }
}

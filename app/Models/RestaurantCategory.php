<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'slug', 'is_active'])]
class RestaurantCategory extends Model
{
    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    /** @return HasMany<RestaurantDetail, $this> */
    public function restaurants(): HasMany
    {
        return $this->hasMany(RestaurantDetail::class, 'restaurant_category_id');
    }
}

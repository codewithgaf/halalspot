<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable([
    'name',
    'slug',
    'description',
    'address',
    'city',
    'province',
    'country_code',
    'latitude',
    'longitude',
    'image_path',
])]
class Place extends Model
{
    public const TYPE_RESTAURANT = 'restaurant';

    protected $attributes = [
        'publication_status' => 'draft',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'published_at' => 'immutable_datetime',
        ];
    }

    /**
     * Restrict a query to restaurant places.
     *
     * @param  Builder<Place>  $query
     */
    public function scopeRestaurants(Builder $query): void
    {
        $query->where(
            'place_type',
            self::TYPE_RESTAURANT
        );
    }

    /**
     * Users who saved this place.
     *
     * @return BelongsToMany<User, $this>
     */
    public function savedByUsers(): BelongsToMany
    {
        return $this->belongsToMany(
            User::class,
            'saved_places',
            'place_id',
            'user_id'
        )->withTimestamps();
    }
}

<?php

namespace App\Models;

use App\Services\Halal\EvidenceScope;
use App\Services\Places\PublicRestaurantEligibility;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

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
        'country_code' => 'PH',
        'lifecycle_revision' => 0,
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'published_at' => 'immutable_datetime',
            'lifecycle_revision' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (Place $place): void {
            $place->trust_scope_fingerprint = app(EvidenceScope::class)->fingerprint($place);
        });
    }

    /** @param Builder<Place> $query */
    public function scopePubliclyEligible(Builder $query): void
    {
        app(PublicRestaurantEligibility::class)->apply($query);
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

    /**
     * Place Photo
     *
     * @return HasMany<PlacePhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(PlacePhoto::class)
            ->orderBy('position');
    }

    /** @return HasMany<RestaurantHalalEvidence, $this> */
    public function halalEvidence(): HasMany
    {
        return $this->hasMany(RestaurantHalalEvidence::class);
    }

    /** @return HasOne<RestaurantDetail, $this> */
    public function restaurantDetail(): HasOne
    {
        return $this->hasOne(RestaurantDetail::class, 'place_id');
    }
}

<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Guarded;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use LogicException;

/**
 * @property CarbonImmutable $valid_from
 * @property CarbonImmutable $valid_until
 * @property CarbonImmutable|null $declared_on
 * @property CarbonImmutable $submitted_at
 */
#[Guarded(['*'])]
#[Hidden(['document_path', 'document_sha256', 'declarant_name', 'declarant_capacity', 'declaration_details', 'source'])]
class RestaurantHalalEvidence extends Model
{
    public $timestamps = false;

    protected $table = 'restaurant_halal_evidence';

    protected function casts(): array
    {
        return [
            'declaration_details' => 'array',
            'valid_from' => 'immutable_date',
            'valid_until' => 'immutable_date',
            'declared_on' => 'immutable_date',
            'submitted_at' => 'immutable_datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Submit replacement evidence instead of overwriting history.'));
        static::deleting(fn () => throw new LogicException('Evidence deletion requires an approved retention process.'));
    }

    /** @return BelongsTo<Place, $this> */
    public function place(): BelongsTo
    {
        return $this->belongsTo(Place::class);
    }

    /** @return BelongsTo<HalalIssuer, $this> */
    public function issuer(): BelongsTo
    {
        return $this->belongsTo(HalalIssuer::class, 'issuer_key', 'key');
    }

    /** @return HasMany<RestaurantHalalDecision, $this> */
    public function decisions(): HasMany
    {
        return $this->hasMany(RestaurantHalalDecision::class, 'evidence_id')->orderBy('id');
    }

    /** @return HasOne<RestaurantHalalDecision, $this> */
    public function latestDecision(): HasOne
    {
        return $this->hasOne(RestaurantHalalDecision::class, 'evidence_id')->latestOfMany();
    }
}

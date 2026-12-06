<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Guarded;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/**
 * @property CarbonImmutable $decided_at
 */
#[Guarded(['*'])]
#[Hidden(['reason', 'source_reference'])]
class RestaurantHalalDecision extends Model
{
    public const DOCUMENT_CHECKS = ['document_readable', 'issuer_identified', 'reference_matches', 'scope_confirmed', 'dates_match', 'current_validity_confirmed', 'provenance_confirmed', 'no_material_concerns'];

    public $timestamps = false;

    protected function casts(): array
    {
        return ['decided_at' => 'immutable_datetime', 'issuer_verification_epoch' => 'integer', 'review_checks' => 'array'];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Evidence decisions are append-only.'));
        static::deleting(fn () => throw new LogicException('Evidence decisions are append-only.'));
    }

    /** @return BelongsTo<RestaurantHalalEvidence, $this> */
    public function evidence(): BelongsTo
    {
        return $this->belongsTo(RestaurantHalalEvidence::class, 'evidence_id');
    }
}

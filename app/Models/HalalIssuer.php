<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Guarded;
use Illuminate\Database\Eloquent\Model;

#[Guarded(['*'])]
class HalalIssuer extends Model
{
    protected function casts(): array
    {
        return ['revision' => 'integer', 'verification_epoch' => 'integer'];
    }

    public function isCurrentlyEligible(): bool
    {
        $today = now('Asia/Manila')->toDateString();

        return $this->status === 'active'
            && $this->valid_from !== null && $this->valid_from <= $today
            && $this->valid_until !== null && $this->valid_until >= $today
            && $this->reassess_by !== null && $this->reassess_by >= $today;
    }
}

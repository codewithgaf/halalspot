<?php

namespace Database\Seeders;

use App\Support\HalalIssuerCandidates;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class HalalIssuerCandidateSeeder extends Seeder
{
    public function run(): void
    {
        DB::transaction(function (): void {
            $existing = DB::table('halal_issuers')->get(['key', 'name', 'abbreviation']);
            foreach (HalalIssuerCandidates::all() as $key => $candidate) {
                $matches = $existing->filter(fn ($issuer) => $issuer->key === $key
                    || HalalIssuerCandidates::candidateKey($issuer->key) === $key
                    || HalalIssuerCandidates::candidateKey($issuer->name) === $key
                    || ($issuer->abbreviation && HalalIssuerCandidates::candidateKey($issuer->abbreviation) === $key));
                if ($matches->count() > 1) {
                    throw new RuntimeException('Conflicting issuer aliases for '.$key.'; reconcile manually without rewriting history.');
                }
                if ($matches->isNotEmpty()) {
                    continue; // Preserve existing key, fields, epochs, audits and relationships.
                }
                DB::table('halal_issuers')->insertOrIgnore([
                    'key' => $key, 'name' => $candidate['name'], 'abbreviation' => $candidate['abbreviation'],
                    'status' => 'pending', 'revision' => 0,
                    'created_at' => now('UTC'), 'updated_at' => now('UTC'),
                ]);
            }
        });
    }
}

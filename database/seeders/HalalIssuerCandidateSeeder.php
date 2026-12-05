<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class HalalIssuerCandidateSeeder extends Seeder
{
    public function run(): void
    {
        // Founder-nominated candidates only; never activate or overwrite assessments.
        foreach ([
            'idcp' => "Islamic Da'wah Council of the Philippines (IDCP)",
            'hdip' => 'Halal Development Institute of the Philippines (HDIP)',
            'minha' => 'Mindanao Halal Authority (MinHA)',
            'mmhcb' => 'Muslim Mindanao Halal Certification Board (MMHCB)',
            'hiccip' => 'Halal International Chamber of Commerce and Industries of the Philippines (HICCIP)',
            'prime' => 'Prime Certification and Inspection Asia Pacific',
            'philulama' => 'Philippine Ulama Congress Organization (PHILULAMA)',
            'islah' => 'Islamic Advocate on Halal and Development (ISLAH)',
        ] as $key => $name) {
            DB::table('halal_issuers')->insertOrIgnore([
                'key' => $key, 'name' => $name, 'status' => 'pending', 'revision' => 0,
                'created_at' => now('UTC'), 'updated_at' => now('UTC'),
            ]);
        }
    }
}

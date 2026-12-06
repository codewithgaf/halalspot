<?php

namespace App\Support;

use Illuminate\Support\Str;

class HalalIssuerCandidates
{
    /** @return array<string, array{name: string, abbreviation: string, aliases: list<string>}> */
    public static function all(): array
    {
        return [
            'fhcp' => ['name' => 'Fiqhi and Halal Council of the Philippines, Inc.', 'abbreviation' => 'FHCP', 'aliases' => ['fiqhi']],
            'idcp' => ['name' => "Islamic Da'wah Council of the Philippines", 'abbreviation' => 'IDCP', 'aliases' => ['Islamic Da’wah Council of the Phils., Inc.']],
            'hdip' => ['name' => 'Halal Development Institute of the Philippines, Inc.', 'abbreviation' => 'HDIP', 'aliases' => []],
            'minha' => ['name' => 'Mindanao Halal Authority', 'abbreviation' => 'MinHA', 'aliases' => []],
            'mmhcb' => ['name' => 'Muslim Mindanao Halal Certification Body', 'abbreviation' => 'MMHCB', 'aliases' => []],
            'hiccip' => ['name' => 'Halal International Chamber of Commerce and Industry of the Philippines, Inc.', 'abbreviation' => 'HICCIP', 'aliases' => ['Halal International Chamber of Commerce and Industries of the Philippines']],
            'philulama' => ['name' => 'Philippine Ulama Congress Organization, Inc.', 'abbreviation' => 'PHILULAMA', 'aliases' => ['pucoi']],
            'prime' => ['name' => 'Prime Certification and Inspection Asia Pacific, Inc.', 'abbreviation' => 'PRIME', 'aliases' => []],
            'buscfi' => ['name' => 'Basilan Ulama Supreme Council Foundation, Inc.', 'abbreviation' => 'BUSCFI', 'aliases' => ['busc']],
            'maslaha' => ['name' => 'Maslaha Halal Certification Board, Inc.', 'abbreviation' => 'MASLAHA', 'aliases' => []],
            'philcosed' => ['name' => 'Philippine Liguasan Marsh Conservation and Socio-Economic Development, Inc.', 'abbreviation' => 'PHILCOSED', 'aliases' => ['Philippine Ligwasan Marsh Conservation and Socio-Economic Development, Inc.']],
            'bpcc' => ['name' => 'Bangsamoro Provincial Consultative Council, Inc.', 'abbreviation' => 'BPCC', 'aliases' => ['bpcci']],
            'ahip' => ['name' => 'Alliance for Halal Integrity of the Philippines, Inc.', 'abbreviation' => 'AHIP', 'aliases' => []],
            'uczp' => ['name' => 'Ulama Council of Zamboanga Peninsula', 'abbreviation' => 'UCZP', 'aliases' => []],
            'islah' => ['name' => 'Islamic Advocate on Halal and Development', 'abbreviation' => 'ISLAH', 'aliases' => []],
        ];
    }

    public static function identity(string $value): string
    {
        $value = preg_replace('/\([^)]*\)|\binc\.?\s*$/i', '', $value) ?? $value;

        return Str::lower(preg_replace('/[^a-z0-9]/i', '', Str::ascii($value)) ?? $value);
    }

    public static function candidateKey(string $value): ?string
    {
        $identity = self::identity($value);
        foreach (self::all() as $key => $candidate) {
            foreach ([$key, $candidate['name'], $candidate['abbreviation'], ...$candidate['aliases']] as $alias) {
                if (self::identity($alias) === $identity) {
                    return $key;
                }
            }
        }

        return null;
    }
}

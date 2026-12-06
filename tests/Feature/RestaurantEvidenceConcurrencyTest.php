<?php

use App\Models\HalalIssuer;
use App\Models\Place;
use App\Models\RestaurantHalalDecision;
use App\Models\RestaurantHalalEvidence;
use App\Models\User;
use App\Services\Halal\EvidenceScope;
use App\Services\Halal\RestaurantEvidenceWorkflow;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\PermissionRegistrar;

it('holds restaurant submission and issuer locks through approval across independent PostgreSQL sessions', function (string $reviewDecision) {
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Requires independent PostgreSQL sessions.');
    }
    $original = DB::getDefaultConnection();
    foreach (['evidence_a', 'evidence_b'] as $name) {
        config()->set('database.connections.'.$name, config('database.connections.pgsql'));
    }
    $a = DB::connection('evidence_a');
    $b = DB::connection('evidence_b');
    $token = bin2hex(random_bytes(8));
    $roleIds = $permissionIds = [];
    $snapshotTaken = false;
    try {
        foreach ([$a, $b] as $connection) {
            $identity = $connection->selectOne('SELECT current_database() AS database, current_user AS username');
            expect($identity->database)->toBe('halalspot_testing_clean')->and($identity->username)->toBe('halalspot_testing_user');
        }
        DB::setDefaultConnection('evidence_a');
        $roleIds = $a->table('roles')->pluck('id')->all();
        $permissionIds = $a->table('permissions')->pluck('id')->all();
        $snapshotTaken = true;
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        (new RolePermissionSeeder)->run();
        $user = User::factory()->create(['email' => 'locks-'.$token.'@example.test']);
        $user->assignRole('administrator');
        $user->givePermissionTo($reviewDecision === 'approved' ? 'certifications.verify' : 'halal-evidence.review');
        $place = Place::create(['name' => 'Synthetic concurrent kitchen', 'slug' => 'locks-'.$token, 'city' => 'City of Iligan']);
        $issuer = new HalalIssuer;
        $issuer->forceFill([
            'key' => 'locks-'.$token, 'name' => 'Synthetic concurrent issuer', 'status' => 'active',
            'accreditation_reference' => 'SYNTHETIC-ONLY', 'accreditation_source' => 'https://ncmf.gov.ph/fixture-only',
            'verification_source' => 'Synthetic source', 'certification_scope' => 'Synthetic whole establishment scope',
            'valid_from' => now()->subDay()->toDateString(), 'valid_until' => now()->addYear()->toDateString(),
            'verified_on' => now('Asia/Manila')->toDateString(), 'reassess_by' => now('Asia/Manila')->addDays(179)->toDateString(),
        ])->save();
        $evidence = new RestaurantHalalEvidence;
        $evidence->forceFill([
            'place_id' => $place->id, 'submitted_by' => $user->id, 'kind' => 'certification', 'source' => 'Synthetic evidence fixture source',
            'issuer_key' => $issuer->key, 'certificate_reference' => 'SYNTHETIC-ONLY', 'issued_on' => now()->subDay()->toDateString(),
            'branch_scope' => 'Synthetic fixture branch scope', 'valid_from' => now()->subDay()->toDateString(), 'valid_until' => now()->addMonth()->toDateString(),
            'scope_fingerprint' => app(EvidenceScope::class)->fingerprint($place), 'document_path' => 'not-created/concurrency-fixture.pdf',
            'document_mime' => 'application/pdf', 'document_size' => 100, 'document_sha256' => str_repeat('0', 64),
            'intake_policy_version' => 'fixture-only', 'submitted_at' => now('UTC'),
        ])->save();
        $a->beginTransaction();
        $decision = app(RestaurantEvidenceWorkflow::class)->decide($user, $place, $evidence, [
            ...($reviewDecision === 'document_accepted' ? array_fill_keys(RestaurantHalalDecision::DOCUMENT_CHECKS, true) : []),
            'decision' => $reviewDecision, 'reason' => 'Synthetic source verification completed in isolated concurrent test.',
            'source_reference' => 'Synthetic test-only source reference', 'expected_decision_id' => null,
            'scope_confirmed' => true, 'provenance_confirmed' => true, 'current_validity_confirmed' => true,
        ]);
        $b->statement("SET lock_timeout = '300ms'");
        foreach ([['places', $place->id], ['restaurant_halal_evidence', $evidence->id], ['halal_issuers', $issuer->id]] as [$table, $id]) {
            try {
                $b->table($table)->where('id', $id)->lockForUpdate()->first();
                $this->fail('Competing invalidation must wait for the approval transaction.');
            } catch (QueryException $exception) {
                expect($exception->getCode())->toBe('55P03');
            }
        }
        $a->commit();
        expect($b->table('restaurant_halal_decisions')->where('id', $decision->id)->value('decision'))->toBe($reviewDecision);
    } finally {
        DB::setDefaultConnection($original);
        try {
            if ($a->transactionLevel() > 0) {
                $a->rollBack();
            }
            if (isset($evidence)) {
                $a->table('restaurant_halal_decisions')->where('evidence_id', $evidence->id)->delete();
                $a->table('restaurant_halal_evidence')->where('id', $evidence->id)->delete();
            }
            if (isset($place)) {
                $a->table('places')->where('id', $place->id)->delete();
            }
            if (isset($issuer)) {
                $a->table('halal_issuers')->where('id', $issuer->id)->delete();
            }
            if (isset($user)) {
                $a->table('model_has_roles')->where('model_id', $user->id)->where('model_type', User::class)->delete();
                $a->table('model_has_permissions')->where('model_id', $user->id)->where('model_type', User::class)->delete();
                $a->table('users')->where('id', $user->id)->delete();
            }
            if ($snapshotTaken) {
                $a->table('roles')->whereNotIn('id', $roleIds)->delete();
                $a->table('permissions')->whereNotIn('id', $permissionIds)->delete();
            }
            app(PermissionRegistrar::class)->forgetCachedPermissions();
        } finally {
            DB::purge('evidence_a');
            DB::purge('evidence_b');
        }
    }
})->with(['qualified approval' => 'approved', 'administrative acceptance' => 'document_accepted']);

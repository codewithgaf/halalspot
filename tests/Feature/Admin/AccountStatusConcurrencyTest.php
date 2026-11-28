<?php

use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

it('uses the isolated PostgreSQL database for concurrency tests', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Concurrency tests require PostgreSQL.'
        );
    }

    $identity = DB::selectOne(
        'SELECT current_database() AS database, current_user AS username'
    );

    expect($identity->database)
        ->toBe('halalspot_testing_clean');

    expect($identity->username)
        ->toBe('halalspot_testing_user');
});

it('creates two independent PostgreSQL sessions', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Concurrency tests require PostgreSQL.'
        );
    }

    $configuration = config('database.connections.pgsql');

    config([
        'database.connections.concurrency_a' => $configuration,
        'database.connections.concurrency_b' => $configuration,
    ]);

    try {
        $connectionA = DB::connection('concurrency_a');
        $connectionB = DB::connection('concurrency_b');

        $identityA = $connectionA->selectOne(
            'SELECT pg_backend_pid() AS pid,
                    current_database() AS database,
                    current_user AS username'
        );

        $identityB = $connectionB->selectOne(
            'SELECT pg_backend_pid() AS pid,
                    current_database() AS database,
                    current_user AS username'
        );

        // Each session must connect to the approved test database.
        expect($identityA->database)
            ->toBe('halalspot_testing_clean');

        expect($identityB->database)
            ->toBe('halalspot_testing_clean');

        expect($identityA->username)
            ->toBe('halalspot_testing_user');

        expect($identityB->username)
            ->toBe('halalspot_testing_user');

        // The sessions must be genuinely independent.
        expect($identityA->pid)
            ->not->toBe($identityB->pid);
    } finally {
        DB::purge('concurrency_a');
        DB::purge('concurrency_b');
    }
});

it('prevents another session from locking an account row', function () {
    if (DB::getDriverName() !== 'pgsql') {
        test()->markTestSkipped(
            'Concurrency tests require PostgreSQL.'
        );
    }

    $configuration = config('database.connections.pgsql');

    config([
        'database.connections.concurrency_a' => $configuration,
        'database.connections.concurrency_b' => $configuration,
    ]);

    $connectionA = DB::connection('concurrency_a');
    $connectionB = DB::connection('concurrency_b');

    try {
        // Confirm both connections use the isolated test database.
        foreach ([$connectionA, $connectionB] as $connection) {
            $identity = $connection->selectOne(
                'SELECT current_database() AS database,
                        current_user AS username'
            );

            expect($identity->database)
                ->toBe('halalspot_testing_clean');

            expect($identity->username)
                ->toBe('halalspot_testing_user');
        }

        // Create a test account using Connection A.
        $accountId = $connectionA->table('users')->insertGetId([
            'name' => 'Concurrency Test User',
            'email' => 'concurrency-test@example.invalid',
            'password' => bcrypt('temporary-test-password'),
            'account_status' => 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Start a transaction and lock that account.
        $connectionA->beginTransaction();

        $connectionA->table('users')
            ->where('id', $accountId)
            ->lockForUpdate()
            ->first();

        // Limit how long Connection B can wait.
        $connectionB->statement("SET lock_timeout = '500ms'");

        // PostgreSQL should reject the competing lock attempt.
        try {
            $connectionB->table('users')
                ->where('id', $accountId)
                ->lockForUpdate()
                ->first();

            test()->fail(
                'Expected PostgreSQL to reject the competing row lock.'
            );
        } catch (QueryException $exception) {
            expect($exception->getCode())->toBe('55P03');

            expect($exception->getMessage())
                ->toContain('lock timeout');
        }

        // Release Connection A's lock.
        $connectionA->commit();

        // Connection B can now acquire the row lock.
        $account = $connectionB->table('users')
            ->where('id', $accountId)
            ->lockForUpdate()
            ->first();

        expect($account)->not->toBeNull();
        expect($account->account_status)->toBe('active');
    } finally {
        try {
            // Release open transactions.
            if ($connectionA->transactionLevel() > 0) {
                $connectionA->rollBack();
            }

            if ($connectionB->transactionLevel() > 0) {
                $connectionB->rollBack();
            }

            // Delete only the fixture created by this test.
            if (isset($accountId)) {
                $connectionA->table('users')
                    ->where('id', $accountId)
                    ->delete();

                expect(
                    $connectionA->table('users')
                        ->where('id', $accountId)
                        ->count()
                )->toBe(0);
            }
        } finally {
            // Always attempt to disconnect the temporary sessions.
            DB::purge('concurrency_a');
            DB::purge('concurrency_b');
        }
    }
});

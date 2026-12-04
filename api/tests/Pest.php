<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
| Feature tests extend the Laravel TestCase and reset the database per test.
| Tests default to SQLite in-memory (phpunit.xml). To run on PostgreSQL set
| DB_CONNECTION=pgsql (plus DB_HOST, DB_DATABASE, ...) in the environment; CI does this.
*/
pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

<?php

declare(strict_types=1);

use RedEMC\Security\RateLimiter;

$limiter = new RateLimiter($runtime);
$pdo->exec('TRUNCATE TABLE rate_limits');
foreach ([1, 2, 3] as $attempt) {
    check($limiter->retryAfter('test:GET:client-one', 3, 60, 1000) === 0, 'Allowed atomic increment ' . $attempt);
}
check($limiter->retryAfter('test:GET:client-one', 3, 60, 1000) === 60, 'Exhausted quota returns wait time');
check((new RateLimiter($pdo))->retryAfter('test:GET:client-one', 3, 60, 1001) === 59, 'Separate instance shares state');
check($limiter->retryAfter('test:POST:client-one', 3, 60, 1001) === 0, 'Methods have independent buckets');
check($limiter->retryAfter('test:GET:client-two', 3, 60, 1001) === 0, 'Clients have independent buckets');
check($limiter->retryAfter('test:GET:client-one', 3, 60, 1060) === 0, 'Expiration permits a fresh window');
check($limiter->retryAfter('test:GET:client-one', 3, 60, 1061) === 0, 'Fresh window increment persists');
check($pdo->query('SELECT bucket FROM rate_limits LIMIT 1')->fetchColumn() === hash('sha256', 'test:GET:client-one'),
    'Client key is stored as a digest');
foreach ([[0, 60], [10001, 60], [3, 0], [3, 3601]] as [$limit, $window]) {
    try {
        $limiter->retryAfter('invalid', $limit, $window, 1000);
        check(false, 'Invalid counter policy rejected');
    } catch (InvalidArgumentException) {
        check(true, 'Invalid counter policy rejected');
    }
}
$pdo->exec('TRUNCATE TABLE rate_limits');
$expired = $pdo->prepare('INSERT INTO rate_limits (bucket, hits, reset_at) VALUES (?, 1, 500)');
for ($i = 0; $i < 110; $i++) {
    $expired->execute([hash('sha256', 'expired-' . $i)]);
}
$limiter->retryAfter('active', 3, 60, 1000);
check((int) $pdo->query('SELECT COUNT(*) FROM rate_limits WHERE reset_at = 500')->fetchColumn() === 10,
    'Cleanup deletes at most 100 expired rows per request');
$limiter->retryAfter('active', 3, 60, 1000);
check((int) $pdo->query('SELECT COUNT(*) FROM rate_limits')->fetchColumn() === 1, 'Cleanup preserves active buckets');
$pdo->exec('TRUNCATE TABLE rate_limits');

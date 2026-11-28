<?php

declare(strict_types=1);

use RedEMC\Security\RateLimitPolicy;

$originalReads = getenv('RATE_LIMIT_GET');
$originalWrites = getenv('RATE_LIMIT_POST');
try {
    putenv('RATE_LIMIT_GET');
    putenv('RATE_LIMIT_POST');
    $policy = RateLimitPolicy::fromEnvironment();
    check($policy->forMethod('GET') === 120, 'Default read quota');
    check($policy->forMethod('POST') === 30, 'Default write quota');
    check($policy->forMethod('DELETE') === null, 'Unsupported methods keep their own HTTP contract');
    putenv('RATE_LIMIT_GET=9');
    putenv('RATE_LIMIT_POST=4');
    $policy = RateLimitPolicy::fromEnvironment();
    check($policy->forMethod('GET') === 9 && $policy->forMethod('POST') === 4, 'Independent configured quotas');
    foreach (['0', '-1', '10001', 'abc', '1.5'] as $raw) {
        putenv('RATE_LIMIT_GET=' . $raw);
        try {
            RateLimitPolicy::fromEnvironment();
            check(false, 'Invalid read quota rejected');
        } catch (RuntimeException) {
            check(true, 'Invalid read quota rejected');
        }
    }
    putenv('RATE_LIMIT_GET=9');
    putenv('RATE_LIMIT_POST=0');
    try {
        RateLimitPolicy::fromEnvironment();
        check(false, 'Invalid write quota rejected');
    } catch (RuntimeException) {
        check(true, 'Invalid write quota rejected');
    }
} finally {
    putenv($originalReads === false ? 'RATE_LIMIT_GET' : 'RATE_LIMIT_GET=' . $originalReads);
    putenv($originalWrites === false ? 'RATE_LIMIT_POST' : 'RATE_LIMIT_POST=' . $originalWrites);
}

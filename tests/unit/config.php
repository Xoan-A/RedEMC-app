<?php

declare(strict_types=1);

use RedEMC\Config;

$config = Config::fromEnvironment();
check($config->port === 3306, 'Configured MySQL port');
check(str_starts_with($config->appUrl, 'http'), 'Explicit application origin');

$previousPort = getenv('DB_PORT');
try {
    putenv('DB_PORT=0');
    $rejected = false;
    try {
        Config::fromEnvironment();
    } catch (RuntimeException) {
        $rejected = true;
    }
    check($rejected, 'Explicit zero database port is rejected instead of using the default');
} finally {
    putenv($previousPort === false ? 'DB_PORT' : 'DB_PORT=' . $previousPort);
}

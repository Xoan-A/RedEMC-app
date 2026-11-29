<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Database;

require dirname(__DIR__) . '/src/bootstrap.php';
if (PHP_SAPI !== 'cli') {
    exit(1);
}
try {
    $pdo = Database::connect(Config::fromEnvironment());
    $pdo->exec(file_get_contents(dirname(__DIR__) . '/database/schema.sql'));
    echo "Schema ready (existing records preserved).\n";
} catch (Throwable) {
    fwrite(STDERR, "Migration failed. Check database settings and DDL privileges.\n");
    exit(1);
}

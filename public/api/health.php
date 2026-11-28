<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Database;
use RedEMC\Http;

require dirname(__DIR__, 2) . '/src/bootstrap.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    Http::error(405, 'method_not_allowed', 'Método no permitido.');
}
try {
    $pdo = Database::connect(Config::fromEnvironment());
    $pdo->query('SELECT 1 FROM people LIMIT 1');
    $pdo->query('SELECT 1 FROM rate_limits LIMIT 1');
    Http::json(['status' => 'ok']);
} catch (Throwable) {
    Http::json(['status' => 'unavailable'], 503);
}

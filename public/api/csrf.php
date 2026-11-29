<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Http;
use RedEMC\Security\Csrf;

require dirname(__DIR__, 2) . '/src/bootstrap.php';
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    Http::error(405, 'method_not_allowed', 'Método no permitido.');
}
try {
    Http::json(['token' => Csrf::token(Config::fromEnvironment())]);
} catch (Throwable) {
    Http::error(500, 'configuration_error', 'No pudimos iniciar la sesión.');
}

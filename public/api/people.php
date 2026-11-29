<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Controller\PersonController;
use RedEMC\Database;
use RedEMC\Http;
use RedEMC\Repository\PersonRepository;
use RedEMC\Security\RateLimiter;
use RedEMC\Security\RateLimitPolicy;
use RedEMC\Service\PersonService;
use RedEMC\Validation\PersonValidator;

require dirname(__DIR__, 2) . '/src/bootstrap.php';
Http::securityHeaders();
try {
    $config = Config::fromEnvironment();
    $pdo = Database::connect($config);
    $limit = RateLimitPolicy::fromEnvironment()->forMethod($_SERVER['REQUEST_METHOD']);
    if ($limit !== null) {
        // Forwarded headers are untrusted until the deployment defines its proxies.
        $client = inet_pton($_SERVER['REMOTE_ADDR'] ?? '') ?: 'unknown';
        $key = $config->appUrl . '|people|' . $_SERVER['REQUEST_METHOD'] . '|' . $client;
        $retry = (new RateLimiter($pdo))->retryAfter($key, $limit);
        if ($retry > 0) {
            header('Retry-After: ' . $retry);
            Http::error(429, 'rate_limited', 'Se alcanzó el límite de solicitudes. Intentá nuevamente en unos instantes.');
        }
    }
    $controller = new PersonController(new PersonService(new PersonValidator(), new PersonRepository($pdo)));
    $controller->handle($_SERVER['REQUEST_METHOD'], $config);
} catch (PDOException $error) {
    // Never log exception messages: driver errors may contain contact data.
    error_log('people_api database_failure driver_code=' . (int) ($error->errorInfo[1] ?? 0));
    Http::error(503, 'database_unavailable', 'No pudimos acceder a los registros. Intentá nuevamente.');
} catch (Throwable $error) {
    error_log('people_api internal_failure type=' . get_class($error));
    Http::error(500, 'internal_error', 'No pudimos completar la solicitud. Intentá nuevamente.');
}

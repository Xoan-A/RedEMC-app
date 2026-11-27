<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Database;
use RedEMC\Http;
use RedEMC\PersonController;
use RedEMC\PersonRepository;
use RedEMC\PersonService;
use RedEMC\PersonValidator;

require dirname(__DIR__, 2) . '/src/bootstrap.php';
Http::securityHeaders();
try {
    $config = Config::fromEnvironment();
    $pdo = Database::connect($config);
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

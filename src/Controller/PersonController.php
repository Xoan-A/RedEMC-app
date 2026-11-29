<?php

declare(strict_types=1);

namespace RedEMC\Controller;

use InvalidArgumentException;
use RedEMC\Config;
use RedEMC\Exception\ConflictException;
use RedEMC\Exception\ValidationException;
use RedEMC\Http;
use RedEMC\Security\Csrf;
use RedEMC\Service\PersonService;

final readonly class PersonController
{
    public function __construct(private PersonService $service)
    {
    }

    public function handle(string $method, Config $config): never
    {
        if ($method === 'GET') {
            $this->listPeople($_GET);
        }
        if ($method !== 'POST') {
            header('Allow: GET, POST');
            Http::error(405, 'method_not_allowed', 'Método no permitido.');
        }
        $this->createPerson($config);
    }

    private function listPeople(array $query): never
    {
        $raw = $query['page'] ?? '1';
        $page = is_string($raw) && preg_match('/\A[1-9][0-9]{0,8}\z/', $raw)
            ? (int) $raw : false;
        if ($page === false || array_diff(array_keys($query), ['page']) !== []) {
            Http::error(400, 'invalid_page', 'La página solicitada no es válida.');
        }
        Http::json($this->service->list($page));
    }

    private function createPerson(Config $config): never
    {
        Csrf::verify($config);
        try {
            $input = Http::body();
            if (array_diff(array_keys($input), ['name', 'email', 'phone']) !== []) {
                throw new InvalidArgumentException('La solicitud contiene campos desconocidos.');
            }
            Http::json(['data' => $this->service->create($input)], 201);
        } catch (ConflictException $error) {
            Http::error(409, 'duplicate_data', $error->getMessage(), $error->fields);
        } catch (ValidationException $error) {
            Http::error(422, 'validation_failed', $error->getMessage(), $error->fields);
        } catch (InvalidArgumentException $error) {
            Http::error(400, 'invalid_payload', $error->getMessage());
        }
    }
}

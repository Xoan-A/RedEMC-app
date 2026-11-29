<?php

declare(strict_types=1);

namespace RedEMC\Service;

use RedEMC\Exception\ConflictException;
use RedEMC\Repository\PersonStore;
use RedEMC\Validation\PersonValidator;

final readonly class PersonService
{
    public function __construct(private PersonValidator $validator, private PersonStore $store)
    {
    }

    public function create(array $input): array
    {
        $person = $this->validator->validate($input);
        $conflicts = $this->store->conflicts($person);
        if ($conflicts !== []) {
            throw new ConflictException($conflicts);
        }
        return $this->store->create($person);
    }

    public function list(int $page): array
    {
        return $this->store->paginate($page);
    }
}

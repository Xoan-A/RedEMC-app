<?php

declare(strict_types=1);

namespace RedEMC\Repository;

use RedEMC\Data\PersonData;

interface PersonStore
{
    /** @return array<string, string> */
    public function conflicts(PersonData $person): array;

    /** @return array<string, mixed> */
    public function create(PersonData $person): array;

    /** @return array{data: array, pagination: array} */
    public function paginate(int $page): array;
}

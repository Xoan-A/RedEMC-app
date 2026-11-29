<?php

declare(strict_types=1);

namespace RedEMC\Exception;

use RuntimeException;

class ValidationException extends RuntimeException
{
    /** @param array<string, string> $fields */
    public function __construct(public readonly array $fields)
    {
        parent::__construct('Revisá los campos indicados. ' . implode(' ', $fields));
    }
}

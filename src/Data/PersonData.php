<?php

declare(strict_types=1);

namespace RedEMC\Data;

final readonly class PersonData
{
    public function __construct(
        public string $name,
        public string $email,
        public ?string $phone,
    ) {
    }
}

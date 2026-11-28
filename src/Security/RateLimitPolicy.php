<?php

declare(strict_types=1);

namespace RedEMC\Security;

use RuntimeException;

final readonly class RateLimitPolicy
{
    public function __construct(public int $reads, public int $writes)
    {
    }

    public static function fromEnvironment(): self
    {
        $read = static function (string $key, int $default): int {
            $raw = getenv($key);
            $value = $raw === false || $raw === '' ? $default : filter_var($raw, FILTER_VALIDATE_INT, [
                'options' => ['min_range' => 1, 'max_range' => 10000],
            ]);
            if ($value === false) {
                throw new RuntimeException('Invalid rate limit configuration: ' . $key);
            }
            return $value;
        };
        return new self($read('RATE_LIMIT_GET', 120), $read('RATE_LIMIT_POST', 30));
    }

    public function forMethod(string $method): ?int
    {
        return match ($method) {
            'GET' => $this->reads,
            'POST' => $this->writes,
            default => null,
        };
    }
}

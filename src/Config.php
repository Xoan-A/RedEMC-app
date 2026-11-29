<?php

declare(strict_types=1);

namespace RedEMC;

use RuntimeException;

final readonly class Config
{
    public function __construct(
        public string $host,
        public int $port,
        public string $database,
        public string $username,
        public string $password,
        public string $appUrl,
    ) {
    }

    public static function fromEnvironment(): self
    {
        $read = static function (string $key): string {
            $value = getenv($key);
            if ($value === false || $value === '') {
                throw new RuntimeException('Missing required environment setting: ' . $key);
            }
            return $value;
        };
        $rawPort = getenv('DB_PORT');
        $port = filter_var($rawPort === false || $rawPort === '' ? '3306' : $rawPort, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1, 'max_range' => 65535],
        ]);
        $url = rtrim($read('APP_URL'), '/');
        $parts = parse_url($url);
        if ($port === false || !is_array($parts)
            || !in_array($parts['scheme'] ?? '', ['http', 'https'], true)
            || !isset($parts['host']) || isset($parts['user']) || isset($parts['pass'])
            || isset($parts['query']) || isset($parts['fragment'])
            || (($parts['path'] ?? '') !== '')) {
            throw new RuntimeException('Invalid application environment configuration.');
        }
        return new self(
            $read('DB_HOST'),
            $port,
            $read('DB_DATABASE'),
            $read('DB_USERNAME'),
            $read('DB_PASSWORD'),
            $url,
        );
    }
}

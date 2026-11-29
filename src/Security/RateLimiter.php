<?php

declare(strict_types=1);

namespace RedEMC\Security;

use InvalidArgumentException;
use PDO;

final readonly class RateLimiter
{
    public function __construct(private PDO $pdo)
    {
    }

    public function retryAfter(string $key, int $limit, int $windowSeconds = 60, ?int $now = null): int
    {
        if ($limit < 1 || $limit > 10000 || $windowSeconds < 1 || $windowSeconds > 3600) {
            throw new InvalidArgumentException('Invalid rate limit policy.');
        }
        $now ??= time();
        $bucket = hash('sha256', $key);
        // Bounded indexed cleanup prevents an unbounded history of inactive clients.
        $cleanup = $this->pdo->prepare('DELETE FROM rate_limits WHERE reset_at <= ? LIMIT 100');
        $cleanup->execute([$now]);
        $query = $this->pdo->prepare(
            'INSERT INTO rate_limits (bucket, hits, reset_at) VALUES (?, LAST_INSERT_ID(1), ?) '
            . 'ON DUPLICATE KEY UPDATE '
            . 'hits = LAST_INSERT_ID(IF(reset_at <= ?, 1, LEAST(hits + 1, ?))), '
            . 'reset_at = IF(reset_at <= ?, ?, reset_at)',
        );
        $query->execute([$bucket, $now + $windowSeconds, $now, $limit + 1, $now, $now + $windowSeconds]);
        // Connection-local LAST_INSERT_ID returns this request's atomic increment,
        // even if another connection consumes the same bucket before a SELECT.
        if ((int) $this->pdo->lastInsertId() <= $limit) {
            return 0;
        }
        $query = $this->pdo->prepare('SELECT reset_at FROM rate_limits WHERE bucket = ?');
        $query->execute([$bucket]);
        return max(1, (int) $query->fetchColumn() - $now);
    }
}

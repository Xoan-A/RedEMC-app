<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Database;

$config = Config::fromEnvironment();
if (getenv('APP_ENV') !== 'test' || !str_ends_with($config->database, '_test')) {
    throw new RuntimeException('Tests require APP_ENV=test and a dedicated *_test database.');
}
$pdo = Database::connect($config);
$pdo->exec(file_get_contents(dirname(__DIR__, 2) . '/database/schema.sql'));
$pdo->exec('TRUNCATE TABLE people');
$pdo->exec('TRUNCATE TABLE rate_limits');
$insert = $pdo->prepare('INSERT INTO people (name, email, phone) VALUES (?, ?, ?)');
$insert->execute(['María Núñez', 'First@example.com', null]);
$insert->execute(['José', 'second@example.com', null]);
check((int) $pdo->query('SELECT COUNT(*) FROM people')->fetchColumn() === 2, 'Multiple absent phones allowed');
check($pdo->query('SELECT created_at FROM people LIMIT 1')->fetchColumn() !== false, 'DB assigns insertion time');
try {
    $insert->execute(['Ana', 'FIRST@EXAMPLE.COM', null]);
    check(false, 'Email uniqueness enforced');
} catch (PDOException $error) {
    check((int) $error->errorInfo[1] === 1062, 'Case-insensitive email uniqueness');
}
$insert->execute(['Ana', 'third@example.com', '097680102']);
try {
    $insert->execute(['Ana', 'fourth@example.com', '097680102']);
    check(false, 'Phone uniqueness enforced');
} catch (PDOException $error) {
    check((int) $error->errorInfo[1] === 1062, 'Phone uniqueness enforced');
}
$pdo->exec(file_get_contents(dirname(__DIR__, 2) . '/database/schema.sql'));
check((int) $pdo->query('SELECT COUNT(*) FROM people')->fetchColumn() === 3, 'Repeated schema creation preserves data');
$pdo->exec('TRUNCATE TABLE people');

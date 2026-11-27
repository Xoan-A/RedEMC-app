<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Database;

$runtime = Database::connect(new Config(
    $config->host,
    $config->port,
    $config->database,
    'redemc',
    getenv('RUNTIME_DB_PASSWORD'),
    $config->appUrl,
));
check((int) $runtime->query('SELECT COUNT(*) FROM people')->fetchColumn() === 0, 'Runtime user can list');
$query = $runtime->prepare('INSERT INTO people (name, email, phone) VALUES (?, ?, ?)');
$query->execute(['Ana', 'permissions@example.com', null]);
check((int) $runtime->query('SELECT COUNT(*) FROM people')->fetchColumn() === 1, 'Runtime user can insert');
foreach (['DELETE FROM people', 'UPDATE people SET name = name', 'CREATE TABLE forbidden (id INT)', 'DROP TABLE people'] as $sql) {
    try {
        $runtime->exec($sql);
        check(false, 'Runtime user forbidden operation: ' . strtok($sql, ' '));
    } catch (PDOException $error) {
        check((int) $error->errorInfo[1] === 1142, 'Runtime user denied ' . strtok($sql, ' '));
    }
}
$pdo->exec('TRUNCATE TABLE people');

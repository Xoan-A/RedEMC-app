<?php

declare(strict_types=1);

// PSR-4 loading keeps CLI checks runnable without third-party runtime packages.
spl_autoload_register(static function (string $class): void {
    $prefix = 'RedEMC\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $file = __DIR__ . '/' . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

date_default_timezone_set('UTC');

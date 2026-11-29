<?php

declare(strict_types=1);

require dirname(__DIR__) . '/src/bootstrap.php';

$count = 0;
$failures = 0;
function check(bool $condition, string $message): void
{
    global $count, $failures;
    $count++;
    if (!$condition) {
        $failures++;
        fwrite(STDERR, "FAIL: $message\n");
    }
}
$files = glob(__DIR__ . '/unit/*.php') ?: [];
if (($argv[1] ?? 'all') !== 'unit') {
    $files = array_merge($files, glob(__DIR__ . '/integration/*.php') ?: []);
}
try {
    foreach ($files as $file) {
        require $file;
    }
} catch (Throwable $exception) {
    $failures++;
    fwrite(STDERR, 'ERROR: ' . get_class($exception) . ': ' . $exception->getMessage() . "\n");
}
echo "$count assertions, $failures failures.\n";
exit($failures === 0 && $count > 0 ? 0 : 1);

<?php

declare(strict_types=1);

use RedEMC\Config;

$config = Config::fromEnvironment();
check($config->port === 3306, 'Configured MySQL port');
check(str_starts_with($config->appUrl, 'http'), 'Explicit application origin');

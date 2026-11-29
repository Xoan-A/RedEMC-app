<?php

declare(strict_types=1);

namespace RedEMC\Security;

use RedEMC\Config;
use RedEMC\Http;

final class Csrf
{
    private static function start(Config $config): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }
        session_name('redemc_session');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => str_starts_with($config->appUrl, 'https://'),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }

    public static function token(Config $config): string
    {
        self::start($config);
        if (!isset($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        $token = $_SESSION['csrf_token'];
        session_write_close();
        return $token;
    }

    public static function verify(Config $config): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        if ($origin !== null && $origin !== $config->appUrl) {
            Http::error(403, 'origin_mismatch', 'Para guardar, abrí el formulario desde ' . $config->appUrl
                . '. Tus datos se conservaron.');
        }
        $token = self::token($config);
        $received = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if ($received === '' || !hash_equals($token, $received)) {
            Http::error(403, 'csrf_failed', 'La sesión necesita actualizarse. Volvé a intentarlo.');
        }
    }
}

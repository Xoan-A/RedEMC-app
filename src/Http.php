<?php

declare(strict_types=1);

namespace RedEMC;

use JsonException;

final class Http
{
    public static function securityHeaders(): void
    {
        // mod_php can continue after Apache has already emitted its 413 document.
        // Stop before modifying headers or appending another response.
        if (headers_sent() && http_response_code() === 413) {
            exit;
        }
        header("Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; "
            . "img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; "
            . "form-action 'self'; frame-ancestors 'none'");
        header('X-Content-Type-Options: nosniff');
        header('Referrer-Policy: no-referrer');
        header('Cache-Control: no-store');
    }

    public static function json(array $data, int $status = 200): never
    {
        self::securityHeaders();
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(int $status, string $code, string $message, array $fields = []): never
    {
        self::json(['error' => ['code' => $code, 'message' => $message, 'fields' => (object) $fields]], $status);
    }

    public static function body(): array
    {
        $contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
        if ($contentType !== 'application/json') {
            self::error(415, 'unsupported_media_type', 'La solicitud debe enviarse como JSON.');
        }
        $body = file_get_contents('php://input', false, null, 0, 8193);
        // Apache's body filter may run ErrorDocument while the stream is read.
        // Its JSON has already been emitted; never append a second response.
        if (headers_sent()) {
            exit;
        }
        if (strlen($body) > 8192 || (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 8192) {
            self::error(413, 'payload_too_large', 'La solicitud supera el tamaño permitido.');
        }
        try {
            $data = json_decode($body, false, 32, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            self::error(400, 'invalid_json', 'La solicitud contiene JSON inválido.');
        }
        if (!$data instanceof \stdClass) {
            self::error(400, 'invalid_payload', 'La solicitud debe contener un objeto.');
        }
        return (array) $data;
    }
}

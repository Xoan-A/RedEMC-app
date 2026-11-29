<?php

declare(strict_types=1);

use RedEMC\Config;
use RedEMC\Http;
use RedEMC\Security\Csrf;

require dirname(__DIR__) . '/src/bootstrap.php';
Http::securityHeaders();
header('Content-Type: text/html; charset=utf-8');
try {
    $config = Config::fromEnvironment();
    $address = parse_url($config->appUrl);
    $defaultPort = $address['scheme'] === 'https' ? 443 : 80;
    $port = $address['port'] ?? $defaultPort;
    $authority = $address['host'] . ($port !== $defaultPort ? ':' . $port : '');
    if (in_array($_SERVER['REQUEST_METHOD'], ['GET', 'HEAD'], true)
        && isset($_SERVER['HTTP_HOST']) && strcasecmp($_SERVER['HTTP_HOST'], $authority) !== 0) {
        // Docker Desktop opens the published IP; create the session at APP_URL.
        // The redirect destination comes only from trusted configuration.
        header('Location: ' . $config->appUrl . '/', true, 302);
        exit;
    }
    $token = Csrf::token($config);
} catch (Throwable) {
    http_response_code(503);
    echo '<!doctype html><html lang="es"><meta charset="utf-8"><title>Servicio no disponible</title>'
        . '<h1>No pudimos iniciar el formulario</h1><p>Intentá nuevamente en unos momentos.</p></html>';
    exit;
}
?>
<!doctype html>
<html lang="es-UY">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="csrf-token" content="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>">
    <title>Personas · RedEMC</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    <link rel="stylesheet" href="/assets/vendor/bootstrap.min.css">
    <link rel="stylesheet" href="/assets/css/app.css">
    <script defer src="/assets/vendor/jquery.min.js"></script>
    <script defer src="/assets/js/validation.js"></script>
    <script defer src="/assets/js/people-view.js"></script>
    <script defer src="/assets/js/app.js"></script>
</head>
<body>
    <a class="skip-link" href="#main" tabindex="0">Ir al contenido</a>
    <header class="site-header">
        <div class="container page-container d-flex align-items-center justify-content-between gap-3">
            <a class="brand" href="/" aria-label="RedEMC, inicio"><span>red</span>EMC<span class="brand-mark" aria-hidden="true">+</span></a>
            <span class="header-label">Directorio de personas</span>
        </div>
    </header>
    <main id="main" class="container page-container" tabindex="-1">
        <div class="page-intro">
            <p class="eyebrow">CONECTAR EMPIEZA POR CONOCERNOS</p>
            <h1>Personas, en un solo lugar.</h1>
            <p class="intro-text">Agregá un contacto y encontrá sus datos cuando los necesites.</p>
        </div>
        <noscript><div class="alert alert-warning">Activá JavaScript para guardar personas y recorrer el listado.</div></noscript>
        <div id="form-status" class="status-message" role="status" aria-live="polite" aria-atomic="true"></div>
        <div class="row g-4 align-items-start">
            <section class="col-lg-5" aria-labelledby="form-title">
                <div class="form-panel">
                    <div class="panel-heading">
                        <span class="section-label">NUEVO CONTACTO</span>
                        <h2 id="form-title">Sumá una persona</h2>
                        <p>Completá sus datos para incorporarla al directorio.</p>
                    </div>
                    <form id="person-form" novalidate>
                        <div class="field-group">
                            <label class="form-label" for="name">Nombre <span class="required-mark" aria-hidden="true">*</span></label>
                            <input class="form-control" id="name" name="name" type="text" autocomplete="name"
                                maxlength="120" required aria-describedby="name-help" placeholder="Ej.: María Núñez">
                            <div class="field-help" id="name-help">Solo letras y espacios.</div>
                            <div class="invalid-feedback" id="name-error" hidden></div>
                        </div>
                        <div class="field-group">
                            <label class="form-label" for="email">Email <span class="required-mark" aria-hidden="true">*</span></label>
                            <input class="form-control" id="email" name="email" type="email" inputmode="email"
                                autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="254"
                                required aria-describedby="email-help" placeholder="nombre@ejemplo.com">
                            <div class="field-help" id="email-help">Ejemplo: nombre@ejemplo.com. Debe ser único.</div>
                            <div class="invalid-feedback" id="email-error" hidden></div>
                        </div>
                        <div class="field-group">
                            <label class="form-label d-flex justify-content-between" for="phone">Teléfono <span class="optional-label">Opcional</span></label>
                            <input class="form-control" id="phone" name="phone" type="tel" inputmode="numeric"
                                autocomplete="tel-national" aria-describedby="phone-help" placeholder="097680102">
                            <div class="field-help" id="phone-help">9 dígitos, comienza con 09. Sin espacios, guiones ni +598.</div>
                            <div class="invalid-feedback" id="phone-error" hidden></div>
                        </div>
                        <button class="btn btn-primary save-button w-100" id="save-button" type="submit" disabled>
                            <span class="spinner-border spinner-border-sm me-2" id="save-spinner" aria-hidden="true" hidden></span>
                            <span id="save-label">Agregar persona</span>
                        </button>
                        <button class="btn btn-outline-primary w-100 mt-2" id="form-retry-button" type="button" hidden>
                            Reintentar formulario
                        </button>
                        <p class="required-note"><span aria-hidden="true">*</span> Nombre y email son obligatorios.</p>
                    </form>
                </div>
            </section>
            <section class="col-lg-7" aria-labelledby="list-title">
                <div class="list-panel">
                    <div class="list-heading d-flex align-items-start justify-content-between gap-3">
                        <div><span class="section-label">DIRECTORIO</span><h2 id="list-title">Personas registradas</h2></div>
                        <span class="count-badge" id="total-count" aria-label="Total de personas">—</span>
                    </div>
                    <div id="list-message" class="list-message" role="status" aria-live="polite"></div>
                    <div id="people-list" class="people-list" role="list" aria-label="Personas registradas" aria-busy="true"></div>
                    <div id="empty-state" class="empty-state" hidden>
                        <span class="empty-symbol" aria-hidden="true">+</span>
                        <h3>El próximo contacto empieza acá</h3>
                        <p>Cuando agregues una persona, sus datos aparecerán en este listado.</p>
                    </div>
                    <div class="retry-area" id="retry-area" hidden>
                        <button type="button" class="btn btn-outline-primary" id="retry-button">Reintentar listado</button>
                    </div>
                    <nav class="list-pagination" id="pagination" aria-label="Paginación de personas" hidden>
                        <span id="page-summary" class="page-summary"></span>
                        <div class="d-flex align-items-center gap-2">
                            <button type="button" class="btn page-button" id="previous-page">Anterior</button>
                            <span id="page-current" class="page-current" aria-live="polite" aria-current="page"></span>
                            <button type="button" class="btn page-button" id="next-page">Siguiente</button>
                        </div>
                    </nav>
                </div>
            </section>
        </div>
    </main>
    <footer class="container page-container site-footer">
        <span>redEMC</span><span>Prueba de desarrollo web</span>
    </footer>
</body>
</html>

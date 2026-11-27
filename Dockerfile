FROM php:8.4-apache-bookworm@sha256:4920870fe522bc33b79781364545992d5a2c7f2a80ae06ff3ac657c486f2b8fb
RUN apt-get update \
    && apt-get install -y --no-install-recommends libicu-dev libonig-dev \
    && docker-php-ext-install -j"$(nproc)" intl mbstring pdo_mysql \
    && rm -rf /var/lib/apt/lists/*
COPY --from=composer:2@sha256:5b2137f112f939a92788ceb5e55f54859d9dbf467a44037cf7760bdda949f365 /usr/bin/composer /usr/local/bin/composer
WORKDIR /var/www/app
COPY . .
RUN a2enmod headers \
    && composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader \
    && chmod +x /var/www/app/docker/start.sh
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/app.ini
ENV PORT=8080
EXPOSE 8080
CMD ["/var/www/app/docker/start.sh"]

# Local development image for the Laravel API (api, reverb, queue share it).
# Build context is the repo root (see docker-compose.yml).
FROM php:8.3.14-cli-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev libzip-dev unzip git curl \
    && docker-php-ext-install pdo_pgsql pcntl zip \
    && apt-get clean

# Hardening (bugs 1-3, 1-7): no PHP version header, no errors to output, no call args in traces.
RUN printf 'expose_php=Off\ndisplay_errors=Off\nzend.exception_ignore_args=On\n' \
    > /usr/local/etc/php/conf.d/zz-bahai.ini

COPY --from=composer:2.8 /usr/bin/composer /usr/bin/composer

WORKDIR /app

# Dependencies first for layer caching.
COPY api/composer.json api/composer.lock ./
RUN composer install --no-interaction --no-scripts --prefer-dist

COPY api/ ./
RUN composer dump-autoload --no-interaction

COPY --chmod=755 docker/api/entrypoint.sh /usr/local/bin/bahai-entrypoint
ENTRYPOINT ["bahai-entrypoint"]

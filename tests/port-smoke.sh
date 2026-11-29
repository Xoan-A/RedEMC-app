#!/bin/sh
set -eu
/var/www/app/docker/start.sh >/tmp/redemc-port-check.log 2>&1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
attempt=0
while [ "$attempt" -lt 20 ]; do
    if php -r 'exit(@file_get_contents("http://127.0.0.1:" . getenv("PORT") . "/api/health.php") === false ? 1 : 0);'; then
        echo "Configured PORT accepted and database-backed health returned HTTP 200."
        exit 0
    fi
    attempt=$((attempt + 1))
    sleep 0.2
done
echo "Configured PORT check failed." >&2
exit 1

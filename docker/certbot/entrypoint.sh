#!/bin/sh
# Entrypoint for the certbot services in docker-compose-prod.yaml.
#
# Modes (first argument):
#   issue (default) - one-shot. If the cert already exists, exit 0 (idempotent);
#                     otherwise request it via DNS-01 (Cloudflare).
#   renew           - loop: `certbot renew` every 12h. On success the
#                     deploy-hook runs "kill -HUP 1"; PID 1 here is the nginx
#                     master process because this container shares nginx's PID
#                     namespace (compose: pid: service:nginx), so nginx picks
#                     up the new certificate gracefully, no restart.
#
# Env: CF_DNS_API_TOKEN (required, issue+renew), CERTBOT_DOMAINS (issue),
#      CERTBOT_EMAIL (optional), CERTBOT_CERT_NAME (default: app).
set -eu

MODE="${1:-issue}"
CERT_NAME="${CERTBOT_CERT_NAME:-app}"
LIVE_DIR="/etc/letsencrypt/live/${CERT_NAME}"

# certbot-dns-cloudflare has no env-var support: it reads the token from an
# INI file passed via --dns-cloudflare-credentials. Write it container-local
# (0600, in /tmp so it never lands in the shared cert volume). "certbot
# renew" re-reads this exact path (recorded in the renewal config at
# issuance), so the file must exist in both modes — recreate on start.
if [ -z "${CF_DNS_API_TOKEN:-}" ]; then
    echo "[certbot] ERROR: CF_DNS_API_TOKEN is not set. Create a Cloudflare API" >&2
    echo "          token (Zone / DNS / Edit + Zone / Zone / Read) and set it in .env" >&2
    exit 1
fi
umask 077
printf 'dns_cloudflare_api_token = %s\n' "$CF_DNS_API_TOKEN" > /tmp/cloudflare.ini

if [ "$MODE" = "renew" ]; then
    echo "[certbot] renewal loop started (cert: ${CERT_NAME}, every 12h)"
    while true; do
        certbot renew --non-interactive \
            --deploy-hook "kill -HUP 1" \
        || echo "[certbot] renew run failed; retrying next cycle"
        sleep 43200
    done
fi

# --- issue mode ---
if [ -f "${LIVE_DIR}/fullchain.pem" ]; then
    echo "[certbot] certificate '${CERT_NAME}' already exists; nothing to do"
    exit 0
fi

if [ -z "${CERTBOT_DOMAINS:-}" ]; then
    echo "[certbot] ERROR: CERTBOT_DOMAINS is not set (comma-separated," >&2
    echo "          wildcards allowed, e.g. example.com,*.example.com)" >&2
    exit 1
fi

# Build -d flags from the comma-separated list.
set --
for d in $(echo "$CERTBOT_DOMAINS" | tr ',' ' '); do
    [ -n "$d" ] && set -- "$@" -d "$d"
done

# Non-interactive registration needs an explicit ToS agreement. Without a
# configured email, register unsafely without one (expiry notices then go
# nowhere, but the 12h renewal loop keeps the certificate fresh anyway).
EMAIL_ARGS="--agree-tos --register-unsafely-without-email"
if [ -n "${CERTBOT_EMAIL:-}" ]; then
    EMAIL_ARGS="--agree-tos --email ${CERTBOT_EMAIL}"
fi

echo "[certbot] requesting certificate '${CERT_NAME}' via DNS-01: $CERTBOT_DOMAINS"
# shellcheck disable=SC2086
exec certbot certonly \
    --non-interactive \
    --cert-name "$CERT_NAME" \
    "$@" \
    --dns-cloudflare \
    --dns-cloudflare-credentials /tmp/cloudflare.ini \
    --dns-cloudflare-propagation-seconds 30 \
    --key-type ecdsa --elliptic-curve secp256r1 \
    $EMAIL_ARGS

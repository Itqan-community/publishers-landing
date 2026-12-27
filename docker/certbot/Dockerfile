# Certbot with the Cloudflare DNS-01 plugin.
#
# Base image pinned to the latest release at the time of writing (5.12.1).
# To update: check https://hub.docker.com/r/certbot/certbot/tags and bump
# CERTBOT_VERSION below (tags are "v"-prefixed).
ARG CERTBOT_VERSION=5.12.1
FROM certbot/certbot:v${CERTBOT_VERSION}

# DNS-01 challenge support for Cloudflare: certbot creates the
# _acme-challenge TXT records via the Cloudflare API, so validation needs no
# inbound port 80/443 and keeps working with the Cloudflare proxy (orange
# cloud) enabled.
RUN pip install --no-cache-dir certbot-dns-cloudflare

# Issue-once / renew-loop logic (see the script for details). Replaces the
# stock "certbot" ENTRYPOINT so one image serves both compose services.
COPY docker/certbot/entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]

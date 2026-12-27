# Docker Setup Guide

This guide provides instructions for dockerizing your Next.js application for local development and production deployment.

## Overview

The project includes:

- **Dockerfile**: Production-ready Docker configuration with multi-stage build
- **Dockerfile.dev**: Development-specific Docker configuration with hot reload
- **docker-compose-dev.yaml**: Development environment orchestration
- **docker-compose-prod.yaml**: Production environment orchestration (app + nginx reverse proxy)
- **nginx/default.conf.template**: Nginx site config template (rendered with the configurable server name at container start)
- **.dockerignore**: Optimized build context to exclude unnecessary files

## Development Setup

### Prerequisites

- Docker installed (version 20.10 or higher)
- Docker Compose (version 2.0 or higher)

### Quick Start

1. **Start the development container:**

```bash
docker compose -f docker-compose-dev.yaml up -d
```

This will:

- Build the Docker image using [`Dockerfile.dev`](Dockerfile.dev:1)
- Start the application on port 3000
- Enable hot reload by mounting the source code

2. **Access the application:**

Open your browser and navigate to: `http://localhost:3000`

3. **View logs:**

```bash
docker compose -f docker-compose-dev.yaml logs -f app
```

4. **Stop the development container:**

```bash
docker compose -f docker-compose-dev.yaml down
```

### Development Features

The development setup includes:

- Hot reload for automatic code updates
- Source code mounted as a volume
- Full access to Node.js environment
- Non-root user execution for security

## Production Deployment

### Building the Production Image

1. **Build the Docker image:**

```bash
docker build -t publishers-landing:latest .
```

2. **Run the production container:**

```bash
docker run -p 3000:3000 --name publishers-landing publishers-landing:latest
```

### Using Docker Compose for Production

The production compose runs four services:

- **app** – the Next.js standalone server (internal only, port 3000, no host port published)
- **nginx** – reverse proxy and the only public entrypoint (ports 80/443; HTTP redirects to HTTPS)
- **certbot** – one-shot Let's Encrypt issuance via DNS-01 (Cloudflare API); nginx waits for it
- **certbot-renew** – renews every 12h and reloads nginx gracefully

Add your app's production environment variables to the root `.env` file
(passed into the container via `env_file`; explicit `environment:` entries in
the compose file take precedence).

#### Configuring the server name (multi-tenant)

Tenant resolution happens in the app: `middleware.ts` reads the request's **Host header**
and maps it to a tenant via `config/tenants.json`. Nginx therefore forwards the original
`Host` untouched (`proxy_set_header Host $host;`) so tenant switching keeps working
behind the proxy.

The `server_name` nginx answers on is configurable through the `NGINX_SERVER_NAME`
environment variable, read from the `.env` file next to the compose file (or your shell):

```bash
# .env  (gitignored)
# "_" (default) accepts ANY hostname — recommended: the app decides the tenant
# from the Host header, so one container can serve all tenants.
NGINX_SERVER_NAME=_

# Or pin a single domain / space-separated list for a dedicated instance:
# NGINX_SERVER_NAME=tahbeer.net

# Host port nginx publishes (container port stays 80)
# NGINX_HTTP_PORT=80

# --- TLS (certbot, DNS-01 via Cloudflare) ---
# Cloudflare API token (Account token recommended — see TLS section):
# Zone / DNS / Edit + Zone / Zone / Read, scoped to your zones (required)
CF_DNS_API_TOKEN=your-cloudflare-api-token
# Domains for the certificate, comma-separated, wildcards allowed
CERTBOT_DOMAINS=tahbeer.net,*.tahbeer.net
# Optional Let's Encrypt account email
# CERTBOT_EMAIL=ops@example.com
# Host port nginx publishes for HTTPS (container port stays 443)
# NGINX_HTTPS_PORT=443
```

The template [`nginx/default.conf.template`](nginx/default.conf.template) is rendered by
the nginx image entrypoint at container start (envsubst) into
`/etc/nginx/conf.d/default.conf`. After changing `NGINX_SERVER_NAME`, recreate the
proxy: `docker compose -f docker-compose-prod.yaml up -d nginx`.

#### Start / stop

1. **Start the production stack:**

```bash
docker compose -f docker-compose-prod.yaml up -d
```

2. **Verify** (the app container has no published port, so go through nginx):

```bash
# HTTP now redirects to HTTPS (only /nginx-health stays on port 80)
curl -i http://localhost/                          # → 301 https://...
curl http://localhost/nginx-health                 # → healthy

# Tenant switching happens via the Host header (middleware.ts + config/tenants.json).
# Locally the certificate won't match "localhost", hence -k; on the real
# domain drop it:
curl -k -H "Host: tahbeer.net" https://localhost/     # → tahbeer tenant
curl -k -H "Host: qhc.itqan.dev" https://localhost/   # → saudi-center tenant
```

3. **View logs:**

```bash
docker compose -f docker-compose-prod.yaml logs -f app nginx
```

4. **Stop the production stack:**

```bash
docker compose -f docker-compose-prod.yaml down
```

#### TLS certificates (certbot + Cloudflare DNS-01)

HTTPS is handled by two extra services in the compose file, using
[certbot](https://certbot.eff.org/) with the Cloudflare DNS-01 plugin
(custom image: [`docker/certbot/Dockerfile`](docker/certbot/Dockerfile),
pinned to the latest certbot release):

- **`certbot`** — one-shot issuance. Requests a certificate via DNS-01
  (creates `_acme-challenge` TXT records through the Cloudflare API — no
  inbound port needed, works with the Cloudflare proxy enabled) and exits.
  It is idempotent: if the certificate already exists it exits 0, and nginx
  waits for it (`service_completed_successfully`) before starting.
- **`certbot-renew`** — runs `certbot renew` every 12 hours. After a
  successful renewal its deploy hook sends `SIGHUP` to nginx (the containers
  share a PID namespace), so nginx picks up the new certificate with zero
  downtime.

Required `.env` entries (see [`env.example`](env.example)):

```bash
CF_DNS_API_TOKEN=...        # Cloudflare API token. Use an Account API token
                            # (Manage Account -> API Tokens) for a server
                            # service: it is not tied to a person and keeps
                            # working after staff changes (Superadmin can
                            # create it; a zone-scoped user token also works).
                            # Permissions: Zone / DNS / Edit + Zone / Zone /
                            # Read; Zone Resources limited to your zone(s).
CERTBOT_DOMAINS=...         # e.g. tahbeer.net,*.tahbeer.net (list every tenant domain,
                            # or use a wildcard per zone — nginx serves this cert for all)
# CERTBOT_EMAIL=...         # optional Let's Encrypt account email
# CERTBOT_CERT_NAME=app     # cert directory name; nginx reads the same variable
# NGINX_HTTPS_PORT=443
```

Useful commands:

```bash
# Inspect issuance / renewal activity
docker compose -f docker-compose-prod.yaml logs certbot certbot-renew

# Check expiry of the installed certificate
docker compose -f docker-compose-prod.yaml exec nginx \
  openssl x509 -in /etc/letsencrypt/live/app/fullchain.pem -noout -dates

# Force a renewal (e.g. after changing domains is NOT possible in place —
# see below; for testing the renewal path):
docker compose -f docker-compose-prod.yaml exec certbot-renew certbot renew --force-renewal
```

> Note: Let's Encrypt certificates cannot have their domains changed in
> place. To serve different domains later, delete the old certificate
> (`docker compose -f docker-compose-prod.yaml run --rm certbot` after
> removing `/etc/letsencrypt/live/<name>` from the `certbot-data` volume, or
> `docker volume rm <project>_certbot-data` for a clean slate) and restart
> the stack.

### Updating the Production Stack

```bash
git pull
docker compose -f docker-compose-prod.yaml up -d --wait --build
```

If an update changes `nginx/default.conf.template`, also force-recreate the
proxy containers afterwards:

```bash
docker compose -f docker-compose-prod.yaml up -d --force-recreate nginx certbot-renew
```

Reason: the template is a **single-file bind mount**, and `git pull` replaces
files in place (new inode) — the running container keeps seeing the old file,
so a plain `restart`/`reload` would keep rendering the stale template.
Recreate `certbot-renew` together with `nginx` so it rejoins the new PID
namespace its deploy hook signals (`kill -HUP 1`); left attached to the old
namespace, certificate renewals would silently stop reloading nginx.

### Production Configuration

The production Dockerfile includes:

- Multi-stage build for optimized image size
- Non-root user execution for security
- Optimized production build
- Health check support
- Exposed port 3000

## Environment Variables

Create a `.env` file in the repository root (next to the compose files; it is gitignored).
It is used two ways in production:

1. **Interpolation** – `${NGINX_SERVER_NAME}` / `${NGINX_HTTP_PORT}` in `docker-compose-prod.yaml`
2. **App container** – passed through via `env_file` on the `app` service

Variables listed under `environment:` in the compose file win over `.env` values.

Minimal production `.env`:

```bash
# nginx: server_name it answers on. "_" (default) accepts any hostname and lets
# the app pick the tenant from the Host header — recommended for multi-tenant.
NGINX_SERVER_NAME=_
# NGINX_HTTP_PORT=80

# app: tenant served when no tenant resolves from the domain (code default: saudi-center)
# DEFAULT_TENANT_ID=saudi-center

# app: fallbacks only — every tenant in config/tenants.json that defines "api"
# or a "domain"/"canonicalDomain" does NOT need these:
# NEXT_PUBLIC_API_URL=https://api.example.com   # for tenants without an "api" config
# NEXT_PUBLIC_BASE_URL=https://yourdomain.com   # canonical-origin fallback for tenants without a domain
```

> Note: `env.example` also lists variables the code does not currently read
> (e.g. `REDIS_URL`, `CMS_API_KEY`, `ALLOWED_DOMAINS`, analytics IDs). Setting
> them has no effect; they are placeholders for future features.

## Troubleshooting

### Port Already in Use

If port 3000 is already in use, change the port mapping:

```bash
docker run -p 3001:3000 --name publishers-landing publishers-landing:latest
```

Or update docker-compose.yml with the desired port.

### Build Issues

If you encounter build issues:

1. **Clear Docker cache:**

```bash
docker system prune -a
```

2. **Check Node version:**
   Ensure you're using Node.js 22 or higher as specified in the Dockerfiles.

3. **Verify dependencies:**
   Check that `package.json` has all required dependencies and `package-lock.json` is up to date.

### Permission Issues

If you encounter permission issues with mounted volumes:

1. **Check file permissions:**

```bash
ls -la
```

2. **Fix permissions:**

```bash
sudo chown -R $USER:$USER .
```

### Hot Reload Not Working

If hot reload isn't working in development:

1. **Verify volume mounts:**
   Check that the source code is mounted in [`docker-compose-dev.yaml`](docker-compose-dev.yaml:8).
2. **Check file changes:**
   Ensure you're editing files in the local directory, not in the container.

## Advanced Usage

### Multi-Container Setup

For production, you might want to run multiple services:

1. **Create a production docker-compose.yml** with services like:
   - Frontend (this app)
   - Backend API
   - Database
   - Redis (for caching)

2. **Example production docker-compose.yml:**

```yaml
version: "3.8"

services:
  app:
    build:
      context: .
      dockerfile: Dockerfile
    environment:
      - NODE_ENV=production
      - NEXT_TELEMETRY_DISABLED=1
    ports:
      - "3000:3000"
    depends_on:
      - backend
      - database
    restart: unless-stopped

  backend:
    image: your-backend-image
    environment:
      - DATABASE_URL=postgresql://user:password@database:5432/dbname
    depends_on:
      - database
    restart: unless-stopped

  database:
    image: postgres:16-alpine
    environment:
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
      - POSTGRES_DB=dbname
    volumes:
      - postgres_data:/var/lib/postgresql/data
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    restart: unless-stopped

volumes:
  postgres_data:
```

### Custom Build Arguments

You can pass custom build arguments:

```bash
docker build --build-arg NODE_ENV=production -t publishers-landing:latest .
```

### Custom Ports

In production, you might want to use a different port:

```bash
docker run -p 80:3000 --name publishers-landing publishers-landing:latest
```

## Security Considerations

1. **Non-root user:** Both Dockerfiles run as non-root users
2. **Environment variables:** Never hardcode secrets in Dockerfiles
3. **Network security:** Use Docker networks for inter-container communication
4. **Image scanning:** Scan images for vulnerabilities using tools like Trivy
5. **Secrets management:** Use Docker secrets for sensitive data in production

## Performance Tips

1. **Multi-stage builds:** The production Dockerfile uses multi-stage builds to minimize image size
2. **Layer caching:** Docker builds cache layers, so rebuilds are faster
3. **Alpine base images:** Uses `node:22-alpine` for smaller image size
4. **Health checks:** Production setup includes health checks for monitoring

## Support

For issues or questions:

1. Check the project's main [README.md](README.md:1)
2. Review [GETTING_STARTED.md](GETTING_STARTED.md:1)
3. Check Docker logs: `docker compose -f docker-compose-dev.yaml logs -f app` (development) or `docker compose -f docker-compose-prod.yaml logs -f app` (production)

## License

This Docker setup is part of the publishers-landing project.

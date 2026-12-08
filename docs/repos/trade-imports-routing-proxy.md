# trade-imports-routing-proxy

**Repo:** DEFRA/trade-imports-routing-proxy

## Purpose

The public entry point for the Import Notification Service (INS). It will serve the public INS URLs and forward each request to the INS service the path addresses, for example `/gbn-ag/...` to the animals journey frontend and `/auth/...` to the INS front door, setting `X-Forwarded-Prefix` on the way. See [02 INS Auth: Scenario 0](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520).

Forwarding is not built yet. Today it serves the pages of the CDP Node.js frontend template it is built from. It signs no one in and holds no session: in the INS auth design, the session service signs users in and the routing proxy only forwards.

## Responsibilities

- Serve the template's pages: home at `/`, `/about`, and `/cookies`, where a user views and saves their cookie settings.
- Serve `/health`, and static files under `/public` and `/favicon.ico`.
- Not yet: forward requests to other INS services.

## Integrations

None yet. It will forward to `trade-imports-ins-frontend` and the journey frontends.

## Stack

- **Runtime:** Node.js 26.13.1 (`.nvmrc`; `engines` `>=26.13.1`)
- **Web framework:** Hapi
- **Frontend build:** Vite (`build:frontend`)
- **Templating:** Nunjucks
- **UI:** GOV.UK Frontend design system
- **Logging:** Pino (ECS-formatted, Defra CDP observability)
- **Unit tests:** Vitest

## Infrastructure dependencies

None. It starts without Redis, a database or an identity provider.

## How to run

In the workspace stack it listens on port 3004 (`routing-proxy` label for `-e`). Open `http://localhost:3004`.

Outside the stack the port defaults to 3000 (`PORT`). The repo's `compose.yml` is still the template's (a `your-frontend` service with Floci and MongoDB), not the workspace stack.

Docker:
```bash
docker build --target development -t trade-imports-routing-proxy:dev .
docker run -p 3000:3000 trade-imports-routing-proxy:dev
```

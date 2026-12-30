# trade-imports-routing-proxy

**Repo:** DEFRA/trade-imports-routing-proxy

## Purpose

The public entry point for the Import Notification Service (INS). It will serve the public INS URLs and forward each request to the INS service the path addresses: a journey's paths, for example `/gbn-ag/...` to the animals journey frontend with `X-Forwarded-Prefix` set, and `/auth/...` to the INS front door at the root, with no prefix. See [02 INS Auth: Scenario 0](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520).

Today it forwards two path sets for the INS sign-in spike (EUDPA-879): `/auth/next/*` to the INS front door in `trade-imports-ins-frontend`, and `/administration/next/*` to `trade-imports-ins-administration`. It also serves the pages of the CDP Node.js frontend template it is built from. It signs no one in and holds no session: in the INS auth design, the auth service, `trade-imports-auth`, signs users in and the routing proxy only forwards.

## Responsibilities

- Forward `/auth/next` and every path under it to `TRADE_IMPORTS_INS_FRONTEND_INTERNAL_URL`, when that is set, through `@hapi/h2o2`. Method, path, query, body and cookies go through unchanged, and the response comes back unchanged. It adds `X-Forwarded-For`, `X-Forwarded-Port`, `X-Forwarded-Proto` and `X-Forwarded-Host` (h2o2's `xforward`), but no `X-Forwarded-Prefix`: the front door owns `/auth/` at the root. The forwarded paths skip this service's crumb check and content security policy, so the front door's own apply.
- Forward `/administration/next` and every path under it to `TRADE_IMPORTS_INS_ADMINISTRATION_INTERNAL_URL`, when that is set, without the `/administration` prefix and with `X-Forwarded-Prefix: /administration`, as a journey's paths will be. Otherwise as for `/auth/next`.
- Serve the template's pages: home at `/`, `/about`, and `/cookies`, where a user views and saves their cookie settings.
- Serve `/health`, and static files under `/public` and `/favicon.ico`.
- Not yet: forward the journeys' paths, such as `/gbn-ag/...`, with `X-Forwarded-Prefix`.

## Integrations

| Service | How |
|---------|-----|
| `trade-imports-ins-frontend` | HTTP forwarding of `/auth/next/*`. In the workspace stack, `TRADE_IMPORTS_INS_FRONTEND_INTERNAL_URL` is `http://host.docker.internal:3002` |
| `trade-imports-ins-administration` | HTTP forwarding of `/administration/next/*`, as `/next/*` |

It will forward to the journey frontends too.

## Stack

- **Runtime:** Node.js 26, as the Node set pins it (`.nvmrc`, `engines` and the Docker parent image `defradigital/node`). `tim deps node status` gives the exact version; the nightly cross-repo-sets job moves it
- **Web framework:** Hapi
- **Frontend build:** Vite (`build:frontend`)
- **Templating:** Nunjucks
- **UI:** GOV.UK Frontend design system
- **Logging:** Pino (ECS-formatted, Defra CDP observability)
- **Unit tests:** Vitest

## Infrastructure dependencies

None. It starts without Redis, a database or an identity provider. A forwarded request fails with a 502 while the service its path goes to, ins-frontend or ins-administration, does not answer.

## How to run

In the workspace stack it listens on port 3004 (`routing-proxy` label for `-e`). Open `http://localhost:3004`.

Outside the stack the port defaults to 3000 (`PORT`). The repo's `compose.yml` is still the template's (a `your-frontend` service with Floci and MongoDB), not the workspace stack.

Docker:
```bash
docker build --target development -t trade-imports-routing-proxy:dev .
docker run -p 3000:3000 trade-imports-routing-proxy:dev
```

# trade-imports-routing-proxy

**Repo:** DEFRA/trade-imports-routing-proxy

## Purpose

The public entry point for the Import Notification Service (INS). It routes each request to the INS service its path addresses, as CDP's nginx would route it from the same config, until CDP's nginx path routing can replace it. See [02 INS Auth: Scenario 0](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520).

Its routing is one committed file per environment, `cdp-nginx/<environment>/trade-imports-ins-frontend.json`, holding the `"nginx"` block of a CDP tenant file, so the block copies into the INS front door's tenant file nearly unchanged. It signs no one in and holds no session: in the INS auth design, the auth service, `trade-imports-auth`, signs users in and the routing proxy only forwards.

## What each environment routes

| Environment | What its routing file routes |
|-------------|------------------------------|
| `local`, `dev`, `test` | Every path to the default backend, the INS front door, except `/administration/...`, which goes to INS administration with `/administration` stripped, and the paths the proxy keeps for itself (below) |
| `perf-test`, `ext-test`, `prod`, `infra-dev`, `management` | Nothing, until INS goes live there: `no_default_backend: true` and no locations, so every path but `GET /health` and the proxy's own error-page assets gets the not-found page with a 404 |

## Responsibilities

- Read the routing file for CDP's `ENVIRONMENT` (`local` when unset) once at start-up, and refuse to start, with one error line naming the cause, on any key, directive or variable it does not support.
- Where the file has a default backend, send every path no location matches to it: the service the file is named after (the INS front door), with its query unchanged and its path normalised as hapi normalises it (repeated slashes merged, dot segments resolved). It sets `Host` to the front door's own address's host, `X-Forwarded-Host` to the browser's `Host`, and `X-Forwarded-For` and `X-Forwarded-Proto` from the trusted hop.
- Send each `additional_locations` entry's paths to its `location_upstream` with the `location_path` stripped, setting only the headers its `proxy_set_header` lines set. The `/administration` location sets `X-Forwarded-Prefix: /administration`. A bare `/administration` gets a 301 to `/administration/`.
- Drop a browser's `X-Forwarded-Prefix` and `X-Forwarded-Port` wherever a location's options do not set them.
- Keep nginx's own paths: `/upload-and-scan*`, `/problem-with-service.html` and `/service-not-found.html` get the not-found page with a 404, and `/nginx-error-assets/` serves only the proxy's error-page assets. Answer `GET /health` itself.
- Show GOV.UK not-found (404) and problem-with-service (502, 504) pages for its own errors. A service's own errors pass back untouched.
- With `no_default_backend: true`, answer every path no location matches with the not-found page.

To add a route, add an entry to `additional_locations` in each environment's file, and set the location's `UPSTREAM_<SERVICE>_URL` on the proxy in the workspace stack's `docker/stack/frontend.compose.yml`, or the proxy refuses to start in `local`. No code changes. The proxy's [README](https://github.com/DEFRA/trade-imports-routing-proxy/blob/main/README.md#routing) says how the config maps onto nginx, which headers each location needs, and where the proxy differs from nginx on purpose.

## Integrations

| Service | How |
|---------|-----|
| `trade-imports-ins-frontend` | The default backend: every path no location matches. In the workspace stack, `UPSTREAM_TRADE_IMPORTS_INS_FRONTEND_URL` is `http://host.docker.internal:3002` |
| `trade-imports-ins-administration` | The `/administration` location, as `/*`. In the workspace stack, `UPSTREAM_TRADE_IMPORTS_INS_ADMINISTRATION_URL` is `http://host.docker.internal:3005` |

In CDP each service is reached at `https://<service>.<ENVIRONMENT>.cdp-int.defra.cloud`; `UPSTREAM_<SERVICE>_URL` overrides it, and `local` needs it for every service.

## Stack

- **Runtime:** Node.js 26, as the Node set pins it (`.nvmrc`, `engines` and the Docker parent image `defradigital/node`). `tim deps node status` gives the exact version; the nightly cross-repo-sets job moves it
- **Web framework:** Hapi, forwarding through `@hapi/h2o2`
- **Frontend build:** Vite (`build:frontend`), for the error pages' assets
- **Templating:** Nunjucks
- **UI:** GOV.UK Frontend design system
- **Logging:** Pino (ECS-formatted, Defra CDP observability)
- **Unit tests:** Vitest

## Infrastructure dependencies

None. It starts without Redis, a database or an identity provider. A forwarded request gets the problem page with a 502 while the service its path goes to does not answer, or a 504 when it is slower than its location's `proxy_read_timeout`.

## How to run

In the workspace stack it listens on port 3004 (`routing-proxy` label for `-e`). Open `http://localhost:3004`. It reads `cdp-nginx/local/trade-imports-ins-frontend.json`, with the two `UPSTREAM_..._URL` overrides the Integrations table gives. In `--dev` mode the stack mounts `cdp-nginx/` beside `src/`, so an edit to the routing file restarts the proxy.

Outside the stack the port defaults to 3000 (`PORT`), and it needs the two `UPSTREAM_..._URL` overrides, or `ENVIRONMENT=dev` to try the derived addresses.

Docker:
```bash
docker build --target development -t trade-imports-routing-proxy:dev .
docker run -p 3000:3000 \
  -e UPSTREAM_TRADE_IMPORTS_INS_FRONTEND_URL=http://host.docker.internal:3002 \
  -e UPSTREAM_TRADE_IMPORTS_INS_ADMINISTRATION_URL=http://host.docker.internal:3005 \
  trade-imports-routing-proxy:dev
```

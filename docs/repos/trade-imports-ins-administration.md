# trade-imports-ins-administration

**Repo:** DEFRA/trade-imports-ins-administration

## Purpose

Internal administration interface for the Import Notification Service. It lets internal users list notifications, delete them by reference or by checkbox, clear every notification of a journey at once behind a typed confirmation, replay a notification's outbox events and manage the dynamics gateway's dead-letter queue. One admin service serves every journey, so each journey page carries the journey it acts on and no journey is the implicit default.

| Page | What it does |
|------|--------------|
| `/` | The dashboard: the areas an operator works in, by journey |
| `/animals/notifications` | Lists animal notification reference numbers, and deletes the ones you choose |
| `/animals/outbox-events` | Lists one animal notification's outbox events. `POST /animals/outbox-events/replay` replays them |
| `/animals/dlq-events` | The "DLQ process" page: lists the messages on the gateway's dead-letter queue, and replays all or deletes all of them |
| `/about` | About page |
| `/plants/notifications` | Lists plant notification reference numbers, and deletes the ones you choose |
| `/auth/*` | Sign-in and sign-out through Defra ID (`DEFRA_ID_*` settings, switched on by `AUTH_ENABLED`) |
| `/next/session` | Unlinked, and needs no Defra ID sign-in. Shows the INS session `__Host-ins-session` names, as the INS auth service's session check answers it. With no session, sends the browser to the INS front door's sign-in and back. Served only when `TRADE_IMPORTS_AUTH_URL` and `INS_PUBLIC_BASE_URL` are both set. The routing proxy serves it at `/administration/next/session` where its routing has the `/administration` location: see [`trade-imports-routing-proxy.md`](trade-imports-routing-proxy.md) |

Outbox and DLQ pages for plants wait on the plants journey raising events.

## Stack

- **Runtime:** Node.js, as the Node set pins it (`.nvmrc`, `engines` and the Docker parent image `defradigital/node`). `tim deps node status` gives the exact version; the nightly cross-repo-sets job moves it, and moves a repo a major behind the others as a `changelog-driven` move
- **Web framework:** Hapi
- **Templating:** Nunjucks
- **Frontend build:** Vite (bundles JS and SCSS)
- **UI:** GOV.UK Frontend design system
- **Auth:** OIDC / JWT via Hapi Bell + Hapi JWT
- **Session:** Redis (Catbox, with in-memory fallback)
- **Logging:** Pino (ECS-formatted, Defra CDP observability)
- **Unit tests:** Vitest
- **Linting:** ESLint (neostandard, plus the house rules in `eslint-rules/`), Stylelint

## Infrastructure dependencies

| Dependency | Purpose |
|-----------|---------|
| Redis | Distributed session cache |
| trade-imports-animals-backend (`TRADE_IMPORTS_ANIMALS_BACKEND_URL`, default `localhost:8085`) | Animal notification reference numbers, outbox events, replay and delete |
| trade-imports-plants-backend (`TRADE_IMPORTS_PLANTS_BACKEND_URL`, default `localhost:8091`) | Plant notification reference numbers and delete |
| trade-imports-dynamics-gateway (`TRADE_IMPORTS_DYNAMICS_GATEWAY_URL`, default `localhost:8088`) | The dead-letter queue: `/dlq/notifications`, `/replay-all` and `/delete-all` |
| Defra ID (OIDC) | Authentication |
| trade-imports-auth (`TRADE_IMPORTS_AUTH_URL`, unset by default) | `POST /sessions/checks`, for `/next/session` |

Every call that changes data (delete, replay, replay-all, delete-all) sends a shared admin secret in a header, one per backend: `Trade-Imports-Animals-Admin-Secret` (`TRADE_IMPORTS_ANIMALS_ADMIN_SECRET`) and `Trade-Imports-Plants-Admin-Secret` (`TRADE_IMPORTS_PLANTS_ADMIN_SECRET`). The read calls do not. Each default must match the backend's own default, so the stack needs no explicit value.

`SESSION_CACHE_NAME` and `AUTH_SESSION_COOKIE_NAME` are set per service. Cookies on localhost are scoped to the host, not the port, so without distinct names a sign-in here would overwrite a sign-in to another service on the same machine.

## How to run

```bash
npm install
npm run dev        # nodemon, port 3005
```

In the workspace stack it runs on port 3005. `tim start ins-administration` runs it from source on the same port.

Docker:
```bash
# Development image
docker build --target development -t trade-imports-ins-administration:dev .
docker run -p 3005:3005 trade-imports-ins-administration:dev
```

### Client assets, and the one setting that governs them

This is the first repo here on the vite CDP template; the other frontends are on the older webpack one. Vite is a dev dependency, so only a checkout that installed the dev dependencies can run a dev server. `VITE_DEV_SERVER` says whether to: `npm run dev` turns it on, and it is **off by default**, so an image given no configuration serves its built assets and reads the manifest for their hashed names. Nothing needs to set it in the stack or in CDP.

Do not reach for `NODE_ENV` to govern this, in either direction. `NODE_ENV=production` also makes the Bell and session cookies `Secure`, which stops sign-in working over plain HTTP — how both the stack and a local container serve it. And the CDP production image runs `node src`, not `npm start`, so `NODE_ENV` is unset there anyway: the template's own `ENV NODE_ENV=production` sits in the `production_build` stage, which the final stage does not inherit.

The template ties both asset decisions to `NODE_ENV`, taking "not production" to mean "a vite dev server with the dev dependencies installed". That is false in the stack and in CDP alike, so each decision has its own setting here.

## Tests

Its pages are covered end to end in [`trade-imports-ins-tests`](trade-imports-ins-tests.md): sign-in and the dashboard by the `admin` domain, each journey's pages by `admin-animals` and `admin-plants`, the dead-letter queue page by `admin-animals-dlq`, and `/next/session`, through the routing proxy, by the `ins` domain's `@idm` sign-in spec. All run against this service.

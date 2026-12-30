# Workspace docker stack — agent index

The stack in this folder is the **only** compose stack in the workspace
and its repos. `tim docker` runs it, and is the surface to use.

## Rules for agents

- **Run the stack through `tim`.** `tim docker dev` (built from local
  source), `tim docker up` (published images), `tim docker down`,
  `tim docker restart`, `tim workspace status`. `tim docker up`, `dev` and
  `restart` take the stack flags (`-b`, `-e`, `--profile`, `--perf`)
  themselves. CI starts the stack with `tim docker up` too.
- **One stack per machine, and any clone may own it.** Every clone of the
  workspace starts the same compose project, `trade-imports`
  (`compose.yml`'s `name:`), on the same host ports, so only one stack runs
  at a time. Whichever clone started it owns it. `tim docker up`, `dev`,
  `down`, `restart`, `bounce-backend` and `service` refuse a stack another clone
  started, naming that clone (`STACK_OTHER_CLONE`); work from that clone,
  or add `--force`. The lease records its clone too, and `tim docker lease
  acquire|release` refuse the same holder name from another clone unless
  you add `--force`. `tim docker lease status` says which clone started the
  running stack, and `tim docker owner` prints it. Only that clone runs
  local E2E: the tests repo's docker-compose config and `tim build gate`
  stop from any other clone.
- **Never hand-assemble `docker compose -f … -f …`.** The file list, the
  profiles and the init-script staging live in `tim/src/stack/`. A
  hand-built chain silently drops some of them.
- **Change the stack definition in `tim/src/stack/definition.js`.** It holds
  the services, sidecars, compose files and profiles. tim's tests hold the
  Docker and git calls each start makes, under
  `tim/src/test-support/fixtures/stack/`, so a change to what the stack
  calls fails them until you update those fixtures. Run
  `npm --prefix tim test` after any change to `tim/src/stack/` or
  `docker/stack/`.
- **Never `docker start` one container to revive it.** Its dependencies may
  be dead too, and its health wait then never passes. Check the whole stack
  with `tim workspace status`, then recover it with `tim docker dev` or
  `tim docker up`, which start services in dependency order.
- **A broken stack blocks all work.** If bring-up exits non-zero, or any
  container is unhealthy or exited, fix it before doing anything that uses
  the stack. That holds for a container you think the change does not need,
  such as `mssql` killed for memory (exit 137) while everything else is
  green. Find the cause with `docker logs <container>`,
  `docker inspect --format '{{.State.OOMKilled}}' <container>` and
  `docker info` (MemTotal against what the stack needs). A Docker memory
  ceiling is a real blocker: report it rather than work round it.
- **Verify local changes on a dev-mode stack, and prove the mode first.** A
  stack from published images ignores everything under `repos/`, so tests
  against it pass for the wrong reason. `docker ps` cannot tell the two
  apart: both list the same names, all healthy. Before verifying, inspect a
  service you changed:

  ```bash
  docker inspect trade-imports-trade-imports-plants-frontend-1 --format '{{.Config.Image}} | {{range .Mounts}}{{.Source}} -> {{.Destination}}; {{end}}'
  ```

  Dev mode shows a locally built image (`trade-imports-trade-imports-plants-frontend`,
  no `defradigital/` prefix) and a bind mount from `repos/<repo>/src`.
  `defradigital/…:latest` with no mounts means published images: run
  `tim docker dev`. A plan whose verification needs only published images
  (a change to the stack itself, not to service code) says so.
- **Keep `host.docker.internal` routing.** Containers reach each other
  through `host.docker.internal` on purpose (see
  [Hostname rules](#hostname-rules--no-etchosts-edits-required)). It is what
  lets `-e` run one service natively, and CI runs the same way. Never change
  it or propose changing it. A call through it can fail fast with
  `ConnectTimeoutError … 192.168.65.254:8091, timeout 10000ms`. The
  `10000ms` is misleading: it is undici's configured connect timeout, not
  how long the call waited. In the case seen, the page returned a 500 after
  532ms. `host.docker.internal` resolves to an IPv4 and an IPv6 address.
  Node's happy-eyeballs connect gives each address about 250ms, and when
  neither answers in that window it throws `AggregateError` (`ETIMEDOUT`),
  which undici relabels as `ConnectTimeoutError` with its own timeout in the
  message. The 250ms is Node's process-wide default, so it hits every client
  in a service, not only `fetch`: in the frontends the JWKS fetch at sign-in
  (Wreck) failed the same way. Fix it once for the whole process: call
  `net.setDefaultAutoSelectFamilyAttemptTimeout(1000)` before the server is
  created, which covers Wreck, Bell and `fetch`. Where a call can safely be
  tried again, add a connect-only retry in its client, as the frontends'
  `backendFetch` does: a 2-second connect timeout and one retry when the
  connection was refused or never opened, with a log line for the retry.
  Never weaken a test assertion to hide it.
- **A shell export does not reach a container.** Compose passes a variable
  only when a service names it under `environment:` or interpolates it
  (`${NAME:-default}`). To change a setting for an experiment, add it to the
  service's `environment:` block, then check it arrived with
  `docker exec <container> printenv NAME` before trusting the result.

## Stand up / tear down

```bash
tim docker up                                # all services on :latest
tim docker up -b feat/EUDPA-123              # branch tag where published, latest elsewhere
tim docker dev                               # build the repo-backed services from local source
tim docker up --perf                         # published images, both stubs on STUB_PROFILE (default sla)
tim docker up -e backend                     # run backend in IntelliJ / npm; rest in docker
tim docker up --profile frontend --profile infrastructure --profile database
                                             # only those profiles; intended for "running other tiers natively"
tim docker up --help                         # every flag

tim docker down                       # down --volumes --remove-orphans, every profile included
tim docker restart ...                # stop, then start as tim docker up does (takes -b / -e / -d / --profile)
tim docker bounce-backend             # rebuild the backend image and recreate its container — picks up a pom.xml/dependency change
tim docker service rebuild <service>...  # --dev stack: rebuild these images from local source, recreate them, wait for healthy
tim docker service restart <service>...  # --dev stack: restart these containers (same ids), wait for healthy
```

Images are pulled fresh on every run (`--pull always`).

## Compose file layout

Services live in overlay files; `compose.yml` is just the project
name anchor. `tim docker up` `-f`-stacks all of them automatically.

| File | Services | Profile |
|---|---|---|
| `compose.yml` | (`name:` only) | — |
| `database.compose.yml` | `mongodb` | `database` |
| `infrastructure.compose.yml` | `floci`, `floci-init`, `redis`, `cdp-uploader` | `infrastructure` (`redis` is in `idm` too) |
| `infrastructure.compose.yml` | `mssql`, `servicebus-emulator` (Azure Service Bus emulator the dynamics-gateway talks to), `toxiproxy` (sits in front of servicebus-emulator; lets you sever/restore the gateway's ASB connection for DLQ testing) | `servicebus` |
| `stubs.compose.yml` | `trade-imports-defra-id-stub`, `trade-imports-stub` | `stubs` |
| `stubs.compose.yml` | `trade-imports-idm-stub` (:3200), the IDM stub | `idm` (opt-in, see below) |
| `backend.compose.yml` | `trade-imports-animals-backend`, `trade-imports-dynamics-gateway`, `trade-imports-reference-data`, `trade-imports-address-book`, `trade-imports-ins-backend`, `trade-imports-plants-backend` | `backend` |
| `backend.compose.yml` | `trade-imports-auth` (:8092), the INS auth service | `auth` (opt-in, see below) |
| `frontend.compose.yml` | `trade-imports-animals-frontend`, `trade-imports-ins-administration`, `trade-imports-ins-frontend`, `trade-imports-routing-proxy`, `trade-imports-plants-frontend`, `animals-frontend-nginx` | `frontend` |
| `security.compose.yml` | `zap` (OWASP ZAP daemon for the tests repo's `security`/`security:active` Playwright profiles) | `security` (opt-in, see below) |
| `monitoring.compose.yml` | `prometheus` (:9090), `grafana` (:3030) — local view of Micrometer meters | `monitoring` (opt-in, see below) |
| `dev.compose.yml` (--dev only) | build/target/volumes overlay for the locally-built services — every repo-backed service except `trade-imports-defra-id-stub`, which always runs from its published image. `trade-imports-idm-stub` is built only when the `idm` profile runs, and `trade-imports-auth` only when the `auth` profile runs, with no source mounted, so a change to it needs a rebuild | — |
| `perf.compose.yml` (--perf only) | sets `STUB_LATENCY_PROFILE=${STUB_PROFILE:-sla}` on `trade-imports-stub` and `trade-imports-defra-id-stub` | — |

## The nginx sidecar in front of the animals frontend

`animals-frontend-nginx` holds host port 3000, so the browser reaches
`trade-imports-animals-frontend` through it rather than directly. It reproduces
the CDP `nginx-upstreams` sidecar that every deployed service gets, which is two
body-size caps:

- **10M on every path except `/upload-and-scan`.** An oversized POST to an
  ordinary route comes back as a bare nginx 413 before the app sees it, so a
  local 413 with nothing in the frontend's log is this cap, not hapi's
  `payload.maxBytes`.
- **2304M on `/upload-and-scan`**, proxied straight to `cdp-uploader:7337`. That
  is how the browser's file POST gets past both the 10M cap and the frontend
  itself.

Config is `config/nginx/animals-frontend.conf`; the full upload sequence is in
[`workareas/shared/document-upload-flow.md`](../../workareas/shared/document-upload-flow.md).

Excluding the frontend takes the sidecar with it, leaving neither the cap nor
the bypass — see [`--exclude` (`-e`) labels](#--exclude--e-labels).

## Choosing between `-d`, `-e`, and `--profile`

| Want to… | Use |
|---|---|
| Run the full stack from published Dockerhub images | `tim docker up` (no flags) |
| Pull a published branch tag for one or more repos | `tim docker up -b feat/X` |
| Edit source and see changes (the services the [`--dev` caveats](#--dev-caveats) list as hot-reloading) | `tim docker dev` |
| Run the stack as a performance target (stubs at their SLA latency) | `tim docker up --perf`, or `tim docker perf` to also take the lease |
| Run one repo-backed service natively from your IDE, rest in docker | `tim docker up -e backend` |
| Run a whole tier natively (e.g. backend on the host, mongo + frontend in docker) | `tim docker up --profile frontend --profile infrastructure --profile database` |
| Pick up a Java `pom.xml`/dependency change under `--dev` (source edits hot-reload in the backend, stub, reference-data, address-book, ins-backend and plants-backend; the gateway needs a restart and the auth service a rebuild, see [`--dev` caveats](#--dev-caveats)) | `tim docker bounce-backend` for the backend, `tim docker service rebuild <service>` for any other service, or `tim docker dev` for all of them |

`--branch` and `--dev` are mutually exclusive (hard error). The other flags
compose freely, and `--perf` composes with every other flag.

## `--exclude` (`-e`) labels

Repeatable. Valid: the labels in `SERVICES` in `tim/src/stack/definition.js`,
which `tim docker up --help` lists.
Excluded services skip the Dockerhub probe and stay out of the stack — start
them yourself; the rest of the stack reaches them via
`host.docker.internal:<port>`.

**Excluding a service also removes its sidecar**, so one label can take two
services out. Left in, the sidecar would hold the port the natively-run service
binds and forward to a container that is no longer up. `SIDECARS` in `tim/src/stack/definition.js` holds the pairings and the run
prints each removal in its startup summary.

| Service label | Sidecar removed with it | What a host-side run loses |
|---|---|---|
| `frontend` | `animals-frontend-nginx` | host port 3000 is the natively-run frontend's, and `/upload-and-scan` is no longer proxied to `cdp-uploader` (so neither the 10M cap nor the 2304M bypass applies) |

So `-e frontend` cannot upload a document in real mode: the page hands the
browser the same-origin path `/upload-and-scan/{uploadId}` and hapi has no
route for it, so the POST 404s. Run the native frontend with `STUB_MODE=true`,
which serves `/stub-upload-and-scan/{uploadId}` from the app itself, or leave
the frontend in the stack whenever the journey under test uploads a document.

Ports for host-side runs: frontend 3000, admin 3001, ins-frontend 3002,
plants-frontend 3003, routing-proxy 3004, defra-id-stub 3007, backend 8085, reference-data 8086,
stub 8087, gateway 8088, address-book 8089, ins-backend 8090, plants-backend 8091, and the IDM stub
3200 when `--profile idm` starts it, and the auth service 8092 when `--profile auth` does.

EUDPA-390 (address lookup spike, dev/local only): the STS simulator in `trade-imports-stub`
gets its own dedicated port, 8098 — the AWS SDK's `GetWebIdentityToken` always POSTs to the
root path of its endpoint override, so it can't share a sub-path on 8087 with the other
simulators. Published in `stubs.compose.yml` alongside 8087.

## `--profile` semantics (strict)

Repeatable. Valid: `database`, `infrastructure`, `servicebus`, `stubs`, `backend`, `frontend`, `monitoring`,
`security`, `idm`, `auth`. Defaults to `database`, `infrastructure`, `servicebus`, `stubs`, `backend` and
`frontend`; `security`, `monitoring`, `idm` and `auth` are opt-in and start only when named (the `servicebus` profile brings up mssql
+ the ASB emulator that the dynamics-gateway connects to). Strict — if you pass only
`--profile frontend`, compose won't auto-include `database` even though frontend depends_on
redis (which in turn depends on `infrastructure` services). Spell out the dependency
chain you need.

`--with <profile>` (repeatable) adds an opt-in profile to the default set, or to the
`--profile` set when one is named: `tim docker up --with idm --with auth` starts the
default profiles plus those two. It takes only opt-in profiles.

`security` is opt-in because nothing in the default stack depends on ZAP, so a plain
`tim docker up` never starts it; request it explicitly with `--profile security`. Bring-up is additive:
`tim docker up` always calls `up` with an explicit, resolved service list and never runs
`down`, so running `--profile security` against an already-running default stack starts
only the `zap` container and leaves everything else untouched.

Intended use: running a tier natively. Example — backend in IntelliJ, rest
in docker:

```bash
tim docker up --profile frontend --profile infrastructure --profile database --profile stubs
# ... then in IntelliJ: run trade-imports-animals-backend with SPRING_PROFILES_ACTIVE=local
```

## Simulating an ASB outage (notification DLQ testing)

`trade-imports-dynamics-gateway`'s `AZURE_SERVICE_BUS_CONNECTION_STRING` points at
`toxiproxy`, not `servicebus-emulator`, directly — a thin AMQP proxy
(`docker/stack/toxiproxy/toxiproxy.json` defines the single `servicebus` proxy,
`5672 → servicebus-emulator:5672`). Disabling the proxy severs the gateway's live
connection instantly (no emulator restart, no reconnect delay) and is the
recommended way to drive a message into the notification DLQ locally:

```bash
# sever — existing connections drop, new ones refuse
curl -X POST http://localhost:8474/proxies/servicebus -H 'Content-Type: application/json' -d '{"enabled": false}'

# restore
curl -X POST http://localhost:8474/proxies/servicebus -H 'Content-Type: application/json' -d '{"enabled": true}'
```

With the proxy disabled, `QueueMessageSender` sees connection failures classed as
transient, so the SQS message is redelivered up to the queue's `maxReceiveCount`
(3, set in `repos/trade-imports-dynamics-gateway/servicebus/setup-notification-pipeline.sh`)
before SQS itself moves it to the DLQ (`GET /dlq/notifications` on the gateway to
check depth). Restoring the proxy does not auto-redeliver already-DLQ'd
messages — call `POST /dlq/notifications/replay-all` (guarded by the
`Trade-Imports-Animals-Admin-Secret` header) to move them back onto the source
queue once ASB is reachable again.

This needs the whole stack, or a `--domain` run that puts the gateway beside
the animals backend. A `--domain` run starts only the profiles holding its
services, so on its own the `admin-animals-dlq` domain runs the
gateway with no Service Bus behind it, because nothing in that domain sends it
an event to forward.
See [`docs/analysis/local-stack-domain-subsets.md`](../../docs/analysis/local-stack-domain-subsets.md#the-dlq-domain-without-service-bus).

## Running the local ZAP security profile

```bash
tim docker up                     # default stack first, as normal
tim docker up --profile security   # additive: brings up just zap
cd repos/trade-imports-ins-tests
npm run test:docker-compose:security              # passive scan
npm run test:docker-compose:ins:security          # passive scan, one domain
npm run test:docker-compose:security:active       # passive + active scan, every domain
```

See `repos/trade-imports-ins-tests/docs/security.md` for the full local
workflow, what is scanned and how the run is gated. It's opt-in unlike
`toxiproxy` because it's a heavy scanner nobody wants brought up by a plain
`tim docker up`, and it needs `network_mode: host` because the app frontends'
OIDC redirect URLs are hardcoded to `localhost` — same constraint as the
hostname rules below.

## Looking at service meters locally (monitoring profile)

```bash
tim docker dev                    # ins-backend built from source (it carries the Prometheus endpoint)
tim docker up --profile monitoring  # additive: brings up prometheus + grafana
open http://localhost:3030                         # anonymous admin; opens on the address lookup dashboard
```

Prometheus scrapes `host.docker.internal:8090/prometheus` every 5s, so it works
whether ins-backend runs in docker or natively. That endpoint exists only under
ins-backend's `local` profile; every other environment keeps the plain registry.

Deployed environments use CDP's Grafana over **CloudWatch**, fed by
`EmfMetricsPublisher`. This local pair reads **Prometheus** instead: the meter
names match dev, but the queries don't, so a dashboard here is for checking
meters, not for promoting. Config lives in `docker/stack/monitoring/`.

## Signing in through the IDM stub (idm profile)

The `idm` profile runs `trade-imports-idm-stub`, our copy of the IDM
(Defra Customer Identity) team's stub (see
[`docs/repos/trade-imports-idm-stub.md`](../../docs/repos/trade-imports-idm-stub.md)),
on port 3200. Nothing in the default stack uses it, so a plain
`tim docker up`, and every repo's PR e2e shards, leave it out. Start it beside
a running stack, or on its own:

```bash
tim docker up --profile idm
```

It keeps its accounts in memory, loaded from the seed file its image carries,
and its sign-in sessions and auth contexts in the stack's Redis, under the
`trade-imports-idm-stub:` key prefix. It waits for Redis to be healthy before
it starts. Redis is in the `idm` profile as well as `infrastructure`, so
`--profile idm` alone starts both.

- **Image or source.** `tim docker up` pulls
  `defradigital/trade-imports-idm-stub`: with `--branch`, the branch tag when
  the stub repo has published one, else `latest`. `tim docker dev --with idm`
  builds it from `repos/trade-imports-idm-stub` instead, with its `src/`
  mounted and `node --watch` restarting it on a save.
- **A run from published images needs a `latest` or branch tag of the
  stub.** The stub repo's `main` publishes `latest`, and a pull request's
  "Publish Branch Image" run publishes its branch tag, which `--branch`
  naming that branch picks up. With neither, use `tim docker dev --with idm`.
- **A stub change runs the contract tests.**
  `.github/workflows/idm-contract-tests.yml` starts this stub through tim
  with `--branch` and runs `trade-imports-ins-frontend`'s
  `npm run test:contract` against it, checking the workspace and that repo
  out on the same branch name, or `main` when one has none. It runs in two
  places:
  - A pull request here that changes `docker/stack/`, how tim starts the
    stack, or the workflow itself. Its `IDM contract tests` check reports on
    every pull request, passing when nothing needed running.
  - A pull request in `trade-imports-idm-stub`. That repo's
    `idm-contract-tests.yml` calls this workflow once "Publish Branch Image"
    has published the pull request's image, and reports an
    `IDM contract tests` check on it, as its `E2E Tests` caller does. The
    caller runs from the stub repo's `main`, and calls this workflow's
    `main`.
- **Healthcheck.** A `wget` of `/health`, which answers while the process
  runs. `/health/ready` also checks Redis.
- **Settings.** `USE_SINGLE_INSTANCE_CACHE=true` and `REDIS_TLS=false`, since
  the published image sets `NODE_ENV=production`. With a single Redis the stub
  needs no `SIGNING_KEY` or `OIDC_COOKIE_KEYS`: it makes a signing key at
  start-up and uses a development cookie key.
- **Not fingerprinted by the gate.** `tim build gate` refreshes the dev
  services it started, so it leaves out a service the dev overlay puts only in
  opt-in profiles, as it does the stub.
- **OIDC clients.** It registers `trade-imports-auth`, the INS auth service,
  whose redirect is the routing proxy's `http://localhost:3004/auth/next/callback`,
  and `ins-frontend-contract`, the contract tests' client, whose redirect is
  `http://localhost:3002/auth/callback`.
- **Signing in.** The stub's login page asks only for an email address or
  CRN, with no password. Discovery is at
  `http://localhost:3200/b2c_1a_signupsignin/.well-known/openid-configuration`
  (the stub knows only the `b2c_1a_signupsignin`, `…alt` and `…sfi` policies).
- **The Admin API** reads accounts only (`GET /admin/accounts`,
  `GET /admin/accounts/{sub}`), with header `api-key: stack-idm-admin-key`.

### Test users

The stub loads its users from the seed file in its image,
`data/accounts.json` in `trade-imports-idm-stub`, every time it starts. To
add or change a user, change that file in a pull request to the stub. The
seed file holds Luke Skywalker and the five `ins-contract.*@example.test` users
trade-imports-ins-frontend's IDM contract tests sign in.

Test users are Star Wars characters, so people remember who belongs where.
Luke Skywalker plays the part John Doe plays in the INS auth scenario pages:

| Scenario pages | Seed | Luke's roles for the INS service |
|---|---|---|
| John Doe | Luke Skywalker, `luke.skywalker@example.com` | |
| Northgate Produce Ltd | Rebels | `Notifier`, status 3 (approved) |
| Riverside Imports Ltd | Jedi | `Notifier`, status 3 (approved) |
| The unnamed third organisation | Empire | `Notifier`, status 2 (Pending) |

- Rebels is Luke's first relationship, so a sign-in that sends no
  `relationshipId` makes Rebels current. The stub has no organisation picker.
- Every id is fixed: users `0000000a-…-00000000000N`, organisations
  `0000000b-…-00000000000N` (1 Rebels, 2 Jedi, 3 Empire), relationships
  `0000000c-…-0000000000UO` (user U at organisation O), contacts
  `0000000d-…-00000000000N`. A second character at Rebels reuses Rebels'
  `organisationId` with a `relationshipId` of their own.
- Every role is for service id `b6f7b9be-4b3e-4b1a-9c3a-111111111111`.
- Each user holds one role at each organisation, named `Notifier` until
  INS's role names are known.

### Signing in end to end through the auth service (auth profile)

The `auth` profile runs `trade-imports-auth`, the INS auth service, on port
8092. It signs users in through the IDM stub, and the browser reaches it
through the routing proxy and ins-frontend, so start the default profiles
with both:

```bash
tim docker up --branch <your-branch> --with idm --with auth
```

`--with` adds an opt-in profile to the default ones, and tim refuses it
beside `--domain`. `--profile idm --profile
auth` instead starts only those two, and leaves every other container as it
is: a front door from an earlier start keeps running its old image.

- **Image or source.** `tim docker up` pulls
  `defradigital/trade-imports-auth`: with `--branch`, the branch tag when the
  auth repo has published one, else `latest`. A pull request's "Publish
  Branch Image" run publishes its branch tag. `tim docker dev --with idm
  --with auth` builds it from `repos/trade-imports-auth` instead. Nothing is
  mounted and nothing reloads it, so after an edit run
  `tim docker service rebuild trade-imports-auth`. To run it from your IDE,
  leave it out with `-e auth`.
- **Its own profile, not `idm`.** The IDM contract tests start only the IDM
  stub and Redis, and need no auth service or Mongo.
- **The chain.** The browser opens `http://localhost:3004/auth/next/sign-in`
  on the routing proxy, which sends every path but `/administration/...` to
  ins-frontend. The front door asks the auth service to begin a sign-in, and
  sends the browser
  to the stub's login page on `localhost:3200`. Enter
  `luke.skywalker@example.com`. The stub sends the browser back to
  `localhost:3004/auth/next/callback`, the auth service completes the sign-in,
  and the front door sets `__Host-ins-session` and returns Luke to `/`.
- **Choosing an organisation.** `http://localhost:3004/auth/next/stub-users`
  lists each user and organisation the stub holds, and signs in with that
  organisation's `relationshipId`.
- **Seeing the session.** `http://localhost:3004/administration/next/session`
  reaches ins-administration's `/next/session` through the routing proxy, which
  strips `/administration` and sends it in `X-Forwarded-Prefix`. The page asks
  the auth service to check `__Host-ins-session`, and shows the name,
  organisation, roles and last-seen time. With no session it sends the browser
  to sign in, and back to the page. Through the proxy it is unstyled: its
  stylesheets are at root `/public` paths, which the proxy sends to
  ins-frontend. ins-administration's `TRADE_IMPORTS_AUTH_URL` and
  `INS_PUBLIC_BASE_URL`, and the proxy's
  `UPSTREAM_TRADE_IMPORTS_INS_ADMINISTRATION_URL`, are set whatever profiles
  run.
- **The proxy's routing** comes from its
  `cdp-nginx/local/trade-imports-ins-frontend.json` and the
  `UPSTREAM_<SERVICE>_URL` overrides in `frontend.compose.yml`.
  [`docs/repos/trade-imports-routing-proxy.md`](../../docs/repos/trade-imports-routing-proxy.md)
  says how it routes, how to add a location, and which images still read the
  `TRADE_IMPORTS_INS_*_INTERNAL_URL` pair.
- **The front door's settings** (`TRADE_IMPORTS_AUTH_URL`,
  `INS_PUBLIC_BASE_URL`, `IDM_STUB_ADMIN_URL`, `IDM_STUB_ADMIN_API_KEY`) are set
  on ins-frontend whatever profiles run. Without `--with idm --with auth`,
  `/auth/next/*` answers the unable-to-sign-in page; nothing links to it, and
  the `/auth/*` sign-in is untouched. The sign-in needs ins-frontend and
  routing-proxy images that carry `/auth/next`: start with `--branch` as
  above, or `--dev`.
- **Its stack-only values:** the client secret `stack-auth-client-secret`, and
  a sealing key that is the Base64 of `stack-only-session-sealing-key32`, at
  key version 1 (`SESSION_SEALING_KEY_VERSION`), which the e2e specs expect.
  Deployed keys are CDP secrets.
- **Its data:** the `trade-imports-auth` database: `signInRoundTrips` (10
  minutes) and `sessions`, each with a TTL index on `deleteAt`.

## Performance mode

`tim docker up --perf` starts the stack as a performance target: both stubs
(`trade-imports-stub` and `trade-imports-defra-id-stub`) answer with a latency
profile instead of none. `perf.compose.yml` sets `STUB_LATENCY_PROFILE` from
`STUB_PROFILE`, which defaults to `sla`. The other allowed value is
`zero-delay`; anything else exits 2 before anything starts.

```bash
tim docker up --perf                       # published images, stubs on sla
STUB_PROFILE=zero-delay tim docker up --perf
tim docker perf                                           # the same, and takes the stack lease as "perf <this clone's path>"
tim docker lease status                                   # ... leased to "perf <path>" (perf mode, stubs on sla, ...)
tim docker lease release --holder "perf <this clone's path>"  # take it down
curl -s http://localhost:8087/latency-profiles            # trade-imports-stub
curl -s http://localhost:3007/latency-profiles            # defra-id-stub
```

`--perf` uses the published images unless you also pass `-d`. `tim docker perf`
takes the lease in mode `perf`, so a stack leased to a build, or up with no
lease, is refused and left alone. The gate's stack, and any stack started
without `--perf`, keeps both stubs on `zero-delay`. Never use perf mode for E2E
runs.

## Running E2E tests against this stack

```bash
tim docker dev                          # local changes under repos/; tim docker up for published images only
cd repos/trade-imports-ins-tests
npm run test:docker-compose             # every domain
npm run test:docker-compose:plants      # one domain; tim docker domain list names them
```
To run what a repo's PR runs, look up its entry in [`config/e2e-tests-pr-scope.json`](../../config/e2e-tests-pr-scope.json). How the suites and tags are applied: [`docs/testing/e2e-tests-gh-actions.md`](../../docs/testing/e2e-tests-gh-actions.md).

## Lifecycle commands live in `tim/src/stack/`

- `tim docker up` and `tim docker dev` (`tim/src/stack/start.js`) read their
  flags in `flags.js`, stage the init scripts in `stage-init-scripts.js`,
  look for branch images on Dockerhub, download images early and side by
  side, start mongo first (retrying it, `MONGO_UP_ATTEMPTS` times,
  `MONGO_RETRY_BACKOFF_SECONDS` apart), then start the rest and wait until
  healthy. With `-b`, they look once more after the stack is healthy and
  recreate any service whose branch image appeared or changed meanwhile.
- `tim docker down`, `tim docker restart`, `tim docker bounce-backend` and
  `tim docker service` run from tim too, with the compose files and profiles
  in `tim/src/stack/definition.js`. `down` names every profile, the opt-in
  `security`, `monitoring`, `idm` and `auth` ones too, so nothing is left running.
  `restart` takes the stack down the way `down` does, then starts it the
  way `tim docker up` does with its flags, even when the stop fails.
- CI starts the stack with `node tim/src/cli.js docker up --branch <name>`,
  after `npm ci` in `tim/`.
- `tim docker service rebuild|restart <service>...` touches only the named
  services of a running `--dev` stack (`--no-deps`), with the same compose
  files and profiles `tim docker dev` uses, and blocks until they report
  healthy. It does not re-stage init scripts.

### How `tim build gate` uses the stack

The gate always leases the stack in dev mode and never passes `--perf`, so
both stubs stay on `zero-delay`.

The gate runs in three layers, each after the one before has finished.
Layer one is every unit and FIT rung (repos at the same time). Layer two is
every rung gates.json marks `exclusive` — the k6 performance suite — alone,
so a performance test never shares the machine with another test. Layer
three is the Playwright E2E rungs, one after another. Neither E2E layer
competes with unit tests, FIT suites or `mvn verify` for CPU. Taking the
lease and starting or refreshing the stack overlaps layer one, so the stack
is usually ready by the time layer two starts.

When the gate's holder already leases the stack, the gate does not rerun
`tim docker dev`. The lease (`tim docker lease`) records two fingerprints
for each service in `dev.compose.yml` that has a `build.context`, except one
whose overlay `profiles` are all opt-in, such as the IDM stub, since a dev
stack runs it only when one of them is named:

- **build** — every file git tracks or sees as untracked in the service's
  repo, outside the bind-mounted `src/`, as it is on disk (so `package.json`,
  `package-lock.json`, `pom.xml`, `Dockerfile`, `docker/dev-run.sh`, webpack
  config, tests outside `src/` and so on);
- **source** — the same, inside the bind-mounted `src/`.

Each file is hashed the way git hashes a blob, so a file on disk that matches
the index gives the same id as its index entry, whatever git's stat cache
says about it.

On reuse it compares them with the working tree now. Build changed (or
either build fingerprint is unknown: a lease written before fingerprints
were kept, or a folder git cannot read) →
a `tim docker service rebuild` of it, run in-process, then the lease records
the new container ids. Only source changed → a `tim docker service restart`
of it, so E2E never runs against a
service still part-way through a hot reload. Nothing changed → left alone.
A service whose overlay lists others under `x-refresh-with` keeps their
answers in memory, so it is restarted whenever one of them is rebuilt or
restarted. The lease also records one fingerprint of the workspace's own
stack files (`docker/stack` and `tim/src/stack`, less the generated
`docker/stack/.staged`, written on every start, and test files): a stack
started before a change to them is not the stack they now describe, so the
gate starts it again.
The gate result's `stack.refresh` lists what was rebuilt, restarted and
left, with the logs. Changes to staged init scripts (Floci, Mongo seeds,
the ASB config) are not picked up on reuse: they only run on a fresh stack.

## Init-script ownership and staging

AWS resource creation belongs to the service that needs the resources; the
stack invokes the repo-owned script rather than keeping its own copy:

| Script | Owner | Path in owning repo |
|---|---|---|
| Mongo replica-set init (`10-database-setup.js`) | workspace | `docker/stack/scripts/mongodb/` |
| Floci provisioning (`start-floci.sh`) | backend | `compose/start-floci.sh` |
| ASB emulator entity config (`servicebus-config.json`) | dynamics-gateway | `servicebus/servicebus-config.json` |
| ZAP Automation Framework plans (`automation-*.yaml`) | tests repo | `zap/automation-*.yaml` |

Starting the stack (`tim/src/stack/stage-init-scripts.js`) refreshes `docker/stack/.staged/` — generated,
gitignored, never edit it — from `repos/<repo>/` when present, sparse-fetching
the paths from GitHub when not (CI checks out only the workspace repo; the
fetch tries the `--branch` ref first, then the default branch). One
concurrent job per owning repo, and the ZAP plans are staged only when
`--profile security` is requested — nothing else mounts them. It clears
each staged subdirectory's *contents*, not the subdirectories
themselves — the `zap` one is bind-mounted whole into a long-running
container designed to be left up across repeated calls, and deleting +
recreating the directory node (rather than just what's inside it) would
orphan that mount. The compose files mount `./.staged/mongodb` (flat — the
mongo image only executes top-level init files), `./.staged/floci`,
`./.staged/servicebus`, and `./.staged/zap` (this last one as a whole
directory, for the same reason).

## `--dev` caveats

- Node services (frontend, admin, ins-frontend, routing-proxy, plants-frontend): hot-reload via nodemon on the bind mount
  of `src/`, and of `cdp-nginx/` for the routing proxy, so a routing-file edit reloads it too. Just save and refresh.
- Java backend, stub, reference-data, address-book, ins-backend and plants-backend: hot-reload via Spring Boot DevTools.
  Each `dev-run` image runs `docker/dev-run.sh`, an mtime-poll loop that
  recompiles `src/ → target/classes` on save, then touches a trigger file so
  DevTools restarts the Spring context in ~1-2s. Just save — no
  `tim docker bounce-backend` for routine `.java` edits.
  - A `pom.xml`/dependency change needs the image rebuilt (the
    `dependency:go-offline` layer is baked at image-build time):
    `tim docker bounce-backend` rebuilds and recreates the backend,
    `tim docker service rebuild <service>` any other Java service. Edits
    outside the watched source tree are likewise not picked up in place.
  - DevTools is scoped `optional` in each pom and excluded from the repackaged
    jar, so the published `development`/`production` images never carry it.
- Java gateway: has a `dev-run` stage with a source mount but no recompile
  loop, so source edits are only picked up on a container restart. Wiring it to
  the same `docker/dev-run.sh` pattern is a follow-up.
- Java auth service (`trade-imports-auth`): built from its `development`
  target with no source mount and no reload, so every edit needs
  `tim docker service rebuild trade-imports-auth`.

### Template caching in `--dev`

The Node frontends cache Nunjucks templates in two layers: nunjucks' own
cache, which covers every `extends`, `include` and `import`, and
`@hapi/vision`'s cache of the top-level view named in `h.view()`. Both follow
`NUNJUCKS_NO_CACHE`. `frontend.compose.yml` defaults it to `false`, so
published images cache, which saves about a third of E2E time.
`dev.compose.yml` sets `NUNJUCKS_WATCH=false` for every frontend, and
`NUNJUCKS_NO_CACHE=true` for admin and ins-frontend, and `false` for the
animals and plants frontends. The two files disagree on purpose.

- **The animals and plants frontends cache in dev mode.** Their nodemon
  restarts the app on every `.njk` save, which rebuilds both caches, so a
  cached template is never stale. With the cache off, every GOV.UK macro call
  re-reads and recompiles its `template.njk`. Their address-book pickers list
  every record on one page, each row with its own `govukRadios`, so with the
  cache off one picker with a few hundred records costs half a second or more
  of the event loop, and the cost grows as the E2E run adds records. It timed
  out the plants amendment specs. In animals the pickers averaged over
  2 seconds a page across a full E2E run, against about 100ms for the cached
  plants pickers.
- **A starved event loop looks like a network fault.** Node gives each
  connect attempt 250ms. A frontend busy rendering misses that timer, so its
  backend calls fail with `ETIMEDOUT` in `internalConnectMultiple`, and a
  browser that has given up on a slow page leaves a `write EPIPE`. Look for a
  slow route before suspecting the backend.
- **Dev mode otherwise turns the cache off rather than watching it.** The nunjucks
  watcher clears only nunjucks' cache. vision reads the top-level view itself,
  so with cache on and watch on, partials refresh while `h.view()` templates
  go stale, and a stale page looks like a broken edit. With the cache off a
  watcher has nothing to clear, so it stays off as well.
- **Never set `NODE_ENV=production` to get the cache.** It also turns on
  secure cookies, Redis TLS and the secure context, which break a stack on
  `http://localhost`.
- **Keep `noCache` as it is.** `nunjucks.noCache` with
  `default: isDevelopment` is CDP template code. Do not turn it into a
  positive flag. Local `npm run dev` needs no env var: the default already
  turns the cache off.
- **A nodemon restart fakes a passing cache experiment.** The animals and
  plants frontends run nodemon with `--ext js,json,njk`, so a template save
  restarts the app and rebuilds both caches. An experiment that reads only
  the rendered page then passes for the wrong reason. Compare the app
  process's age with its parents' (`ps`) before believing a live-reload
  result. admin and ins-frontend use `--ext js,json`: they never restart on a
  template save, so they are the clean test bed, and they get no live
  template reload.
- **This is not a bind-mount problem.** A save on the host does reach a file
  watcher inside the container on macOS. Do not reopen it as one.

## Hostname rules — no `/etc/hosts` edits required

Three hostnames, used for different audiences:

- **Browser-visible URLs** use `localhost`. Playwright base URLs,
  `DEFRA_ID_REDIRECT_URL`, `DEFRA_ID_SIGN_OUT_REDIRECT_URL`, and the
  stub's `WELL_KNOWN_HOST_OVERRIDE`. The dev machine resolves these
  natively.
- **Inter-container URLs** use `host.docker.internal` (auto-injected
  inside containers by Docker Desktop). Mongo, redis, floci, the
  cdp-uploader, the frontend's server-side `DEFRA_ID_OIDC_CONFIGURATION_URL`
  fetch. This is the default, because it resolves whether the service at the
  other end runs in docker or natively under `-e`.
- **Hops that never leave the compose network** use the compose service name:
  the animals frontend's `CDP_UPLOADER_BASE_URL`, and both upstreams in
  `config/nginx/animals-frontend.conf`. Reach for this only where neither end
  can be run on the host — `cdp-uploader` has no `-e` label, and the nginx
  sidecar is removed when the frontend is excluded. Wherever `-e` could put one
  end natively, use `host.docker.internal` instead.

The OIDC token endpoint sits across both audiences. The
`trade-imports-defra-id-stub` handles this itself: when
`WELL_KNOWN_HOST_OVERRIDE=http://localhost:3007`, the discovery doc it
returns has `authorization_endpoint`/`end_session_endpoint` on `localhost`
(browser-friendly) AND `token_endpoint`/`jwks_uri`/`issuer` automatically
rewritten to `host.docker.internal` (server-friendly). See
`repos/trade-imports-defra-id-stub/src/open-id/host.js`.

The animals, plants and admin frontends' `browserFacingHostnameRewrite` is
`enabled: true` so the sign-out URL (built from
`DEFRA_ID_OIDC_CONFIGURATION_URL`, which uses `host.docker.internal` for the
server-side fetch) gets flipped back to `localhost` before being handed to the
browser. The INS frontend's `browserFacingHostnameRewrite` flips the
sign-out link and the CSP form-action origin to `localhost`. It also decides
which hostname the server-side token and key endpoints follow: the discovery
hostname, `host.docker.internal` in the stack.

| Service | Env | Value |
|---|---|---|
| animals frontend / ins administration | `DEFRA_ID_OIDC_CONFIGURATION_URL` | `http://host.docker.internal:3007/…` (server-side) |
| animals frontend / ins administration | `DEFRA_ID_REDIRECT_URL` | `http://localhost:{3000,3005}/auth/sign-in-oidc` (browser) |
| animals frontend / ins administration | `DEFRA_ID_SIGN_OUT_REDIRECT_URL` | `…/auth/sign-out-oidc` (browser) |
| animals / plants frontend / ins administration | `DEFRA_ID_BROWSER_FACING_HOSTNAME_REWRITE_ENABLED` | `true` (flips h.d.i. → localhost for browser-visible sign-out URL) |
| ins frontend | `DEFRA_ID_BROWSER_FACING_HOSTNAME_REWRITE_ENABLED` | `true` (flips h.d.i. → localhost for the browser-visible sign-out URL and the CSP form-action origin; keeps the server-side token and key endpoints on h.d.i., the discovery hostname) |
| ins frontend | `TRADE_IMPORTS_{ANIMALS,PLANTS}_FRONTEND_URL` | `http://localhost:{3000,3003}` (browser follows the dashboard's journey links) |
| ins frontend | `TRADE_IMPORTS_AUTH_URL` | `http://host.docker.internal:8092` (server-side: the front door begins and completes sign-ins there) |
| ins frontend | `INS_PUBLIC_BASE_URL` | `http://localhost:3004` (browser: every redirect back into INS goes to the routing proxy) |
| ins frontend | `IDM_STUB_ADMIN_URL` | `http://host.docker.internal:3200` (server-side: the stub users page reads the stub's Admin API) |
| defra-id-stub | `WELL_KNOWN_HOST_OVERRIDE` | `http://localhost:3007` (browser endpoints; token endpoint auto-rewrites to h.d.i.) |
| animals / plants frontend | `TRADE_IMPORTS_INS_FRONTEND_URL` | `http://localhost:3002` (browser follows the Address book link) |
| ins administration | `TRADE_IMPORTS_AUTH_URL` | `http://host.docker.internal:8092` (server-side: the session page asks the auth service to check the session) |
| ins administration | `INS_PUBLIC_BASE_URL` | `http://localhost:3004` (browser: the session page sends the browser to sign in on the routing proxy) |
| routing proxy | `UPSTREAM_TRADE_IMPORTS_INS_FRONTEND_URL` | `http://host.docker.internal:3002` (server-side: the proxy sends every unmatched path there; the browser only ever sees `localhost:3004`) |
| routing proxy | `UPSTREAM_TRADE_IMPORTS_INS_ADMINISTRATION_URL` | `http://host.docker.internal:3005` (server-side: the proxy forwards `/administration/*` there, as `/*`) |
| routing proxy, older images | `TRADE_IMPORTS_INS_FRONTEND_INTERNAL_URL`, `TRADE_IMPORTS_INS_ADMINISTRATION_INTERNAL_URL` | `http://host.docker.internal:{3002,3005}` (read only by an image built before the routing file; see [`docs/repos/trade-imports-routing-proxy.md`](../../docs/repos/trade-imports-routing-proxy.md#how-to-run)) |
| auth service | `IDM_DISCOVERY_URL` | `http://host.docker.internal:3200/b2c_1a_signupsignin/.well-known/openid-configuration` (server-side: discovery, keys and the code exchange) |
| auth service | `IDM_BROWSER_FACING_ORIGIN` | `http://localhost:3200` (browser: the authorize URL is moved to it) |
| auth service | `IDM_REDIRECT_URL` | `http://localhost:3004/auth/next/callback` (browser: IDM sends the browser back through the routing proxy) |
| animals frontend | `CDP_UPLOADER_BASE_URL` | `http://cdp-uploader:7337` (compose DNS — the initiate and status calls never leave the network, and cdp-uploader has no `-e` label) |
| animals frontend | `CDP_UPLOADER_CALLBACK_URL` | `http://host.docker.internal:8085/document-uploads/pending/scan-results` (cdp-uploader resolves it from inside its own container, so it needs the backend's published port) |

## Files in this folder

- `compose.yml` — base, just `name: trade-imports`.
- `<role>.compose.yml` — per-role service definitions (see layout table above).
- `dev.compose.yml` — build/target/volumes overlay for `--dev`.
- `perf.compose.yml` — stub latency overlay for `--perf`.
- `shared.env` — env vars loaded by multiple services (mongo URIs, AWS test
  creds, floci endpoints, the truststore cert blob).
- `config/nginx/` — nginx config mounted by the frontend sidecar
  (`animals-frontend.conf`).
- `monitoring/` — Prometheus scrape config and the Grafana dashboards and
  provisioning the `monitoring` profile mounts.
- `toxiproxy/` — the proxy definition that sits in front of the ASB emulator
  (`toxiproxy.json`).
- `scripts/mongodb/` — workspace-owned mongo replica-set init (`10-database-setup.js`).
- `.staged/` — generated by `tim/src/stack/stage-init-scripts.js` on every
  stack start / mongo bounce; gitignored. Contains staged mongo seed fixtures,
  Floci provisioning script (staged from the backend repo), the servicebus
  emulator config, and the ZAP automation plans (staged from the tests repo).

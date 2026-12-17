# EUDPA-879: findings so far

Issues and unknowns the spike has flushed out of the INS auth sequence
diagrams, collected for the findings note. Each says where it was found.

## For the diagrams' owners

- **201 with no Location.** Scenario 0 steps 7 and 16 answer 201 Created, but
  neither the round trip nor the session can be fetched, so there is no
  Location to give. The REST guide pairs 201 with a Location. Keep 201, or
  answer 200? (Review item auth #52.)
- **Reading a session just after sign-in.** The CDP template reads MongoDB from
  secondaries (`MONGO_READ_PREFERENCE:secondary`). The first page load after
  sign-in can reach the session check before the new session reaches a
  secondary, and be refused as `session-unknown`. The session check reads the
  session from the primary. The diagrams don't say which reads must see the
  latest write. (Step 4.1.)
- **The session assertion.** Step 4 decided the session check answers the
  session's fields only. The assertion's format, how it is signed and how a
  backend checks it are still to design. (Step 4 decision 1.)

- **A page under a forwarded prefix links to the wrong place.** Through the
  routing proxy, ins-administration's session page is at
  `/administration/next/session`. Its stylesheets, scripts and navigation links
  are root paths such as `/public/...` and `/`, which the browser asks the proxy
  for, not ins-administration. A service behind a prefix has to build every
  URL it writes from `X-Forwarded-Prefix`, or the proxy has to forward its
  assets too. Scenario 0 step 2 has the proxy set the prefix for a journey but
  doesn't say who uses it, beyond the return path. (Step 4.3.)

- **The browser's `Sec-Fetch-*` can't be passed on under its own names.**
  Scenario 1 step 5 has the journey frontend pass on the browser's
  `Sec-Fetch-*` headers. A Node service's `fetch` sets `Sec-Fetch-Mode: cors`
  for its own request, whatever it is given, so the auth service never saw a
  navigation and no page load moved `lastSeenAt`. Built: the browser's values
  travel as `Ins-Browser-Fetch-Site`, `-Mode` and `-Dest`, beside
  `Ins-Browser-Accept`. That also stops the auth service mistaking a caller's
  own fetch metadata for the browser's. Found by the e2e spec; a test against
  a real local server now holds the client to it. (Step 4.5.)
- **A reload after sign-in never counts as the user's own page load.** A
  reload repeats the original navigation's `Sec-Fetch-Site`. The page the user
  lands on after sign-in was reached by redirects from IDM, so it is
  `same-site` on the stack and `cross-site` against real IDM, and every reload
  of it stays that way. Only a link within INS (`same-origin`) or a typed URL
  or bookmark (`none`) moves `lastSeenAt`. A user who signs in and only
  reloads that page reaches the 30-minute idle point while active. Is that
  acceptable, or should the rule count `same-site`, or count any navigation to
  a document? (Step 4.5.) **Decided (team, 17 December):** keep the
  rule as it is for now; whether to rework it is a later decision.
- **Losing the session cookie doesn't ask the user to sign in again.** IDM
  still holds its own sign-in, so the sign-in round trip completes without a
  login page and the user gets a new INS session. The acceptance criterion
  "deleting the cookie sends Luke back to sign-in" holds, but he never sees
  it. Signing out of INS will need to end IDM's sign-in too, or it signs
  straight back in. (Step 4.5.)

## Costs to know

- **IDM's discovery document and key set** are fetched over the network.
  The auth service caches them for `idm.metadata-cache-ttl` (5 minutes), and
  refetches the key set once when a token names a key it doesn't hold, so a
  key rotation does not refuse sign-ins.

## Running it in CDP dev and test

Checked 15 December, by reading `cdp-app-config`, `cdp-app-deployments`
and CDP's documentation. Nothing below has been tried in CDP yet.

### Where things stand

| Service | dev | test |
|---|---|---|
| trade-imports-auth | Config file empty; not deployed | Same |
| IDM stub (`trade-imports-idm-stub`) | Repo made; not yet deployed | Same |
| routing proxy | Deployed; no forwarding settings, so it forwards nothing | Same |
| ins-frontend | `/auth/next` off: no `TRADE_IMPORTS_AUTH_URL` or `INS_PUBLIC_BASE_URL` | Same |
| ins-administration | `/next/session` off: same two settings unset | Same |

So merging the spike changes nothing in CDP: every new route stays off until
its settings are set.

### What signing in through real IDM (cpdev) needs

1. **An IDM client for the auth service in cpdev**, with two redirect URIs,
   `https://trade-imports-routing-proxy.{dev,test}.cdp-int.defra.cloud/auth/next/callback`.
   That gives the client id, the client secret and INS's IDM service id. It
   may already exist; we think not. The IDM team registers it, and that may
   take time. Adding the two redirect URIs to ins-frontend's existing IDM
   client would be quicker, but a client of the auth service's own is cleaner.
2. **Secrets in the CDP portal, per environment:** `IDM_CLIENT_SECRET`, and
   `SESSION_SEALING_KEY` (32 random bytes in Base64, different in each).
3. **The code merged** (workspace #429 first, then idm-stub #1 straight
   after, then auth #1 before ins-frontend #142), and **trade-imports-auth
   deployed** for the first time, with a MongoDB. The workspace goes first
   because the stub's workflows call its reusable workflow and action
   inputs. Until the stub merges, `latest` of the stub does not exist, so a
   run from `main` that starts the opt-in `idm` profile (the `@idm` job, the
   IDM contract tests) fails; nothing in the default stack needs it.
4. **Config** in `cdp-app-config`, prepared as `cdp-app-config.diff` beside
   this file (CDP's repos are written by people, not agents):
   - trade-imports-auth: `IDM_DISCOVERY_URL` and `IDM_POLICY`
     (`b2c_1a_cui_cpdev_signupsignin`), `IDM_CLIENT_ID`, `IDM_SERVICE_ID`,
     `IDM_REDIRECT_URL`
   - ins-frontend and ins-administration: `TRADE_IMPORTS_AUTH_URL`,
     `INS_PUBLIC_BASE_URL` (the routing proxy's address)
   - routing proxy: `TRADE_IMPORTS_INS_FRONTEND_INTERNAL_URL`,
     `TRADE_IMPORTS_INS_ADMINISTRATION_INTERNAL_URL`
5. **Redeploy** ins-frontend, ins-administration and the routing proxy, then
   sign in at the proxy's `/auth/next/sign-in` and open
   `/administration/next/session`.

### What needs no change

- **Reaching IDM:** CDP's default outbound-proxy list has carried cpdev IDM
  (`your-account.cpdev.cui.defra.gov.uk`, `dcidmtest.b2clogin.com`) in dev
  and test since December 2025, and the auth service sends its calls through
  `HTTP_PROXY`.
- **The proxy calling other services' internal URLs:** CDP routes
  `*.cdp-int.defra.cloud` directly (`NO_PROXY`), and the proxy drops the
  browser's `Host` header, so CDP routes each forwarded request to its
  service. This answers the plan's open question on paper; the first
  deployment proves it.

### Options, for the team

| Option | What it takes | What it costs |
|---|---|---|
| **Real IDM in dev and test** | The steps above | Waits on the IDM team registering a client; may block us |
| **The IDM stub in dev and test** | Deploying the stub as a CDP service (analysed below), then the same steps with stub values | A service of our own to build and keep; any number of test users, no `defra.dev` accounts; not real IDM in test |
| **Leave it off in dev and test for now** | Nothing | The spike is proven only in the workspace stack and CI; dev and test show nothing until a later ticket |

Asked of the IDM team as Q11 (the stub in CDP); the follow-up to use the
stub in dev is EUDPA-895.

### Deploying the IDM stub as a CDP service

Checked 15 December, by reading `DEFRA/customer-identity-performance-stub`,
`cdp-app-config`, `cdp-app-deployments` and our own two stubs. Nothing has
been tried in CDP.

**The stub on 15 December (superseded below).** The IDM team's repo, public, under the Open Government
Licence. Its code was on `develop` (the stack pinned `bd74cc0`); `main` held
only an initial commit. It had no publish workflow and no published image,
which is why the stack built it from GitHub. It was built for Azure
(MongoDB, Cosmos DB, DocumentDB), not from CDP's template.

**Precedent.** We already run two stubs of our own as CDP services:
`trade-imports-defra-id-stub` (public zone, so browsers reach its sign-in
page) and `trade-imports-stub` (protected zone). A new one follows the same
path: create it in the CDP portal from the Node frontend template, which
makes the DEFRA repo, its publish workflow and the empty `cdp-app-config`
and `cdp-app-deployments` entries.

**What it needs as a CDP service:**

| Need | How |
|---|---|
| Public zone | Browsers sign in on its own page, so it is a frontend-type service, as the Defra ID stub is |
| One address for browser and auth service | `PUBLIC_URL=https://<stub>.<env>.cdp-int.defra.cloud`. Browser and auth service use the same host, so no issuer rewrite. The auth service reaches it directly (`NO_PROXY`) |
| MongoDB | Requested in the portal. Holds accounts, sessions and grants |
| `ADMIN_API_KEY` | Portal secret. The stub refuses to start without it |
| `OIDC_CLIENTS` | Portal secret, since it holds the client secret: `trade-imports-auth` with redirect URI `https://trade-imports-routing-proxy.<env>.cdp-int.defra.cloud/auth/next/callback` |
| `SIGNING_KEY` | Portal secret. Without it each instance and each restart signs with a new key. The auth service refetches keys on an unknown key id, but two instances would still disagree |
| Test accounts | Through the Admin API once deployed, or baked into the image (`INCLUDE_DEV_DATA`). Accounts live in Mongo, so they survive redeploys |

**What stops a plain wrapper of the upstream image:**

1. **MongoDB settings.** CDP gives a service `MONGO_URI` and the CA it must
   trust as `TRUSTSTORE_CDP_ROOT_CA` (the auth service reads both). The stub
   reads `MONGO_URL` and loads no CDP certificates. To check: whether CDP's
   connection string uses AWS IAM sign-in, which needs a driver package the
   stub does not have.
2. **Health check.** CDP checks `/health`; the stub answers only
   `/health/live` and `/health/ready`. Its image's own `HEALTHCHECK` never
   exits (Q10).
3. **Outbound proxy and template wiring.** None needed for its own work, but
   CDP's logging format and metrics are absent. Probably acceptable for a stub.

**Ways to do it:**

| Way | What it takes | Trade-off |
|---|---|---|
| **The IDM team deploys it** (Q11) | Their change; we set config | Least for us; waits on them, as the real client does |
| **Fix upstream, then wrap** | A pull request to the stub adding `MONGO_URI`, the CDP CA and `/health`. Then an INS CDP repo whose Dockerfile builds the stub at a pinned commit, as the stack does | One stub version for stack and CDP; depends on the IDM team accepting the change |
| **Fork into an INS CDP repo** | Copy the stub (OGL allows it) into a template-made repo and add the CDP wiring there | Quickest under our control; we drift from upstream and must sync IDM's token changes by hand |

**Then, for the auth service in that environment:**
`IDM_DISCOVERY_URL=https://<stub>.<env>.cdp-int.defra.cloud/b2c_1a_signupsignin/.well-known/openid-configuration`,
`IDM_POLICY=b2c_1a_signupsignin`, the client id and secret from
`OIDC_CLIENTS`, and the service id the seeded accounts carry. The rest of
`cdp-app-config.diff` is unchanged.

**Rough size.** Portal creation and secrets: under a day. The upstream fix
or fork wiring and a first deploy: two to three days, most of it CDP
first-deploy friction (Mongo TLS, health). Every step is shared with
EUDPA-895, so doing it now does that ticket too.

**Open.** Who owns a stub service once deployed; whether the IDM team
objects to a copy of their stub running in CDP; and whether test should
use real IDM even if dev uses the stub.

**Leaning (15 December, to discuss with the team):** copy the stub into an
INS CDP repo as a stopgap while we wait for the IDM team to register our
client or deploy the stub, then retire the copy once either lands.

**Idea to discuss (16 December):** grow the IDM copy inside
`trade-imports-defra-id-stub` rather than a new service, since the Defra ID
half is what gets thrown away once services move to the new auth pattern.
Steps: check CDP Mongo for a frontend service and oidc-provider on Node 26;
copy the IDM stub into `src/idm/` with its upstream commit recorded and a
small CDP patch; serve it at upstream paths (only `GET /` clashes); point the
stack's `idm` service at it; keep it in sync with ins-frontend's IDM contract
tests; delete the Defra ID half later. Would widen EUDPA-895 to dev and test.

**Decided (16 December, team):** IDM are unlikely to deploy a stub to CDP,
so ours will be long-lived. A new CDP service, `trade-imports-idm-stub`,
holds a copy of the IDM stub we use (`customer-identity-performance-stub`
at `bd74cc0`). It serves local, CI, dev and test at first. Test moves to
real IDM once IDM registers our redirect URIs; that move is outside the
spike. `trade-imports-defra-id-stub` is left as it is.

**Built (16 December):** CDP gives a frontend service Redis and no MongoDB,
and a backend's protected zone is out of the browser's reach, so the copy
keeps its data in Redis instead of MongoDB. The MongoDB rows above describe
the IDM team's stub, not ours. It requires a shared `SIGNING_KEY` and
`OIDC_COOKIE_KEYS` on CDP's cluster Redis, so more than one instance can
run, and a test signs in across two instances on every build. The stack,
CI and the IDM contract tests now run it. See
[`DEFRA/trade-imports-idm-stub`](https://github.com/DEFRA/trade-imports-idm-stub)
and `docs/repos/trade-imports-idm-stub.md`.

# trade-imports-idm-stub

**Repo:** DEFRA/trade-imports-idm-stub

## Purpose

Stub of IDM (Defra Customer Identity, also called CIDM), the Azure AD B2C
sign-in service the INS auth service signs users in with. It serves the
OpenID Connect endpoints, the sign-in page and the token claims IDM does, so
the stack, CI, and CDP dev and test can sign users in without a live IDM.

It is our long-lived copy of the IDM team's stub,
[DEFRA/customer-identity-performance-stub](https://github.com/DEFRA/customer-identity-performance-stub),
at commit `bd74cc0`. The IDM team are not expected to run their stub in CDP,
so we run this one as a CDP service. CDP gives a frontend service Redis, not
MongoDB, so the copy keeps its data in Redis.

## Responsibilities

**Owns**
- OpenID Connect provider behaviour for the `b2c_1a_signupsignin`, `…alt` and
  `…sfi` policies: discovery, authorise, token, JWKS and sign-out.
- The sign-in page, which asks only for an email address or CRN, with no
  password, and has no organisation picker. `relationshipId` on the authorise
  request picks the current organisation.
- The accounts and their relationships, roles and claims, and the Admin API
  that writes them (`/admin/accounts`, with the `api-key` header).
- Seeding accounts from `SEED_FILE_PATH` at start-up. An account already held,
  matched by `sub`, is left as it is.

**Does not own**
- Real identity. It is not an identity provider and must not be used in place
  of real security controls.
- Authorisation in the services that use it, which check the tokens
  themselves.

## Integrations

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | trade-imports-auth | OpenID Connect (browser redirects, then server-side discovery, keys and the code exchange) | Sign-in. In the stack its `IDM_DISCOVERY_URL` is `http://host.docker.internal:3200/b2c_1a_signupsignin/.well-known/openid-configuration` |
| Inbound | trade-imports-ins-frontend | HTTP: the Admin API (`IDM_STUB_ADMIN_URL`) | The stub users page lists each user and organisation the stub holds |
| Inbound | trade-imports-ins-frontend's IDM contract tests | OpenID Connect over HTTP, and the Admin API | Check the stub signs users in the way real IDM does |
| Inbound | trade-imports-ins-tests `@idm` specs | Browser sign-in through the routing proxy | End-to-end sign-in through the INS auth service |
| Outbound | Redis | ioredis | oidc-provider's sessions, grants, codes and tokens, the accounts and the auth contexts |

## Stack

- **Runtime:** Node.js 24 (`.nvmrc`)
- **Framework:** Hapi 21, `oidc-provider` 9, Nunjucks and govuk-frontend views
- **Logging:** pino
- **Tests:** Node's test runner. The unit tests run against a Redis that
  Testcontainers starts; the integration tests start Redis and two stub
  instances that share it
- **Lint:** ESLint (neostandard)

## Infrastructure dependencies

| Dependency | Purpose |
|-----------|---------|
| Redis | All its data. A single Redis locally (`USE_SINGLE_INSTANCE_CACHE=true`), a cluster in CDP |

## Pull request checks

`main` requires three checks (`config/main-branch-rules.json`):

- `Run Pull Request Checks`: lint, the unit and integration tests, the
  security audit and a Docker build.
- `E2E Tests`: the workspace e2e run against the pull request's branch image.
  Its `@idm` specs do not fail it.
- `IDM contract tests`: `trade-imports-ins-frontend`'s IDM contract tests
  against the pull request's branch image, run by the workspace's
  `idm-contract-tests.yml`. This is the check that a change to the stub still
  signs users in the way real IDM does.

The last two run once "Publish Branch Image" has published the branch image.
They are `workflow_run` workflows, so they run only once they are on `main`.

## Where it came from, and copying it again

The repo was made from CDP's Node.js Frontend template, keeping the
template's workflows, Sonar settings and Dockerfile shape, and the stub's code
was copied in from upstream at `bd74cc0`. Its README lists what the copy
changes: Redis in place of MongoDB, an insert-only seed, cookie keys from
`OIDC_COOKIE_KEYS`, `GET /health` for CDP, and a health check that exits.

`src/`, `data/`, `scripts/`, `test/` and `requests/` keep upstream's layout.
To take a newer upstream commit, diff upstream's `src/`, `test/`, `data/` and
`scripts/` between `bd74cc0` and the new commit, apply that diff here, and
update the commit the README names. The README's "Re-copying from upstream"
has the steps.

## How to run

On its own, with Redis and its development accounts:

```bash
docker compose up --build    # port 3000
```

From source: `npm ci`, `npm run build`, `docker compose up -d redis`, then
`npm run dev` with `ADMIN_API_KEY`, `SEED_FILE_PATH` and `OIDC_CLIENTS` set,
as its README shows. `npm test` needs Docker.

In the workspace stack, under the opt-in `idm` profile
(`docker/stack/stubs.compose.yml`), on port **3200**:

- `tim docker up --profile idm` runs the published image,
  `defradigital/trade-imports-idm-stub`: the branch tag with `--branch` when
  one is published, else `latest`.
- `tim docker dev --with idm` builds it from `repos/trade-imports-idm-stub`
  and runs its `src/` with `node --watch`.

The stack runs it with the stack's Redis, `USE_SINGLE_INSTANCE_CACHE=true`,
its own OIDC clients and Admin API key, and seeds the stack's test users from
`docker/stack/idm/accounts.json`. "Signing in through the IDM stub" in
`docker/stack/AGENTS.md` has the clients, the test users and the Admin API key.

To run more than one instance, every instance needs the same `SIGNING_KEY`
and `OIDC_COOKIE_KEYS`; against a Redis cluster it refuses to start without
them. In CDP both are portal secrets.

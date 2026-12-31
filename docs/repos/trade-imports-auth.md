# trade-imports-auth

**Repo:** DEFRA/trade-imports-auth

## Purpose

The INS auth service. In the INS auth design it is the only OpenID Connect client of IDM (Defra Customer Identity): it begins and completes each sign-in for the INS front door, and keeps the session. The INS auth sequence diagrams call it the session service: [Scenario 0, John signs in](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520) and [Scenario 1, a page load on a live session](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619071158).

It begins and completes sign-ins, creates the session, and checks it for a frontend serving a page (`POST /sessions/checks`): today ins-administration's `/next/session`, and the journey frontends in the design. A check moves `lastSeenAt` on for the user's own page loads. Its API is described in the repo's [`docs/openapi/api-contract.locked.yaml`](https://github.com/DEFRA/trade-imports-auth/blob/main/docs/openapi/api-contract.locked.yaml), which its `ApiContractIT` holds it to. The check answers the session's fields; the signed session assertion that backends would check is not built.

## Responsibilities

**Owns**

- Signing a user in with IDM: the authorize URL with PKCE, state and nonce, the code exchange, and checking the ID token's signature, issuer, audience, expiry and nonce (nimbus-jose-jwt).
- Sign-in round trips, in the `signInRoundTrips` collection: kept 10 minutes, keyed by `state`, used up in one find-and-delete.
- Which organisation and roles a session holds: only roles with status 3, Complete (approved), at the relationship IDM names as current. `RoleGrant` also refuses a token whose current relationship is not one of its relationships (`sign-in-inconsistent`).
- Sessions, in the `sessions` collection, keyed by the session key's hash, and the sealed value the front door's `__Host-ins-session` cookie carries (AES-256-GCM, with a key version).
- Whether a session is live: it ends once unused for the idle lifetime since `lastSeenAt` (30 minutes), or at `absoluteExpiresAt` (8 hours after sign-in), whichever comes first. A check moves `lastSeenAt` on only for the user's own page load.
- The refusals its callers act on: `404 sign-in-unknown`, and `422 sign-in-refused`, `access-refused` and `sign-in-inconsistent`, from a sign-in; `401 session-unknown` and `session-expired`, from a session check.

**Does not own**

- Cookies, redirects and pages. The INS front door (`trade-imports-ins-frontend`, under `/auth/next/*`) sets the cookies and shows every page.
- Routing. The routing proxy is how `/auth/next/*` reaches the front door, where the proxy routes to it: see [`trade-imports-routing-proxy.md`](trade-imports-routing-proxy.md).

## Integrations

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | trade-imports-ins-frontend | REST `POST /sign-ins`, `POST /sign-ins/completions` | Begin and complete a sign-in |
| Inbound | trade-imports-ins-administration (`/next/session`); the journey frontends in the design | REST `POST /sessions/checks` | Check the session a page request carries |
| Outbound | IDM, or the IDM stub (`trade-imports-idm-stub`) where IDM is stubbed | OpenID Connect over HTTPS | Discovery, keys and the code exchange |
| Outbound | MongoDB | Spring Data MongoDB | Sign-in round trips and sessions |

## Stack

- **Runtime:** Java 25
- **Framework:** Spring Boot 3.5, from `cdp-java-backend-template`
- **Build tool:** Maven
- **Database:** MongoDB, with TTL indexes on `deleteAt` for round trips and sessions
- **Tests:** JUnit 5, Testcontainers 2 (MongoDB, MockServer playing IDM with a real signing key)

## How to run

```bash
docker compose up -d mongodb             # infrastructure only, from the repo's compose.yml
IDM_CLIENT_SECRET=<secret> SESSION_SEALING_KEY=$(openssl rand -base64 32) mvn spring-boot:run
mvn clean verify                         # unit and Testcontainers integration tests
```

It does not start without `IDM_CLIENT_SECRET` and `SESSION_SEALING_KEY`. The other IDM settings default to the workspace stack's IDM stub. The workspace stack runs it under the opt-in `auth` profile, started with the default profiles and `idm` (see "Signing in end to end through the auth service" in `docker/stack/AGENTS.md`).

Port: **8092** (`PORT`).

# trade-imports-auth

**Repo:** DEFRA/trade-imports-auth

## Purpose

The INS auth service. In the INS auth design it is the only OpenID Connect client of IDM (Defra Customer Identity): it begins and completes each sign-in for the INS front door, and keeps the session. The INS auth sequence diagrams call it the session service: [Scenario 0, John signs in](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520) and [Scenario 1, a page load on a live session](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619071158).

Today the repo holds the CDP Java backend template, with no sign-in yet. The API it will offer is described in [`workareas/shared/EUDPA-879-ins-auth-spike/trade-imports-auth/api-contract.locked.yaml`](../../workareas/shared/EUDPA-879-ins-auth-spike/trade-imports-auth/api-contract.locked.yaml).

## Responsibilities

**Owns**

- Signing a user in with IDM: the authorize URL with PKCE, state and nonce, the code exchange, and checking the ID token.
- Which organisation and roles a session holds: only roles with an approved status at the organisation IDM names as current.
- The session record and the sealed value the front door's `__Host-ins-session` cookie carries.

**Does not own**

- Cookies, redirects and pages. The INS front door (`trade-imports-ins-frontend`, under `/auth/next/*`) sets the cookies and shows every page.
- Routing. The routing proxy forwards `/auth/next/*` to the front door.

## Integrations

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | trade-imports-ins-frontend | REST `POST /sign-ins`, `POST /sign-ins/completions` | Begin and complete a sign-in |
| Outbound | IDM, or the IDM stub (`customer-identity-performance-stub`) where IDM is stubbed | OpenID Connect over HTTPS | Discovery, keys and the code exchange |
| Outbound | MongoDB | Spring Data MongoDB | Sign-in round trips and sessions |

## Stack

- **Runtime:** Java 25
- **Framework:** Spring Boot, from `cdp-java-backend-template`
- **Build tool:** Maven
- **Database:** MongoDB
- **Tests:** JUnit 5, Testcontainers (MongoDB), MockServer

## How to run

```bash
docker compose up -d mongodb             # infrastructure only, from the repo's compose.yml
mvn spring-boot:run
mvn clean verify                         # unit and Testcontainers integration tests
```

It is not in the workspace stack yet.

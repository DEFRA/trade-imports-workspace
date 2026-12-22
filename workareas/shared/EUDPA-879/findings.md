# INS auth: what building Scenarios 0 and 1 found (EUDPA-879)

Written 18 December 2026. For the owners of the INS auth sequence diagrams, the CDP platform team and the INS teams who will build the real sign-in flow.

## Summary

The spike built the INS auth sequence diagrams for Scenario 0 ("John signs in") and Scenario 1 ("a page load on a live session") to find what they get wrong or leave out. It built:
- a new Java auth service, `trade-imports-auth`, which is the only OpenID Connect client of IDM. It is modelled on trade-imports-address-book and checks ID tokens with nimbus-jose-jwt, not Spring's OAuth2 client
- a sign-in front door in ins-frontend under `/auth/next/*`
- forwarding in the routing proxy, which no longer signs anyone in itself
- a hidden session page in ins-administration at `/next/session`
- an INS-owned copy of the IDM stub, `trade-imports-idm-stub`

All of it is merged to `main` and works in the workspace stack, in CI, in CDP dev and in CDP test. Luke Skywalker, the test user, signs in through the stub, and the page shows his name, his organisation (Rebels) and his role (Notifier). The headline findings:

- The code and the diagrams differ in about 30 places, each to discuss with the diagrams' owners. The biggest are:
  - a fifth refused callback the diagrams don't show
  - the browser's `Sec-Fetch-*` headers, which the code passes on under new names
  - a session read the code sends to the MongoDB primary
  - a forwarded prefix the code needs on every URL a service writes, not just the return path
- The session assertion is not built. Current team thinking is that backends authenticate the calling frontend with a CDP service token and do no user authentication of their own, and that the permissions service is unlikely to be built. If so, the diagrams' assertion and permissions steps likely need changing.
- Signing out of INS will have to end IDM's own sign-in too. Otherwise the user is signed straight back in without seeing a page.
- Changing the session sealing key today signs every user out.
- A known bug, not yet fixed: pages served through the routing proxy render without their stylesheets and scripts, which the browser fetches from the proxy instead of the service. It will be fixed in its own follow-up ticket, [EUDPA-921](https://eaflood.atlassian.net/browse/EUDPA-921) (see [Follow-up work](#follow-up-work)).
- Nobody has measured what the session check costs on each page load.

## Answers to the ticket's questions

| Question | Answer | Evidence |
|---|---|---|
| Where else does the IDM stub differ from real IDM in cpdev? | Answered in part: see [Where the IDM stub differs](#where-the-idm-stub-differs-from-real-idm). Still open: the organisation picker, `forceReselection` and how several organisations behave against real cpdev. Testing these needs cpdev test accounts with two organisations, which need `defra.dev` email addresses | EUDPA-855 findings (`workareas/shared/EUDPA-855-idm-contract-tests/findings.md` in trade-imports-workspace) |
| Can the IDM stub run in CDP dev and perf-test, and who owns it? | Dev and test: yes, proven on 18 December. Ownership: INS owns `trade-imports-idm-stub` (decided 16 December), because IDM are unlikely to deploy a stub to CDP. The IDM contract tests compare our copy with real IDM, not with the IDM team's stub. Perf-test: not deployed yet. Its accounts move to a checked-in seed list held in memory (decided 22 December, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927)); who owns the list is open | `cdp-app-deployments`: stub 0.1.0 in dev and test |
| What format does the session assertion take, how is it signed, and how does a backend check it? | Not built, and may not be needed: current thinking is that backends trust the calling frontend's CDP service token and do not check the user. See [The session assertion](#the-session-assertion), which keeps a signed-JWT option on record | auth `session/SessionCheckResponse.java` returns no assertion |
| How is the session key sealed into the cookie, and where does the sealing key live? | See [How the session key is sealed](#how-the-session-key-is-sealed) | auth `session/SessionSealer.java`, `application.yml` |
| Do `__Host-` cookies work through the routing proxy on `localhost`, in the stack and in CI? | Yes, and on the proxy's `cdp-int` host in CDP dev and test too | ins-frontend `src/server/auth/next-sign-in.js` (`hostCookie`); ins-tests `tests/ins/e2e/features/auth-next-sign-in.spec.ts`; ins-tests CI run 50310335327, job `e2e / idm` |
| Does building the return path from `X-Forwarded-Prefix` hold up, and does the configured hostname stop a redirect to another domain? | Yes to both. But the return path is not the only URL that needs the prefix: stylesheets, scripts and links need it too | ins-administration `src/server/routes/next-session/controller.js`; e2e "Luke opens the session page with no session, signs in, and lands back on it…" (`auth-next-sign-in.spec.ts`) |
| What must change on an admin route so it trusts the assertion instead of its own cookie session? | `/next/session` shows what is needed for the session check. The full list of changes is proposed in [What must change on an admin route](#what-must-change-on-an-admin-route) | ins-administration `controller.js`, `common/clients/auth-client.js` |
| What does the assertion call cost on every page load? | Not measured. From the code: one HTTP call to the auth service, one AES-GCM open, one SHA-256 hash and one read from the MongoDB primary. On the user's own page loads, also one write with `majority` write concern | auth `SessionCheckService.java`, `application.yml` |
| What page does John see after `sign-in-unknown` and `sign-in-refused`? | No page. The front door clears the binding cookie and restarts sign-in. If IDM still holds his sign-in, he is signed in again with no page in between. He lands on the dashboard, because the restart carries no return path | ins-frontend `next-sign-in.js` (`restartRefusedSignIn`); e2e "Refused callbacks" |
| Is the assumption about the session store right? | Yes, with one correction: the session check must read from the MongoDB primary. See [The session store](#the-session-store) | auth `ExpiryIndexes.java`, `SessionCheckService.java` |

### How the session key is sealed

- The session key is a random value. The store keeps only its SHA-256 hash.
- The cookie carries `<key version>.<Base64url(IV, ciphertext, tag)>`.
- It is sealed with AES-256-GCM and a 12-byte random IV. The key version is included as associated data, so it is checked with the rest of the value.
- The sealing key is `SESSION_SEALING_KEY`: 32 bytes in Base64, with no default. In CDP it is a portal secret, different in each environment.
- Rotating the key signs everyone out (see the findings below).

### The session store

The ticket assumed the session store is MongoDB with TTL indexes, and that the service checks every expiry itself. **This holds, with one correction.**

- Round trips and sessions sit in one MongoDB database, each with a TTL index on `deleteAt`. The service checks the round trip's 10 minutes, the 30-minute idle point and `absoluteExpiresAt` itself, so no step relies on when TTL deletion runs.
- **Correction:** CDP's template reads from MongoDB secondaries. The first page load after sign-in can reach a secondary before the new session does, and be refused. The session check therefore reads from the primary, and writes use `majority`.
- No CDP limit got in the way of MongoDB for the auth service. Only the stub, a public frontend, had to use Redis. Latency is not measured, so there is no evidence for or against Redis on speed.

### Where the IDM stub differs from real IDM

The EUDPA-855 findings list most differences: login and the pages before it, the access token's lifetime, the `aal` claim, the token response's `scope`, the extra token fields and ID token claims, and `login_hint`. The ticket's tech notes list policy names, an opaque access token, PKCE required, no picker and `forceReselection` ignored. This spike found these as well:

| Difference | Real IDM (cpdev) | Stub |
|---|---|---|
| A `relationshipId` the user does not have | Not known | Accepted, from its source (not run): the token's `currentRelationshipId` is that id, with no `relationships` or roles. The auth service refuses this as `sign-in-inconsistent` |
| Issuer and hosts | Fixed hosts: the issuer, authorize and token endpoints on `dcidmtest.b2clogin.com`, the end-session endpoint on `your-account.cpdev.cui.defra.gov.uk` | Endpoints follow the host the request used, but `issuer` is fixed. So the auth service needs a separate browser-facing origin (`IDM_BROWSER_FACING_ORIGIN`) |
| Storage | Not applicable | Our copy uses Redis, because a CDP frontend service cannot have MongoDB |

## Where the code and the diagrams differ

Each row is a place where what the spike built differs from the diagrams, or where the diagrams leave something out. None of them is agreed yet. For each, the diagrams' owners and the team decide what is right: change the diagram, change the code, or keep both as they are and record why. The "What the spike built" column says what the code does today and, where the spike suggests one, a change to the diagram to consider. It is not a list of changes to make.

The diagrams live in `DEFRA/trade-imports-documentation`:
- Mermaid sources: `architecture/roadmap/eudp/import-notification-service/ins-auth/mmd/`
- pages: `docs/systems/EUDP/Architecture and Development/INS - Imports Notification Service/INS Auth/`

Confluence is generated from these files. Rows marked **Question** or **Decided** already carry a question for the diagrams' owners or a decision the team has taken.

| Scenario | Step | The diagram says | What the spike built, and a change to consider | Why |
|---|---|---|---|---|
| 0 | Starting state | Neither IDM's nor Government Gateway's session is live | Keep, and add a variant where IDM's session is still live: steps 9 and 10 then complete with no login or picker page | This happens after a lost cookie or a restarted refusal, and would happen after a sign-out of INS alone |
| 0 | 2 | The proxy sets `X-Forwarded-Prefix` and forwards the rest of the path | The proxy strips the prefix and sets `X-Forwarded-Prefix`. It sets none for `/auth/*`. The service must build every URL it writes (assets, links and return path) from the prefix, or the proxy must forward its assets too | Pages behind a prefix render without their stylesheets and scripts, a bug the spike has not fixed yet (routing proxy `src/server/routes/forwarding/index.js`) |
| 0 | 3 | The return path is built from the prefix, path and query | Keep. Add: a prefix that is not a plain path is ignored and logged | ins-administration `next-session/controller.js` |
| 0 | 6 | The front door accepts the return path | Add the refusal: an unsafe return path, or one under `/auth`, is replaced by the dashboard `/` and logged. Add that begin can also carry `relationshipId` and `forceReselection` | ins-frontend `next-sign-in.js` |
| 0 | 7 | `201` with IDM's address and the binding value | **Question:** keep 201, or answer 200? Nothing can be fetched, so there is no `Location` to send, and the REST guide pairs 201 with `Location`. Add `bindingExpiresAt`. Add the refusal `502 idm-unavailable`. Add that the round trip stores the binding value's hash | auth `signin/SignInController.java` (`@ResponseStatus(CREATED)`); no GET route exists |
| 0 | 8 | Sets the binding cookie | Name it `__Host-ins-signin-binding`, with `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` and `Max-Age` until the round trip expires | ins-frontend `hostCookie` |
| 0 | 9 | `state`, nonce, PKCE, `offline_access`, `response_mode=query` | Add `scope=openid offline_access <clientId>`, `p=<policy>` (set for each environment), `serviceId`, `code_challenge_method=S256`, and `relationshipId` or `forceReselection` when asked for | auth `AuthorizeRequest.java` |
| 0 | 14 | Consumes the round trip, checks the binding, exchanges the code | Give the order the code uses: find-and-delete by `state`, the expiry check, the binding hash compared in constant time, IDM's `error`, then the code exchange. Add that discovery and keys are cached for 5 minutes, and keys are fetched again once for an unknown key id | auth `SignInService`, `idm/IdmKeys.java` |
| 0 | 15 | ID token and refresh token | Add the access token, which the service never decodes. Add that a refresh token comes only because `offline_access` is asked for | — |
| 0 | 16 | `201` with the sealed value and the return path | Same 201 or 200 question as step 7. Add `sessionAbsoluteExpiresAt`. Add the check that `currentRelationshipId` is one of the token's `relationships`, or else `422 sign-in-inconsistent`. Roles kept are those with status 3 at `currentRelationshipId`. The record is written with `majority` | auth `RoleGrant.java` |
| 0 | 17 | Sets the session cookie and redirects | Add: the return path is checked again first. The cookie is `__Host-ins-session` with the same attributes, and `Max-Age` until `absoluteExpiresAt` | ins-frontend `completeSignInFor` |
| 0 | End state | `sessionKey` written | The record stores `sessionKeyHash` as its id. Only the cookie carries the key, sealed | auth `Session.java` |
| 0 | End state | `activeOrganisation` | `organisationId` and `organisationName`, plus a new `currentRelationshipId` row | auth `Session.java` |
| 0 | End state | `idToken`, `refreshToken`, `csrfSecret` and `actingForOrganisation` written | Not built (no refresh, no forms, no delegation). Mark them not yet proven | — |
| 0 | End state | Round trip consumed | Add that it holds the binding value's hash, not the value | — |
| 0 | Refused callbacks | Four cases | Add a fifth, `sign-in-inconsistent`, for a token whose `currentRelationshipId` is not in its `relationships`. The auth service answers 422, and the front door shows a 401 "unable to sign in" page. The auth service logs it at error, as IDM's fault | auth `RoleGrant.java` |
| 0 | Refused callbacks | — | Add `idm-unavailable`: 502, the round trip used up, and a 500 page from the front door. Add an ID token that fails validation: `422 sign-in-refused`. Add a callback with no `state` or a malformed one: the front door restarts sign-in without calling the auth service | auth `SignInService`; ins-frontend `next-sign-in.js` |
| 0 | Refused callbacks | "The page John sees after the other refusals is not yet specified" | No page. Sign-in restarts with no return path, and the binding cookie is cleared. **Question:** should the return path survive the restart, and how should a loop be stopped if IDM keeps answering with an error? (not tested) | ins-frontend `restartRefusedSignIn` |
| 0 | `access-refused` | Refusal page | Add the status, 403, and that the binding cookie is cleared. Note that the stub ignores `forceReselection` | ins-frontend `showAccessRefused` |
| 1 | Starting state | John's two approved roles | One role at each organisation, or keep two and note that the spike proved only one | Ticket scope |
| 1 | 2 | The proxy forwards with the cookie | Add that the proxy strips the prefix and sets `X-Forwarded-Prefix`, as in Scenario 0 step 2 | — |
| 1 | 5 | `Ins-Session-Token`, `Sec-Fetch-*`, `Ins-Browser-Accept` | `POST /sessions/checks` with `Ins-Session-Token`, `Ins-Browser-Fetch-Site`, `Ins-Browser-Fetch-Mode`, `Ins-Browser-Fetch-Dest` and `Ins-Browser-Accept`, with a deadline set by the caller | A Node service's `fetch` sets its own `Sec-Fetch-*`, overwriting the browser's (auth `SessionCheckController.java`; ins-administration `auth-client.real.test.js`) |
| 1 | 6, the read | Loads the record from the store | Loads it **from the primary**. Say in the diagrams which reads must see the latest write | CDP reads from secondaries by default (auth `application.yml`, `MONGO_READ_PREFERENCE:secondary`) |
| 1 | 6, `lastSeenAt` | "The page load is John's own" | State the rule. A page load is the user's own when `Fetch-Mode` is `navigate`, `Fetch-Dest` is `document`, `Fetch-Site` is `none` or `same-origin`, and `Accept` includes `text/html`. Note that reloading the page reached from IDM never counts: a reload repeats the original `Sec-Fetch-Site`, which is `same-site` or `cross-site` after IDM's redirect, so a user who only reloads that page reaches the idle point while still active. **Decided 17 December:** keep the rule for now and revisit it later | auth `session/BrowserRequest.java`; e2e `auth-next-sign-in.spec.ts` |
| 1 | 6, response | `displayName`, organisation, roles, `csrfSecret` and an assertion | Built: `displayName`, `organisationId`, `organisationName`, `roles` and `lastSeenAt`. `csrfSecret` and the assertion are not built | auth `SessionCheckResponse.java` |
| 1 | 6, refresh | Confirmation current, so no refresh | Keep, and mark it unproven | No refresh was built |
| 1 | New refusal branch | — | Add `401 session-unknown` and `401 session-expired`. The frontend then redirects to sign-in with the return path. Any other answer, or no answer by the deadline, gives a 500 | auth `SessionCheckService` |
| 1 | 6 to 8, assertion | The assertion is addressed to every backend, and the backend "checks" it | Not built. **Question:** current thinking is that a backend trusts the calling frontend's CDP service token and does not check the user. If agreed, these steps change to the service token, plus however the frontend tells the backend who is acting | Not built; see [Current thinking](#current-thinking-18-december) |
| 1 | 8 and 9, permissions | The backend asks the permissions service what the user may do | Left out of the spike, as the ticket scoped. **Question:** current thinking is that the permissions service is unlikely to be built. If agreed, these steps come out | Ticket scope; current thinking |
| 1 | 11 | Renders the page | Add `Cache-Control: no-store` | ins-administration controller |
| New | Sign-out | In neither diagram | Add a sign-out scenario that ends IDM's session too. Losing the session cookie does not ask the user to sign in again, because IDM still holds its own sign-in. In cpdev the end-session endpoint is on `your-account.cpdev.cui.defra.gov.uk` | e2e "Losing the session cookie sends Luke through sign-in again…"; no sign-out route exists |

## Findings by who acts on them

### For the platform (CDP)

| Finding | Evidence | Decision or question |
|---|---|---|
| **A public service can call another public service's internal URL.** The routing proxy reaches ins-frontend and ins-administration on their `cdp-int` URLs | Proven in dev and test, 18 December; proxy `forwarding/index.js` | Answered |
| **The auth service reaches a `cdp-int` service through CDP's outbound proxy**, which routes `*.cdp-int.defra.cloud` internally. The auth service sets one global proxy and does not read `NO_PROXY` | auth `configuration/ProxyConfig.java`; sign-in proven in dev and test | None. Worth adding to CDP's docs |
| **A frontend service gets Redis and no MongoDB, and browsers cannot reach a backend's protected zone.** So a stub with a login page had to move to Redis | `trade-imports-idm-stub` README, "What this copy changes" | None |
| **CDP keeps Redis but does not back it up, and Redis on CDP is not permanent storage.** Accounts loaded by hand into the stub are lost when Redis drops its keys. On 22 December Luke's account was gone in dev and test: the stub refused his sign-in with "Enter a valid email address or CRN", which it shows when it finds no account | CDP's Redis documentation; observed in dev and test, 22 December; stub `src/handlers/interaction.js` (`submitLogin`) | Decided 22 December: the stub keeps its accounts in memory, loaded from a checked-in seed list. Its own ticket, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927) (see the static account list finding below) |
| **A service gets its secrets only when it starts.** ins-frontend's stub-users page failed with a 401 until it was redeployed after `IDM_STUB_ADMIN_API_KEY` was added | Observed in dev | Add secrets before the deployment that needs them |
| **The Java startup banner and a Commons Logging warning show as errors**, because they go to stderr | Observed in dev | Harmless. Part of the structured logging item |
| **Does CDP give a service its own AWS KMS signing key?** | Not checked | Open, but only matters if backends must check a signed assertion, which is not the current thinking |

### For the INS teams building the real flow

| Finding | Evidence | Decision or question |
|---|---|---|
| **Bug, not yet fixed: pages served through the proxy render without their stylesheets and scripts.** Real use needs them styled and working. See [Unstyled pages behind the proxy](#unstyled-pages-behind-the-proxy) | Seen on the stack and in CDP dev and test, 18 December. ins-frontend `src/config/config.js` (`assetPath`), `webpack.config.js` (`publicPath`), `_govuk-frontend.scss`; ins-administration `config/nunjucks/context/context.js`, `layouts/page.njk`; proxy `plugins/serve-static-files.js`. The e2e specs check content, not styling, so none of them caught it | Fix it: see that section |
| **Rotating the sealing key signs everyone out.** The cookie carries a key version, but the sealer accepts only the current one | auth `session/SessionSealer.java` | Accept a list of older key versions for opening |
| **No test holds the session check to the primary.** The integration test runs on a single-node MongoDB, so it cannot show replication lag. A change back to the default read would pass every test | auth `SessionCheckIT` | Add a guard, for example a test on the read preference used |
| **The session check's cost is not measured** | No figure recorded | Measure it in dev with structured logs, and with k6 in `trade-imports-performance-tests` |
| **The auth service logs in ECS format, but its sign-in and session-check lines are free text.** Every sign-in and page load depends on it. The team needs events for sign-ins begun, completed and refused, session checks passed and refused, and how long the IDM and MongoDB calls take. No event may contain a token, cookie or session key | Raised in dev, 18 December | Logging first, metrics and alerts later (decided 18 December). EUDPA-808 may cover the logging half. Its own ticket, [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924) (decided 21 December, see [Follow-up work](#follow-up-work)) |
| **The stub has no static list of accounts.** In CDP it starts empty, and accounts are loaded by hand in each environment. The stub can already seed from `SEED_FILE_PATH`, but the image carries no file | `trade-imports-idm-stub` Dockerfile (`INCLUDE_DEV_DATA`); `cdp-app-config` sets no `SEED_FILE_PATH`. On 22 December Luke's account was gone in dev and test, and his sign-in was refused as no account, because Redis on CDP is not permanent storage | **Decided 22 December:** the stub keeps its accounts in memory, loaded at start-up from a checked-in seed list, not in Redis. Redis stays for sessions, grants and tokens, which are fine to lose. Its own ticket, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927). Still open, and noted in the ticket: one list for every environment or one per environment, and who owns it |
| **Signing in from the stub-users page lands on the proxy's home page.** The front door sends a user with no return path to `/`, which the proxy does not forward yet | ins-frontend `next-sign-in.js`; proxy `forwarding/index.js` | Goes away once the dashboard sits behind the proxy |
| **Moving test to real IDM** needs IDM to register the auth service's client and redirect URIs. Then it needs the portal secret and the cpdev config: `IDM_POLICY=b2c_1a_cui_cpdev_signupsignin`, the discovery URL, the client id and the service id | CDP's outbound proxy already allows cpdev IDM in dev and test | Outside the spike. Real cpdev IDM has not been tried through the auth service |

#### Unstyled pages behind the proxy

This is a bug in what the spike built, not a design choice: the spike has not addressed it yet. The pages work, but have no styles or scripts.

**What happens:**
- Every page asks for its assets under `/public/...` at the root. The proxy answers those requests from its own build, not the service's.
- This affects ins-administration's `/next/session` (at `/administration/next/session` through the proxy) and ins-frontend's access-refused, unable-to-sign-in and stub-users pages.
- The sign-in redirects and return paths are built on `INS_PUBLIC_BASE_URL`, so they work.

**Fixes:** each service serves its assets under a path the proxy forwards to it, and writes every URL with its public prefix.
- **ins-frontend:**
  - set `ASSET_PATH=/auth/next/public`
  - make the webpack `publicPath` and the font path relative
  - update the CSRF skip for the new asset path
- **ins-administration**, either:
  - have the proxy forward its assets, and add the prefix to `assetPath`, `serviceUrl` and the navigation links, or
  - have the proxy stop stripping the prefix

### Known limits of the spike only

- No refresh, `csrfSecret`, delegation, sign-out or permissions service.
- No CDP service tokens, so the auth service does not check who is calling it. Calls go through one helper that would add the token.
- One role per organisation.
- Dev and test use the stub, not real IDM. The picker and `forceReselection` cannot be shown against the stub.
- CDP runs one stub instance (`instanceCount: 1`). Running more than one is proven only by the stub's own two-instance test, which runs on every build.
- The `@idm` CI job reports results but does not block merges until the flow leaves `/auth/next`.
  - It runs on pull requests in ins-frontend, the routing proxy, trade-imports-auth, ins-administration, the tests repo and the workspace.
  - It passed on 18 December (ins-tests run 50310335327; auth run 50309653381).
  - The proxy's `workflow_run` caller works since the merge (proxy run 50310577716, 18 December).
- Done in EUDPA-922: the stack pulls the published image, `defradigital/trade-imports-auth`; it still starts only with `--with auth`.

## The session assertion

In the diagrams, the session assertion is a signed statement of who the user is (identity, organisation, roles). After the session check, the journey frontend passes it to each backend it calls, and each backend checks it before trusting the user. Scenario 1 also has backends ask a permissions service what the user may do.

### Current thinking (18 December)

The team's current thinking differs from the diagrams:
- A backend authenticates the calling frontend with a CDP service token (from AWS STS), and otherwise does no authentication of its own. It does not check who the user is.
- The permissions service is unlikely to be built.

If that holds, the diagrams' session assertion and permissions steps (Scenario 1 steps 6 to 9) likely need changing, and a backend learns who is acting from the frontend it already trusts. What it then needs to be told, and how, is still to agree. The option below stays as a record, in case backends must ever check the user themselves.

### What is built

`trade-imports-auth` has `POST /sessions/checks`. It takes `Ins-Session-Token` and the `Ins-Browser-Fetch-*` and `Ins-Browser-Accept` headers. On each call it:
1. opens the sealed value
2. hashes the session key
3. reads the record from the MongoDB primary
4. checks the idle point (30 minutes) and `absoluteExpiresAt` (8 hours)
5. on the user's own page load, moves `lastSeenAt` on with one `findAndModify`

It answers 200 with `displayName`, `organisationId`, `organisationName`, `roles` and `lastSeenAt`. Otherwise it answers 401 `session-unknown` or 401 `session-expired`.

ins-administration's `/next/session` is its only caller. Nothing is passed on to a backend.

The rest of ins-administration still signs in through Defra ID with `@hapi/bell`. It tells backends who is acting with a plain `User-Id` header and a shared secret, `Trade-Imports-Animals-Admin-Secret`.

### An option, if backends must check the user

**Not the current thinking (see above), and none of it is built or tried.** Kept so the trade-off is on record.

**Format.** A short-lived JWT, signed by the auth service:
- algorithm ES256 (P-256), with `kid` set
- `typ: ins-session+jwt`, so it cannot be mistaken for an IDM ID token or a service token

**Claims:**
- `iss`: the auth service, set for each environment
- `aud`: the backends it is addressed to
- `sub`: IDM's subject
- `sid`: `sessionRef`, never the session key
- `iat`, `nbf`, `exp` and `jti`
- `provider`
- `org`, with `id` and `name`
- `actingFor`, empty for now
- `roles`
- `auth_time`
- `name`, only if a backend's audit trail needs it

The assertion never carries the session key, the sealed cookie value, `csrfSecret` or IDM's tokens.

**Lifetime.** 60 seconds, never refreshed.
- The frontend gets a new assertion with each session check, once per browser request.
- The frontend never keeps an assertion beyond that request.
- Backends allow 30 seconds of clock skew.

**Signing key.**
- One EC private key per environment, as a CDP portal secret: `SESSION_ASSERTION_SIGNING_KEY` and its id.
- The auth service publishes the public keys at `GET /.well-known/jwks.json` on its internal URL.

**Rotation, with nobody signed out:**
1. Publish the new key beside the old one.
2. Wait for the backends' key caches to expire.
3. Sign with the new key.
4. Stop publishing the old key.

A backend that meets an unknown `kid` fetches the keys again once, as the auth service already does for IDM. The same setting (the current key plus older keys still accepted) would also fix the sealing key gap.

**How a backend checks it:**
- Java: Spring's `NimbusJwtDecoder` with the JWKS URL. Node: `jose`.
- Accept ES256 only. Check `typ`, `iss`, `aud`, `exp`, `nbf` and the required claims.
- A filter puts the checked user on the request. Controllers never take the user from a header or the body.
- A missing or invalid assertion gives 401 `session-assertion-invalid`.
- A role that does not allow the action gives 403.
- No call to the auth service per request. The key set is fetched once every 5 minutes.

**Passing it on:**
- The session check's 200 response gains `sessionAssertion`, `sessionAssertionExpiresAt` and `csrfSecret`.
- The frontend sends the assertion unchanged in `Ins-Session-Assertion` on each backend call.
- The frontend never sends it to the browser, and never logs or caches it.
- The sealed cookie value never goes past the frontend.

**Audience:**
- Later, the auth service will map the caller's service token to that caller's backends.
- Until service tokens arrive, one of two options:
  - one shared audience, `ins-backends`, or
  - the frontend names its backends, from a list the auth service accepts. This keeps the backends' `aud` checks meaningful.

**Added cost:**
- one signature in the auth service per check
- one local check in each backend call

Each takes well under a millisecond (estimated, not measured). Each backend instance also fetches the keys once every 5 minutes. There is no extra network round trip.

**Options considered:**

| Option | For | Against |
|---|---|---|
| Signed JWT checked locally (proposed) | No auth call per backend call; a frontend cannot forge a user; standard libraries | Revocation lags by up to the lifetime; keys and a JWKS endpoint to run |
| Opaque value that each backend looks up | Instant revocation | An auth call for every backend call |
| Plain headers, trusted because of the service token | Simplest | A faulty frontend can act as anyone. This is today's `User-Id` model |
| HMAC with a shared secret | Fast | Every backend can create assertions; rotation touches every service |
| Pass the sealed cookie value on | No new format | Every backend needs the sealing key and the store |

### What must change on an admin route

**This is a proposal, written to the current thinking above. None of it is built.**

1. **A new hapi auth scheme, made the default.** It does what `/next/session` does now:
   - read `__Host-ins-session`
   - call the session check
   - with no cookie or a 401, redirect to sign-in with the prefixed return path
   - put the user, organisation, roles (as hapi `scope`), assertion and `csrfSecret` on `request.auth.credentials`
2. **Remove the app's own sign-in:** the `@hapi/bell` and `@hapi/cookie` strategies, the token refresh, the placeholder permissions and `/auth/*`. Sign-out moves to the front door and must end IDM's session.
3. **Take who is acting from `sub`.** The `'test-user-id'` fallback goes.
4. **Call backends with the CDP service token.**
   - Under current thinking, backend calls carry the frontend's CDP service token in place of the shared secret, and each backend checks that token, not the user. In animals-backend, that replaces `AdminSecretFilter`; plants-backend and the dead-letter queue backend change the same way.
   - How the frontend tells a backend who is acting (today a plain `User-Id` header) is still to agree. If backends ever had to check the user, this step would send the signed assertion instead.
5. **Protect forms** against forgery with protection tied to the session, from `csrfSecret`, or keep crumb for now.
6. **Build every URL the app writes under its prefix** (see the unstyled pages finding).
7. **Run the old and new sign-in side by side** behind a setting, then switch. The existing `/auth/*` e2e tests must keep passing until the switch.

## Open questions for the team

On 21 December 2026 most of these moved to the team conversations in [team-conversations.md](team-conversations.md): questions 1, 2 and 9 to conversation 1, question 3 to conversations 1 and 4, question 4 to conversations 2, 3 and 4, question 5 to conversation 5 and question 8 to conversation 4. On 22 December question 5 was decided and became a ticket, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927), so conversation 5 is closed. Questions 6 and 7 are now tickets, [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924) and [EUDPA-926](https://eaflood.atlassian.net/browse/EUDPA-926) (see [Follow-up work](#follow-up-work)).

1. **201 or 200** for begin and complete sign-in? (Scenario 0 steps 7 and 16)
2. **A restarted sign-in:** should it keep the return path, and how should a loop on repeated IDM errors be stopped? (Scenario 0 refused callbacks)
3. **The `lastSeenAt` rule:** kept for now (decided 17 December). When should it be revisited? (Scenario 1 step 6)
4. **The session assertion and permissions** (see [Current thinking](#current-thinking-18-december)):
   - Confirm that backends trust the calling frontend's CDP service token and do no user authentication, and that the permissions service won't be built. Then change the diagrams' assertion and permissions steps to match.
   - How does a frontend tell a backend who is acting, for its audit trail? What does the backend need: `sub`, the organisation, roles? Does `sub` count as personal data in logs?
   - Do administrators sign in through IDM or Entra ID, and which roles mean "admin"? The auth service only knows IDM today.
   - Should `lastSeenAt` move less often, or with a lower write concern? Measure the session check's cost first.
5. **A static list of accounts for the stub:** decided 22 December, after Redis dropped Luke's account in dev and test. The stub keeps its accounts in memory, loaded from a checked-in seed list. Its own ticket, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927) (see [Follow-up work](#follow-up-work)). Still open, and noted in the ticket: one list for every environment or one per environment, and who owns it.
6. **Structured logging for the auth service:** its own ticket, [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924), decided 21 December (see [Follow-up work](#follow-up-work)). Still open: which events matter most, and does EUDPA-808 already cover it?
7. **Moving test to real IDM:** its own ticket, [EUDPA-926](https://eaflood.atlassian.net/browse/EUDPA-926), decided 21 December (see [Follow-up work](#follow-up-work)). It can start once IDM registers the client and redirect URIs.
8. **The stub in perf-test:** deploy it there, and when?
9. **ADR-EUDP-009** ("Where INS Holds a User's Session", `docs/systems/EUDP/Architecture and Development/ADR/ADR-EUDP-009-ins-session-management.md` in `DEFRA/trade-imports-documentation`) is still Proposed. The spike built its Option B. Do these findings confirm it, or does it need changing? Check its sign-out wording against the sign-out finding in particular.

## Follow-up work

On 21 December 2026 the team lead reviewed the 13 follow-ups the spike proposed, numbered at the end of this section. Seven become six tickets, with 5 and 6 merged into one. The other six go to the team as five conversations, with 8 and 12 taken together. The six tickets were raised the same day, which met the spike's last open acceptance criterion. On 22 December the team lead decided proposal 9, the stub's account list (conversation 5), so it became a seventh ticket.

### Tickets raised

Each is a Task under EUDPA-59 that relates to EUDPA-879.

| Ticket | Title | Scope | From proposals |
|---|---|---|---|
| [EUDPA-921](https://eaflood.atlassian.net/browse/EUDPA-921) | Serve INS pages correctly behind the routing proxy | Put assets and links under the forwarded path in ins-frontend and ins-administration, and check the pages in a browser through the proxy | 4 |
| [EUDPA-922](https://eaflood.atlassian.net/browse/EUDPA-922) | Pull trade-imports-auth's published image in the stack | Pull its published image, with the `--branch` probe and `-e auth`; it stays opt-in | 13 |
| [EUDPA-923](https://eaflood.atlassian.net/browse/EUDPA-923) | Harden trade-imports-auth | Accept older sealing key versions for opening and document how to rotate, so a key change signs nobody out. Add a test that fails if the session check reads from a secondary | 5, 6 |
| [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924) | Structured logging for trade-imports-auth | Give sign-ins and session checks named log events with fixed fields (event, outcome, reason, trace id), then metrics, a dashboard and alerts | 7 |
| [EUDPA-925](https://eaflood.atlassian.net/browse/EUDPA-925) | Sign out of INS | Build a sign-out that ends both the INS session and IDM's session, and add its diagram | 10 |
| [EUDPA-926](https://eaflood.atlassian.net/browse/EUDPA-926) | Test against real IDM in CDP test | Get the IDM client and redirect URIs, set the secrets and cpdev config, then check the picker and multi-organisation behaviour | 11 |
| [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927) | Keep trade-imports-idm-stub's accounts in memory | Load the stub's accounts at start-up from a checked-in seed list, not Redis, so CDP never loses them. Decide what happens to accounts added at run time, change the stub's two-instance test, and stop telling people to load accounts by hand. Still open: one list or one per environment, and who owns it | 9 |

Logging (7) and measuring the session check's cost (8) are kept apart on purpose. Logging helps functional testing and is needed soon. Measuring the cost belongs to performance testing, which comes later.

### Conversations for the team

These are not tickets. Each is written up in [team-conversations.md](team-conversations.md) in this folder.

- Agree the differences between the INS auth diagrams and the code (1)
- Agree how backends learn who is acting (2)
- Move ins-administration onto the INS session (3). This is separate work, and may not use the IDM client and user sign-in the spike built. It depends on whether administrators sign in through IDM or Entra ID
- When and how to start performance testing INS auth (8 and 12): measuring the session check's cost, and deploying trade-imports-idm-stub to perf-test. No performance testing has been done yet

The proposals, by number:

1. Agree the differences between the INS auth diagrams and the code
2. Agree how backends learn who is acting
3. Move ins-administration onto the INS session
4. Serve INS pages correctly behind the routing proxy
5. Rotate the session sealing key without signing users out
6. Guard the session check's read from the primary
7. Structured logging for trade-imports-auth
8. Measure the session check's cost
9. A static account list for trade-imports-idm-stub
10. Sign out of INS
11. Test against real IDM in CDP test
12. Deploy trade-imports-idm-stub to perf-test
13. Pull trade-imports-auth's published image in the stack

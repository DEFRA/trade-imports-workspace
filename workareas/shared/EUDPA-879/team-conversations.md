# INS auth: agenda for the team conversations (EUDPA-879)

Written 21 December 2026, updated 22 December. Four conversations for the INS teams and the owners of the INS auth diagrams. They cover the follow-ups from the spike that need a decision before anyone can raise a ticket. The background is in [findings.md](findings.md).

The spike's other follow-ups are raised as tickets (type Task, parent EUDPA-59, related to EUDPA-879):

- [EUDPA-921](https://eaflood.atlassian.net/browse/EUDPA-921): Serve INS pages correctly behind the routing proxy
- [EUDPA-922](https://eaflood.atlassian.net/browse/EUDPA-922): Pull trade-imports-auth's published image in the stack
- [EUDPA-923](https://eaflood.atlassian.net/browse/EUDPA-923): Harden trade-imports-auth (rotate the sealing key without signing users out, and guard the session check's read from the primary)
- [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924): Structured logging for trade-imports-auth
- [EUDPA-925](https://eaflood.atlassian.net/browse/EUDPA-925): Sign out of INS
- [EUDPA-926](https://eaflood.atlassian.net/browse/EUDPA-926): Test against real IDM in CDP test
- [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927): Keep trade-imports-idm-stub's accounts in memory (was conversation 5, decided 22 December)

## 1. Agree where the code and the diagrams differ

**Decide:** for each row, whether the diagram changes, the code changes, or both stay as they are, with the reason recorded.

**Background:** the spike built Scenarios 0 and 1 and found 31 places where the code and the diagrams differ. None is agreed yet. The diagrams live in `DEFRA/trade-imports-documentation`. See [Where the code and the diagrams differ](findings.md#where-the-code-and-the-diagrams-differ).

**Also decide:** ADR-EUDP-009 ("Where INS Holds a User's Session") is still Proposed. The spike built its Option B. Do the findings confirm it, or does it need changing? Check its sign-out wording against the sign-out row below. See [Open questions](findings.md#open-questions-for-the-team), question 9.

**Unblocks:**
- the forwarded prefix decides how the proxy ticket ([EUDPA-921](https://eaflood.atlassian.net/browse/EUDPA-921)) fixes ins-administration: forward its assets and write every URL with the prefix, or have the proxy stop stripping it ([Unstyled pages behind the proxy](findings.md#unstyled-pages-behind-the-proxy))
- the sign-out scenario is the diagram the sign-out ticket ([EUDPA-925](https://eaflood.atlassian.net/browse/EUDPA-925)) builds to
- the reads from the primary row is the rule the guard in the hardening ticket ([EUDPA-923](https://eaflood.atlassian.net/browse/EUDPA-923)) holds the code to
- 201 or 200, the restarted sign-in and the refused callbacks are small changes to trade-imports-auth and the ins-frontend front door, to raise once agreed
- the diagram changes themselves, in `trade-imports-documentation`

### (a) Decisions needed

| Scenario | Step | Question |
|---|---|---|
| 0 | 2 | The forwarded prefix: must each service write every URL (assets, links, return path) from `X-Forwarded-Prefix`, or should the proxy forward assets or stop stripping the prefix? |
| 0 | 7 | Begin sign-in answers 201. Keep it, or answer 200, since there is no `Location` to send? The row also adds `bindingExpiresAt` to the answer, and that the round trip stores the binding value's hash |
| 0 | 16 | Same 201 or 200 question for complete sign-in. The row also adds `sessionAbsoluteExpiresAt`, the `sign-in-inconsistent` check, the status 3 role rule and the `majority` write |
| 0 | Refused callbacks, four cases | Add a fifth, `sign-in-inconsistent`: 422 from auth, a 401 page from the front door, logged at error as IDM's fault? |
| 0 | Refused callbacks, none shown | Add `502 idm-unavailable`, `422 sign-in-refused` for an ID token that fails validation, and a front door restart for a missing or malformed `state`? |
| 0 | Refused callbacks, the other page | A refused sign-in restarts with no return path. Should the return path survive the restart, and how is a loop stopped if IDM keeps answering with an error? |
| 1 | Starting state | John has two approved roles, but the spike proved one role per organisation. Change the diagram, or keep it and note what is unproven? |
| 1 | 5 | The browser's `Sec-Fetch-*` headers are passed on as `Ins-Browser-Fetch-*` on `POST /sessions/checks`, with a deadline set by the caller, because a Node service's `fetch` overwrites them. Accept the new names in the diagram? |
| 1 | 6, the read | The session check reads from the MongoDB primary. Should the diagrams say which reads must see the latest write? |
| 1 | 6, `lastSeenAt` | State the rule for a user's own page load in the diagram. Kept for now (decided 17 December). When do we revisit it? See conversation 4 |
| 1 | 6 to 8, assertion | Replace the session assertion with the calling frontend's CDP service token? Decided in conversation 2 |
| 1 | 8 and 9, permissions | Take the permissions service steps out? Decided in conversation 2 |
| New | Sign-out | Add a sign-out scenario that ends IDM's session too? Without it, a user is signed straight back in |

### (b) Detail to accept in one batch, unless someone objects

| Scenario | Step | Addition |
|---|---|---|
| 0 | Starting state | A variant where IDM's session is still live, so steps 9 and 10 show no login or picker page |
| 0 | 3 | A prefix that is not a plain path is ignored and logged |
| 0 | 6 | An unsafe return path, or one under `/auth`, is replaced by `/` and logged. Begin can carry `relationshipId` and `forceReselection` |
| 0 | 8 | Cookie name `__Host-ins-signin-binding` and its attributes |
| 0 | 9 | `scope`, `p=<policy>`, `serviceId`, `code_challenge_method=S256`, and `relationshipId` or `forceReselection` when asked for |
| 0 | 14 | The order of checks, and caching of discovery and keys |
| 0 | 15 | The access token, never decoded. A refresh token comes only with `offline_access` |
| 0 | 17 | The return path is checked again. Cookie `__Host-ins-session` and its attributes |
| 0 | End state, `sessionKey` | The record stores `sessionKeyHash` as its id. Only the cookie carries the key |
| 0 | End state, `activeOrganisation` | `organisationId`, `organisationName` and `currentRelationshipId` |
| 0 | End state, round trip | It holds the binding value's hash, not the value |
| 0 | `access-refused` | Status 403, binding cookie cleared. The stub ignores `forceReselection` |
| 1 | 2 | The proxy strips the prefix and sets `X-Forwarded-Prefix`. Follows the Scenario 0 step 2 decision |
| 1 | New refusal branch | `401 session-unknown` and `401 session-expired` redirect to sign-in with the return path. Anything else gives a 500 |
| 1 | 11 | `Cache-Control: no-store` on the page |

### (c) Not built: mark unproven in the diagrams

| Scenario | Step | What is not built |
|---|---|---|
| 0 | End state | `idToken`, `refreshToken`, `csrfSecret` and `actingForOrganisation`: no refresh, forms or delegation |
| 1 | 6, response | `csrfSecret` and the assertion. The fields built are `displayName`, `organisationId`, `organisationName`, `roles` and `lastSeenAt` |
| 1 | 6, refresh | Token refresh |

## 2. Agree how backends learn who is acting

**Decide:**
- Do backends trust the calling frontend's CDP service token and do no user authentication of their own?
- Is the permissions service not going to be built?
- How does a frontend tell a backend who is acting? What does a backend's audit trail need: `sub`, the organisation, the roles?
- Does `sub` count as personal data in logs?

**Background:** the diagrams have a signed session assertion that each backend checks, and a permissions service. Current thinking (18 December) drops both. ins-administration today sends a plain `User-Id` header and a shared secret. A signed JWT option stays on record in case backends must ever check the user. See [The session assertion](findings.md#the-session-assertion) and [Current thinking](findings.md#current-thinking-18-december).

**Unblocks:** the Scenario 1 steps 6 to 9 rows in conversation 1, and moving ins-administration onto the session (conversation 3). If backends must check the user after all, the platform question on a KMS signing key per service comes back ([For the platform](findings.md#for-the-platform-cdp)).

## 3. Move ins-administration onto the INS session

**Decide:**
- Do administrators sign in through IDM or Entra ID? Which roles mean "admin"?
- So, can this work use the IDM client and user sign-in the spike built, or does it need something else?
- When should this work start, and who owns it?

**Background:** ins-administration still signs in through Defra ID with `@hapi/bell`. Only its hidden `/next/session` page uses the INS session. The auth service only knows IDM today. A proposed list of changes is in [What must change on an admin route](findings.md#what-must-change-on-an-admin-route).

**Unblocks:** a ticket to move ins-administration onto the session. It also needs conversation 2's answer, and the fix for its prefix in the proxy ticket ([EUDPA-921](https://eaflood.atlassian.net/browse/EUDPA-921)) (conversation 1).

## 4. When and how to start performance testing INS auth

This covers two follow-ups: measuring the session check's cost, and deploying trade-imports-idm-stub to perf-test.

**Decide:**
- When do we start performance testing INS auth? No performance testing has been done yet.
- Do we deploy the stub to perf-test with more than one instance, and when?
- What do we measure first: timings in dev from the logs, a k6 scenario in `trade-imports-performance-tests`, or both?

**Background:** each page load makes one call to the auth service, one AES-GCM open, one SHA-256 hash and one read from the MongoDB primary, and on the user's own page loads one `majority` write. None of it is measured. CDP runs one stub instance, and more than one is proven only by the stub's own test. See [Answers to the ticket's questions](findings.md#answers-to-the-tickets-questions) and [Known limits](findings.md#known-limits-of-the-spike-only).

**Also decide:** should `lastSeenAt` move less often, or with a lower write concern? This waits for the measurements, and is when to revisit the `lastSeenAt` rule from conversation 1.

**Unblocks:** tickets to measure the session check and to deploy the stub to perf-test. Timings from dev need the structured logging ticket ([EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924)) first. The stub in perf-test needs accounts, which come from the seed list in [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927).

## Already answered

- **A static account list for trade-imports-idm-stub (was conversation 5):** decided 22 December by the team lead, and its own ticket, [EUDPA-927](https://eaflood.atlassian.net/browse/EUDPA-927). On 22 December Luke's account was gone in dev and test, and the stub refused his sign-in as no account, because Redis on CDP is not permanent storage. The stub will keep its accounts in memory, loaded at start-up from a checked-in seed list, probably the stack's `docker/stack/idm/accounts.json`. Redis stays for sessions, grants and tokens, which are fine to lose. Still open, and noted in the ticket: one list for every environment or one per environment, and who owns it. See [For the INS teams](findings.md#for-the-ins-teams-building-the-real-flow).

- **Structured logging for the auth service:** it has its own ticket, [EUDPA-924](https://eaflood.atlassian.net/browse/EUDPA-924).
- **Moving test to real IDM:** tracked by [EUDPA-926](https://eaflood.atlassian.net/browse/EUDPA-926), "Test against real IDM in CDP test".

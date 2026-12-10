# IDM contract tests: findings

What we have learned about IDM (Defra ID) and its stub while building the
contract suite in `trade-imports-ins-frontend/contract/idm/`. Rows here feed
the behaviour table on the Confluence page
[03 INS Auth Tests Against IDM](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6650628406/03+INS+Auth+Tests+Against+IDM).

## State of the suite

- On branch `feat/EUDPA-855-idm-contract-tests` in `trade-imports-ins-frontend`, draft pull request [#118](https://github.com/DEFRA/trade-imports-ins-frontend/pull/118).
- `npm run test:contract` runs it; `IDM_UNDER_TEST` chooses `stub` (the default) or `cpdev`. [`contract/README.md`](https://github.com/DEFRA/trade-imports-ins-frontend/blob/feat/EUDPA-855-idm-contract-tests/contract/README.md) explains how to run it in both modes, including starting the stub.
- Each IDM has an employee (an `Employee` relationship with an organisation) and a citizen, both holding the `Notifier` role. Agents are not yet covered. The stub's are written through its Admin API; cpdev's are Government Gateway test accounts with no second factor.
- Nineteen tests: sign-in and token exchange; the access token being a JWT; each user's relationship, roles and identity claims; for an employee and a citizen with several roles, exactly their roles for the service; and for an employee of two organisations, what signing in returns with and without a `relationshipId`. Against the stub, 18 pass and the access token test is an expected fail, a known difference ([questions.md](questions.md) Q5). Against cpdev, the 8 for the plain employee and citizen passed before the access token test was added; the other 10 are skipped there until cpdev has users with several roles and with two organisations ([questions.md](questions.md) Q4).
- The suite sends PKCE (S256) to both IDMs, because the stub requires it. Real IDM accepts it, and also works without it (the probe sent none), though its discovery document does not advertise it.
- The stub runs in the workspace stack under `--profile idm`, at the commit `docker/stack/stubs.compose.yml` pins, and the contract tests run against it locally and in CI (EUDPA-879).

## Real IDM in cpdev

- Discovery: `https://your-account.cpdev.cui.defra.gov.uk/idphub/b2c/b2c_1a_cui_cpdev_signupsignin/.well-known/openid-configuration`.
- Issuer, authorize and token endpoints are Azure B2C at `dcidmtest.b2clogin.com`. The end-session endpoint is on `your-account.cpdev.cui.defra.gov.uk`.
- The discovery document lists no `code_challenge_methods_supported`: no PKCE.
- `scopes_supported` is `["openid"]`.
- Claims: `sub`, `contactId`, `email`, `firstName`, `lastName`, `serviceId`, `correlationId`, `sessionId`, `uniqueReference`, `loa`, `aal`, `enrolmentCount`, `enrolmentRequestCount`, `currentRelationshipId`, `relationships`, `roles`, `amr`, `iss`, `iat`, `exp`, `aud`, `acr`, `nonce`, `auth_time`.
- The client ID, client secret and service ID are CDP secrets, not in `cdp-app-config`.
- The registration app needs the VPN (to confirm: what a run without it showed).

### The sign-in journey

1. B2C `authorize` redirects (302) to the Defra registration app, `/registration/oidc/authorize`, adding `correlationId`, `sessionId`, `request_uri` and `max_age`.
2. The registration app refuses a request without browser headers with a 400 "Sorry, there is a problem with the service". With a browser User-Agent and Accept it redirects to `/registration/journey/check-js`.
3. The JavaScript check page holds a `checkJs` form with a hidden `crumb`. Posting it leads to a "Submitting Callback" page that posts `code`, `state` and `iss` to B2C's `/oauth2/authresp`.
4. B2C answers with a self-asserted page (`SETTINGS.api` is `SelfAsserted`) holding `authenticationMethodsEnabledString` = `one|scp` and a required `amrExecuted`. `one` is GOV.UK One Login, `scp` is Government Gateway. In a browser it reads "How do you want to sign in?" with "Sign in with GOV UK One Login" and "Sign in with Government Gateway".
5. Choosing a method posts `request_type=RESPONSE&amrExecuted=<method>` to `…/SelfAsserted?tx=<transId>&p=<policy>` with the page's `X-CSRF-TOKEN`, answered `200 {"status":"200"}`, then `GET …/api/SelfAsserted/confirmed?rememberMe=false&csrf_token=…&tx=…&p=…`.
6. For `scp`, B2C redirects to Government Gateway's test environment, `www.ete.access.service.gov.uk/authorize`, which redirects to `/login/signin/creds`: "Sign in using Government Gateway". Its `loginForm` posts `user_id`, `password` and hidden `tes`, `csrfToken` and `profile` (empty in the HTML; `device-profile.js` likely fills it). Credentials are entered here, not at Defra ID.
7. Posting `user_id` and `password` with `profile` empty is accepted for an account without a second factor: 303, then `/multi-factor/start/…` 302 straight through, then B2C `oauth2/authresp` 200 with `state`, `code` and `ui_locales`.
8. B2C answers with another self-asserted "Loading..." page holding one required text box, `internalRedirect`. Its template (`/content/internal-redirect/internal-redirect?serviceId=…&amr=scp`) shows "Redirecting..." and its script (`internal-redirect.min.js`) only clicks Continue on load, so a browser sends `internalRedirect` empty. The method-choice template's script (`identity-provider/select.min.js`) splits `authenticationMethodsEnabledString` on `|` into radios and copies the chosen value into `amrExecuted`.

ins-frontend's dev and test environments both use this cpdev IDM, each with its own callback URL (`…dev.cdp-int…/auth/callback`, `…test.cdp-int…/auth/callback`). The browser sign-in starts at `/auth/idm/sign-in`.

9. Posting `internalRedirect` empty to `SelfAsserted` answers `200 {"status":"200"}`, and `…/confirmed` redirects (302) to the client's `redirect_uri` with `state` and `code` (`response_mode=query`). `state` matches.

### Tokens (scp account, no PKCE)

- Token exchange with `client_secret` and no `code_verifier`: 200.
- Token response fields: `access_token`, `id_token`, `token_type` (`Bearer`), `not_before`, `expires_in` (3600), `expires_on`, `resource`, `id_token_expires_in` (1200), `profile_info`, `scope` (`<clientId> offline_access openid`), `refresh_token`, `refresh_token_expires_in` (86400).
- ID token claims: `exp`, `nbf`, `ver`, `iss`, `sub`, `aud` (the client ID), `acr` (`b2c_1a_cui_cpdev_signupsignin`), `nonce` (echoed), `iat`, `auth_time`, `aal` (string `"1"`), `serviceId` (echoed), `correlationId`, `currentRelationshipId`, `sessionId`, `amr` (string `"scp"`), `email`, `contactId`, `firstName`, `lastName`, `uniqueReference`, `loa` (number 1), `enrolmentCount`, `enrolmentRequestCount`, `relationships` (strings of 6 colon-separated parts), `roles` (strings of 3 colon-separated parts), `at_hash`. Lifetime 1200 seconds.
- The access token is a JWT: the ID token's identity claims plus `azp` and `ver`, without `acr`, `auth_time` or `at_hash`. `aud` is the client ID. Lifetime 3600 seconds.

Over plain HTTP, steps 1 to 4 need a browser User-Agent and Accept, cookies kept per host, whole cookie values (B2C's contain `=`), and `Origin` and `Referer` on form posts.

## The stub against real IDM

| Behaviour | Real IDM (cpdev) | Stub |
|---|---|---|
| PKCE | optional: accepted with and without; the guide calls it "Recommended"; not advertised in discovery | required for every client (`pkce: { required: () => true }` in `src/oidc/oidc-setup.js`); refuses an authorize request without it |
| Policy names | `b2c_1a_cui_cpdev_signupsignin` and others | only `b2c_1a_signupsignin`, `b2c_1a_signupsigninalt`, `b2c_1a_signupsigninsfi`; others 404 at discovery |
| Login | GOV.UK One Login or Government Gateway, with a password and usually a second factor | a username (email or CRN) only, no password |
| Journey before login | registration app JavaScript check, then B2C method choice | none |
| Access token format | a JWT: the id token's identity claims plus `azp` and `ver` | not a JWT: an opaque string, so ins-frontend's `/auth/callback`, which decodes it as a JWT, would fail against the stub ([questions.md](questions.md) Q5; a known difference in the contract tests) |
| Access token lifetime | 3600 seconds (`expires_in` 3600) | 1200 seconds by default (`ACCESS_TOKEN_TTL_SECONDS`) |
| `aal` claim | string `"1"`, where IDM's guide describes "a numeric value" | whatever the seed holds; the seed data holds number `1` |
| User with several organisations | the picker; the token holds the relationships selected in the session, per IDM's guide (not yet tested) | no picker; every relationship holding a role for the service, or only the one named by `relationshipId` ([questions.md](questions.md) Q4) |
| `forceReselection=true` | sends the user back to the picker to select an additional organisation, per IDM's guide (not yet tested) | ignored: the token is the same as without it ([questions.md](questions.md) Q6, [probe](force-reselection-probe.md)) |
| Organisation with no role for the service | not yet known whether it can be picked or appear in the token ([questions.md](questions.md) Q7) | left out of the token |
| `relationshipId` the user does not have | not yet known ([questions.md](questions.md) Q7, Q9) | accepted, by its source (`src/oidc/claim-factory.js`), not yet run: the token holds no relationships or roles, and `currentRelationshipId` is the `relationshipId` sent |
| Pre-filling the login field (`login_hint`) | not yet known ([questions.md](questions.md) Q8) | not read; the login page has one field, email or CRN, and no password |
| Role `status` | 1 to 7; 3 is Complete (approved), per IDM's guide section 7.1.2; `roles` lists every status | whatever the seed holds, unfiltered; the seed data holds 3 |
| Docker healthcheck | not applicable | the `production` image's `node -e` healthcheck never exits on Node 24, so it always times out and the container is marked unhealthy ([questions.md](questions.md) Q10) |
| Token response fields | adds `not_before`, `expires_on`, `resource`, `id_token_expires_in`, `profile_info`, `refresh_token_expires_in` | not yet compared; oidc-provider's standard set |
| Token response `scope` | `<clientId> offline_access openid` | `openid offline_access` (the stub's own test asserts this) |
| ID token claims | adds `nbf`, `ver`, `at_hash` | not yet compared |

## IDM's guide against what we send

IDM's guide is the IDM team's _Technical Onboarding Guide for Core Service
v1.1_ (a copy is in `workareas/auth/`).

| Parameter | The guide says | ins-frontend sends | The contract tests send | IDM in cpdev |
|---|---|---|---|---|
| `code_challenge` (authorize) | Recommended, for all client types including confidential web apps | none | S256 | accepts with and without |
| `code_verifier` (token) | Recommended; required if PKCE was used | none | sent | accepts with and without |
| `response_mode` (authorize) | `form_post` "is the default and recommended for best security" | `query` | `query` | accepts `query` |
| `scope` (token) | Required: the scopes sent to `/authorize` | none (`@hapi/bell` sends `scope` on the token exchange only when configured with `tokenParams`) | none | issues tokens without it |

`@hapi/bell` can send PKCE: its OAuth 2 provider takes a `pkce` setting, and
sends `code_verifier` on the token exchange when it is set.

## Open questions

- For the IDM team: [questions.md](questions.md) Q1 (PKCE in the stub), Q2 (`response_mode`), Q3 (`scope` on the token exchange), Q4 (the organisation picker), Q5 (the stub's access token), Q6 (`forceReselection`), Q7 (which organisations can be picked and reach the token), Q8 (`login_hint` in the stub), Q9 (what a `relationshipId` is, and how far it is unique), Q10 (the image's healthcheck never exits).
- Testing organisation choice against cpdev needs a test account with two organisations. We cannot set one up until we have `defra.dev` email addresses for test accounts.
- Whether Defra ID offer a supported route for automated tests to sign in.

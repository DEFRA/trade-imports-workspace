# IDM contract tests: questions

Questions the IDM contract tests have raised, who they are for, and the
answers. The evidence behind each is in [`findings.md`](findings.md).

Each question has a status: open, asked or answered.

"IDM's guide" is the IDM team's _Technical Onboarding Guide for Core Service
v1.1_.

## Q1. Why does the stub require PKCE when IDM does not?

- **For:** the IDM team, who own IDM and its stub
  ([DEFRA/customer-identity-performance-stub](https://github.com/DEFRA/customer-identity-performance-stub/tree/develop))
- **Status:** open
- **Raised:** 30 November 2026

### What we found

| Authorize request | IDM in cdpdev | Stub (`develop`) |
|---|---|---|
| With PKCE (`code_challenge_method=S256`) | accepted | accepted |
| Without PKCE | accepted | refused: `invalid_request`, "Authorization Server policy requires PKCE to be used for this request" |

IDM's discovery document in cdpdev lists no `code_challenge_methods_supported`.

IDM's guide lists `code_challenge` on the authorize request as
"Recommended", and says PKCE "is now recommended for all application types -
native apps, SPAs, and confidential clients like web apps". It lists
`code_verifier` on the token exchange as "Recommended … Required if PKCE was
used in the authorization code grant request".

The stub requires PKCE for every client. Its `src/oidc/oidc-setup.js` sets
`pkce: { required: () => true }`.

Our client is confidential: it sends a client secret to the token endpoint.
`trade-imports-ins-frontend` sends no PKCE today, so its sign-in works with
IDM and is refused by the stub.

### Why it matters

A stub that refuses what IDM accepts makes a service fail against the stub
when it would work against IDM. We cannot use the stub to test our sign-in
as it is.

### What we would like to know

1. Is requiring PKCE in the stub a deliberate choice, to steer services towards what the guide recommends?
2. Does IDM plan to require PKCE?
3. Should the stub accept a request without PKCE from a confidential client, to match IDM?

### Answer

None yet.

## Q2. Should we send `response_mode=form_post` rather than `query`?

- **For:** the IDM team
- **Status:** open
- **Raised:** 30 November 2026

### What we found

IDM's guide says of `response_mode` on the authorize request: "The
form_post response mode is the default and recommended for best security."

`trade-imports-ins-frontend` sends `response_mode=query`, and so do our
contract tests. IDM in cdpdev accepts it and redirects to the callback with
`code` and `state` in the query string. The stub does the same.

### Why it matters

With `query`, the authorization code is in the callback URL, so it can end
up in browser history and server logs. If IDM stops accepting `query`, our
sign-in stops working.

### What we would like to know

1. Does IDM expect services to use `form_post`?
2. Will IDM keep accepting `query`?
3. Does the stub support `form_post`, so we can test it before we switch?

### Answer

None yet.

## Q3. Is `scope` required on the token exchange?

- **For:** the IDM team
- **Status:** open
- **Raised:** 30 November 2026

### What we found

IDM's guide lists `scope` as "Required" on the token exchange: "It should
include the scopes that was included in the request to the /authorize
endpoint."

`trade-imports-ins-frontend` sends no `scope` on the token exchange. It uses
`@hapi/bell`, which adds one only when configured to, and our configuration
does not. Our contract tests send none either. IDM in cdpdev issues tokens
without it: an access token, an id token and a refresh token, with `scope`
in the response set to `<client ID> offline_access openid`.

### Why it matters

Our sign-in relies on IDM not enforcing a parameter its guide says is
required. If IDM starts enforcing it, our sign-in stops working.

### What we would like to know

1. Is `scope` required on the token exchange, or is the guide out of step with IDM?
2. Does leaving it out change what IDM issues?
3. Does IDM plan to enforce it?

### Answer

None yet.

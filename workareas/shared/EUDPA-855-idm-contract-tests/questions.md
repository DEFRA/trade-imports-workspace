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

| Authorize request | IDM in cpdev | Stub (`develop`) |
|---|---|---|
| With PKCE (`code_challenge_method=S256`) | accepted | accepted |
| Without PKCE | accepted | refused: `invalid_request`, "Authorization Server policy requires PKCE to be used for this request" |

IDM's discovery document in cpdev lists no `code_challenge_methods_supported`.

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
contract tests. IDM in cpdev accepts it and redirects to the callback with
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
does not. Our contract tests send none either. IDM in cpdev issues tokens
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

## Q4. What does a sign-in through the organisation picker return, and does the stub match it?

- **For:** the IDM team
- **Status:** open
- **Raised:** 1 December 2026

### What we found

IDM sends a user with relationships to more than one organisation through
an organisation picker during sign-in. We cannot test it yet: we have no
cpdev test account with more than one organisation.

IDM's guide says:

- `relationshipId` on the authorize request is optional, and "will be used to pre-select an organisation for a user during the authentication".
- `forceReselection` on the authorize request prompts a user with several organisations to select an additional one.
- The `relationships` claim holds "the relationships the user has selected to sign into the service … within their current session", and `roles` "the roles related to the relationship the user has selected".
- `currentRelationshipId` is the relationship "as selected in the Picker".
- `enrolmentCount` counts enrolments "for this service, across all organisations".

The stub has no picker:

| Sign-in | Stub returns |
|---|---|
| Without `relationshipId` | every relationship holding a role for the requested `serviceId`, all their roles, and the first relationship as `currentRelationshipId` |
| With `relationshipId` | only that relationship and its roles, with it as `currentRelationshipId` |

The stub's `enrolmentCount` counts the user's roles for the service across
all their relationships, chosen or not, as the guide describes.

### Why it matters

Our contract tests check the stub's behaviour for a user with two
organisations. By the guide, a sign-in without `relationshipId` would show
IDM's picker and return only the organisation picked, where the stub
returns every organisation. To run these tests against IDM we need to know
what IDM returns, and the stub may need to change to match.

### What we would like to know

1. Does a sign-in with `relationshipId` still show the picker, with that organisation pre-selected, or does it skip the picker?
2. After the user picks one organisation, does the token hold only that relationship and its roles?
3. Is returning every organisation, as the stub does without `relationshipId`, something IDM ever does? If not, should the stub show a picker or require `relationshipId`?
4. Can you set up a cpdev test account with two organisations, both holding the `Notifier` role for our service? We cannot set one up ourselves until we have `defra.dev` email addresses for test accounts.

Q6 and Q7 follow on from this question: reselecting an organisation, and
which organisations reach the picker and the token.

### Answer

None yet.

## Q5. Why is the stub's access token not a JWT, when IDM's is?

- **For:** the IDM team
- **Status:** open
- **Raised:** 2 December 2026

### What we found

| | IDM in cpdev | Stub (`develop`) |
|---|---|---|
| Access token | a JWT, carrying the id token's identity claims plus `azp` and `ver`, with `aud` set to our client ID | an opaque string, not a JWT |

Our contract tests check that the access token is a JWT whose `aud`,
`serviceId` and `sub` match the client, the service and the signed-in
user. The test passes against IDM and fails against the stub, where we
record it as a known difference.

### Why it matters

`trade-imports-ins-frontend` decodes the access token as a JWT when a user
signs in, so its sign-in would fail against the stub where it works
against IDM.

### What we would like to know

1. Can the stub issue a JWT access token, with the claims IDM puts in one?
2. If not, should services treat IDM's access token as opaque, rather than reading claims from it?

### Answer

None yet.

## Q6. Will the stub support `forceReselection`, and what does reselection return in IDM?

- **For:** the IDM team
- **Status:** open
- **Raised:** 8 December 2026

### What we found

IDM's guide says `forceReselection=true` on the authorize request "prompts a
user that has multiple organisations associated with the service to select
an additional organisation", so the user can be "authenticated as a
representative of multiple organisations". IDM's FAQ gives an example where
the newly picked organisation is added to the token's `relationships`.

The stub ignores `forceReselection`: it appears nowhere in its source. A
throwaway contract test, run against the stub at the commit the suite pins
and then deleted, compared each sign-in with and without
`forceReselection=true`:

| Sign-in | With `forceReselection=true` |
|---|---|
| Fresh sign-in, no `relationshipId` | the same token: every organisation holding a role for the service, the first as current |
| Fresh sign-in with `relationshipId` | the same token: only that organisation |
| Second sign-in in the same browser, after signing in for one organisation | the same token. Both sign in straight away, with no login page and no picker |

The second sign-in in the same browser returns both organisations. That
looks like reselection adding one, but the same request without
`forceReselection` returns the same token: it is the stub returning every
organisation when no `relationshipId` is sent (Q4).

The test, its output and how to run it again are in
[`force-reselection-probe.md`](force-reselection-probe.md).

### Why it matters

The INS sign-in design (EUDPA-879) sends a user who has no approved role at
the organisation they picked back to IDM with `forceReselection=true`, so
they can pick another. Against the stub, that step does nothing, and a test
of it can appear to pass when the stub has done nothing.

### What we would like to know

1. Will the stub support the picker and `forceReselection`?
2. After a user picks another organisation through `forceReselection`, does the token hold both relationships, with `currentRelationshipId` set to the one just picked? Does `roles` then cover both?
3. Does the picker show organisations the user has already selected in the session?

### Our suggestion

A picker in the stub would be the closest match to IDM: a second step on the
stub's login page, after the account lookup, listing the account's
relationships for the requested service and passing the chosen one on as
the `relationshipId` the stub already honours. `forceReselection=true` would
show the same step again. The stub is public, so we can offer a pull request
if the IDM team would like one.

Until then, the INS front door will show a page of its own, only when it is
configured for the stub: each test user's email with each of their
organisations, from the stub's Admin API. Choosing one starts sign-in with
that relationship's `relationshipId`, and the user pastes the email into the
stub's login page. The page goes when the stub has a picker.

### Answer

None yet.

## Q7. Which organisations can a user pick, and which reach the token?

- **For:** the IDM team
- **Status:** open
- **Raised:** 8 December 2026

### What we found

IDM's guide (section 7.1.2) gives a role's `status` as 1 Incomplete,
2 Pending, 3 Complete (approved), 4 Complete (Rejected), 5 Blocked,
6 Access Removed and 7 Offboarded. It says `roles` holds the enrolments for
"all the relationships a user has selected in the Picker", so a token can
carry roles of any status.

The stub's token holds only relationships that have at least one role for
the requested `serviceId`, whatever that role's status. A relationship with
no role for the service is left out entirely (`src/oidc/claim-factory.js`).

### Why it matters

The INS sign-in design refuses a user who picks an organisation where none
of their roles is approved (`access-refused`). That can happen only if the
picker offers such an organisation. To test it against the stub we seed a
role with status 2 (Pending), because an organisation with no role never
reaches the stub's token.

### What we would like to know

1. Does the picker list only organisations where the user has an approved role for the service, or also those whose roles are Pending, Rejected, Blocked or Access Removed?
2. Can an organisation where the user has no role for the service, only an enrolment request, be picked and appear in the token?
3. What does IDM do with a `relationshipId` the user does not have, or one with no role for the service: show the picker, or return an error to the callback?

### Answer

None yet.

## Q8. Will the stub accept `login_hint`?

- **For:** the IDM team
- **Status:** open
- **Raised:** 8 December 2026

### What we found

The stub's login page has one field, "Email address or CRN", and no
password (`src/views/interaction/login.njk`). It looks the account up by
email, ignoring case, or by CRN. It does not read `login_hint`, the
standard OpenID Connect parameter that pre-fills that field: nothing in
its source mentions it.

### Why it matters

Until the stub has a picker, the INS front door's stub-only page (Q6) tells
the user which email to paste into the stub's login page. With `login_hint`
the stub could fill it in, and the user would only press Sign in.

### What we would like to know

1. Will the stub pre-fill its login field from `login_hint`?
2. Does IDM read `login_hint`, and if so, which field does it fill?

### Answer

None yet.

## Q9. What is a `relationshipId`, and how far is it unique?

- **For:** the IDM team
- **Status:** open
- **Raised:** 8 December 2026

### What we found

IDM's guide (section 7.1.1) calls `relationshipId` the "Unique ID of a
relationship the user has selected", separate from `organisationId`, the
"Unique ID of the organisation linked to the relationship". So it names one
user's link to one organisation: two users at one organisation share the
`organisationId` and hold different `relationshipId`s.

The Customer Sync Data Model has a `Connection` entity, linking a contact
to an account, with its own `connectionid`. Neither document says whether
`relationshipId` is that `connectionid`.

The stub does not check that a `relationshipId` on the authorize request
belongs to the user who signs in. If it does not, the token holds no
relationships and no roles, but `currentRelationshipId` is still the
`relationshipId` sent (`src/oidc/claim-factory.js`).

### Why it matters

The INS auth service stores the organisation by `organisationId`, and
keeps `currentRelationshipId` as IDM's handle for the user's link, to send
back as `relationshipId` when the user returns to an organisation. It
refuses a sign-in whose `currentRelationshipId` is not one of the token's
`relationships`.

### What we would like to know

1. Is `relationshipId` the Dynamics `connectionid`, or another ID?
2. Is it unique across all users, or only within one user's relationships?
3. Does it change if a user's relationship with an organisation is removed and added again?
4. Can IDM ever issue a token whose `currentRelationshipId` is not in its `relationships`? Should the stub refuse a `relationshipId` that does not belong to the user?

### Answer

None yet.

## Q10. Can the stub's Docker healthcheck exit once it has an answer?

- **For:** the IDM team
- **Status:** open
- **Raised:** 9 December 2026

### What we found

The stub's `production` image checks its health with:

```dockerfile
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:${PORT}/health/ready', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"
```

On the image's Node 24, `/health/ready` answers 200, but the command never
exits: Node's HTTP agent keeps the connection open by default, so the
process waits until Docker's 5-second timeout stops it. Docker records
"Health check exceeded timeout (5s)", and after 3 tries marks the container
unhealthy, so `docker compose up --wait` fails.

The INS workspace stack runs the stub and replaces the healthcheck with
`wget -q --spider http://127.0.0.1:3200/health/ready`, which the image has.

### Why it matters

Anyone running the published image, or the `production` target, with
Docker's healthcheck sees a healthy stub marked unhealthy, and anything
that waits for it to be healthy never starts.

### What we would like to know

1. Can the healthcheck exit once it has the status, for example by calling `process.exit` with 0 for a 200 and 1 for anything else? We can offer a pull request.

### Answer

None yet.

## Q11. Is the IDM stub deployed in CDP, and can services in dev sign in through it?

- **For:** the IDM team
- **Status:** open
- **Raised:** 15 December 2026

### What we found

The INS workspace stack runs the stub (`customer-identity-performance-stub`)
locally and in CI, and the INS auth service, `trade-imports-auth`, signs users
in through it there. In CDP there is no such service: `cdp-app-config` has no
entry for it in any environment, and `cdp-app-deployments` deploys it nowhere.

So in CDP dev, INS can only sign in through real IDM in cpdev, as it does in
test. For now INS will use real IDM in both dev and test.

### Why it matters

Signing in through the stub in dev would let us test with any number of
users, organisations and roles, seeded through its Admin API, without
`defra.dev` test accounts set up by hand in cpdev. It would also let CDP's
dev e2e runs sign in without real credentials.

### What we would like to know

1. Do you, or another team, run the stub as a CDP service, in dev or perf-test? If so, which, and can INS register a client with it?
2. If not, would you deploy it, or would you rather a consuming team (INS) ran its own instance from your image?
3. If a consuming team runs it, is there a published image to deploy, rather than building it from your repo at a commit?

### Answer

None yet.

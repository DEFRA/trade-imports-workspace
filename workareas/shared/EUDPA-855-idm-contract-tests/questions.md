# IDM contract tests: questions

Questions the IDM contract tests have raised, who they are for, and the
answers. The evidence behind each is in [`findings.md`](findings.md).

Each question has a status: open, asked or answered.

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

The stub's README says PKCE is enforced, S256 only.

Our client is confidential: it sends a client secret to the token endpoint.
`trade-imports-ins-frontend` sends no PKCE today, so its sign-in works with
IDM and is refused by the stub.

### Why it matters

A stub that refuses what IDM accepts makes a service fail against the stub
when it would work against IDM. We cannot use the stub to test our sign-in
as it is.

### What we would like to know

1. Is PKCE required, recommended or optional for a confidential client of IDM?
2. Does IDM plan to enforce PKCE?
3. Should the stub accept a request without PKCE from a confidential client, to match IDM?

### Answer

None yet.

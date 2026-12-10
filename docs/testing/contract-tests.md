# Contract tests

**Check that two sides of a boundary still agree, without running both together.**

This page records the contract tests for the Import Notification Service (INS):
the boundaries they cover, how we test each one, and which tests exist. For the
general theory, see [Contract testing](theory/contract-testing.md).

## The approach

How we test a boundary depends on who controls the other side.

- **Outside providers** are services we call and don't control. We test against a
  stub, and check on a schedule that the stub still behaves like the real service
  (Martin Fowler's [contract test](https://martinfowler.com/bliki/ContractTest.html)).
- **Everywhere else, we are the provider, or we own both sides.** We use
  provider-driven contract testing: the provider publishes a contract, and tests
  prove what we send matches it. For messages, the contract is a JSON schema in a
  pinned release of `trade-imports-schemas`. For HTTP calls, it is the backend's
  saved OpenAPI description.

We don't use Pact. It needs both sides to take part, which outside teams won't, and
without a shared broker, which neither Defra nor CDP provides, it costs more to
maintain than it adds over OpenAPI checks.

### What a contract test checks

A contract test checks the shape of what passes between two sides, not the data in
it: the fields one side relies on, their types, which are always present, and the
status codes and errors it handles. It doesn't check values, which change over time
for reasons that don't matter to our code. Data a stub holds for our own tests is
test data, not part of the contract.

### Where contract tests live and run

| The contract is | Tests live | They run |
|---|---|---|
| A live outside service that GitHub Actions can reach (it's on the internet) | in the consumer's repo | on pull requests against a stub, and on a schedule against the real service, in GitHub Actions |
| A live outside service that GitHub Actions can't reach (only from CDP, or locally over AWS OpenVPN or Defra's corporate VPN) | in `trade-imports-contract-tests` (planned) | on pull requests against a stub in GitHub Actions, and on a schedule against the real service on CDP |
| A versioned file we publish, such as a schema or OpenAPI description | in the provider's repo (the service that sends the message or serves the API), and in each consumer's repo that checks against it | on every pull request. A pinned file doesn't change on its own, so there's no schedule |

When and how each contract test runs will be in `contract-tests-gh-actions.md` and
`contract-tests-cdp.md` (both planned). The GitHub Actions runs that post to Slack are
in [gh-actions-slack.md](gh-actions-slack.md).

## The boundaries

| Boundary | Examples | Our role | The contract |
|---|---|---|---|
| [Outside providers](#outside-providers) | IDM, MDM | consumer | the real service's behaviour |
| [Outside consumers](#outside-consumers) | TDS, PIMS | provider | a schema in a pinned release |
| [Messages between our services](#messages-between-our-services) | animals backend → dynamics gateway, ins-backend | provider and consumer | a schema in a pinned release |
| [HTTP calls between our services](#http-calls-between-our-services) | frontends → backends | provider and consumer | the backend's saved OpenAPI description |

## Contract tests by boundary

Status is **In place** or **Planned**.

### Outside providers

| Contract test | Repo | What it checks | Status |
|---|---|---|---|
| IDM sign-in | `trade-imports-ins-frontend` | Signing in by direct HTTP requests gives the same answers from the stub and from real IDM in cpdev | In place |
| MDM | `trade-imports-contract-tests` | The stub reference data tests against gives the same answers as real MDM | Planned |

The IDM contract tests (`npm run test:contract`,
[workflow](../../repos/trade-imports-ins-frontend/.github/workflows/idm-contract-tests.yml))
run:

- on pull requests that change the tests or the stub version, against a pinned stub.
  These block the merge.
- daily and on demand, against the stub and real IDM. These don't block. A failure
  points at IDM or a lapsed test account.

They cover every service that signs in through IDM only while the four copies of
the sign-in code (`trade-imports-ins-frontend`, `trade-imports-animals-frontend`,
`trade-imports-plants-frontend`, `trade-imports-ins-administration`) keep the same
scope and claims as the tests.

### Outside consumers

| Contract test | Provider | Outside consumer | What it checks | Status |
|---|---|---|---|---|
| Pinned schema releases | `trade-imports-schemas` | all | Each schema is in a fixed, versioned release that never changes, and messages point at it, not at `main` | Planned |
| GBN-AG notification event | `trade-imports-animals-backend` | TDS | Every event version it sends matches its `gbn-ag-event-*-v1` schema | Planned |
| GBN-AG PIMS message | `trade-imports-dynamics-gateway` | PIMS | Every PIMS message version it sends matches its `gbn-ag-pims-v0.x` schema | Planned |

The pinned releases come first: the other tests check against them. Whether TDS and
PIMS validate against the schemas is up to them.

### Messages between our services

| Contract test | Repo | What it checks | Status |
|---|---|---|---|
| GBN-AG notification event | `trade-imports-animals-backend` | The events it sends match their schemas. The same test as for TDS above | Planned |
| Gateway consumes schema examples | `trade-imports-dynamics-gateway` | Its tests use the schemas repo's example events, not its own copies | Planned |
| ins-backend consumes schema examples | `trade-imports-ins-backend` | Its tests use the schemas repo's example events, not its own copies | Planned |

The consumers test against copies of events kept in their own repos today. Those
copies can repeat the provider's mistakes, so both sides agree and are both wrong.
Testing both sides against the schema catches that.

### HTTP calls between our services

Each backend marks as required every field it always returns, saves its OpenAPI
description, fails its build on a breaking change, and checks its real responses
against the description. Each caller checks its requests and stubs against the saved
file in the backend's repo.

| Provider | Callers | Provider checks | Caller checks |
|---|---|---|---|
| `trade-imports-animals-backend` | animals-frontend, ins-administration | Planned | Planned |
| `trade-imports-plants-backend` | plants-frontend, ins-administration | Planned | Planned |
| `trade-imports-address-book` | animals-frontend, plants-frontend, ins-frontend | Planned | Planned |
| `trade-imports-reference-data` | animals-frontend, plants-frontend, ins-frontend | Planned | Planned |
| `trade-imports-ins-backend` | ins-frontend | Planned | Planned |
| `trade-imports-dynamics-gateway` | ins-administration | Planned | Planned |

Until these exist, the stack's end-to-end tests cover these calls, because they run
both sides together. They don't cover one side being deployed ahead of the other, so
backend changes should stay backward compatible and deploy before the frontends that
need them.

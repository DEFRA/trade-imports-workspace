# Contract tests

**Check that two sides of a boundary still agree, without running both together.**

This page records the contract tests for the Import Notification Service (INS):
the boundaries they cover, how we test each one, and which tests exist. For the
general theory, see [Contract testing](theory/contract-testing.md).

INS has no consumers in production yet, and our contracts still change often. A
break costs only a red dev environment, because we change both sides together. So
we keep contract tests light: accurate contracts and honest stubs, with no releases
to manage. Outside providers are the exception. They change on their own schedule,
so we check them against the real service now. Once a contract has consumers in
production, we tighten it (see
[When a contract has consumers in production](#when-a-contract-has-consumers-in-production)).

## The approach

How we test a boundary depends on who controls the other side.

- **Outside providers** are services we call and don't control. We test against a
  stub, and check on a schedule that the stub still behaves like the real service
  (Martin Fowler's [contract test](https://martinfowler.com/bliki/ContractTest.html)).
- **Everywhere else, we are the provider, or we own both sides.** We use
  provider-driven contract testing: the provider publishes a contract, and tests
  prove both sides match it. For messages, the contract is a JSON schema in
  `trade-imports-schemas`. For HTTP calls, it is the backend's OpenAPI description.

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
| A live outside service that GitHub Actions can't reach (only from CDP, or locally over Defra's corporate VPN) | in `trade-imports-contract-tests` (planned) | on pull requests against a stub in GitHub Actions, and on a schedule against the real service on CDP |
| A schema or OpenAPI description we own | in the provider's repo, and in each consumer's repo that checks against it | on every pull request |

When and how each contract test runs will be in `contract-tests-gh-actions.md` and
`contract-tests-cdp.md` (both planned). The GitHub Actions runs that post to Slack
are in [gh-actions-slack.md](gh-actions-slack.md).

## The boundaries

| Boundary | Examples | Our role | The contract |
|---|---|---|---|
| [Outside providers](#outside-providers) | IDM, MDM | consumer | the real service's behaviour |
| [Outside consumers](#outside-consumers) | TDS, PIMS | provider | a versioned schema |
| [Messages between our services](#messages-between-our-services) | animals backend → dynamics gateway, ins-backend | provider and consumer | a versioned schema |
| [HTTP calls between our services](#http-calls-between-our-services) | frontends → backends | provider and consumer | the backend's OpenAPI description |

CDP platform services, such as `cdp-uploader`, are out of scope: CDP owns them, and
our stack runs CDP's own image rather than a stub.

## Contract tests by boundary

Status is **In place**, **Partly**, **Planned** (agreed, not built yet) or
**Proposed** (not agreed).

### Outside providers

| Contract test | Repo | What it checks | Status |
|---|---|---|---|
| IDM sign-in | `trade-imports-ins-frontend` | Signing in by direct HTTP requests gives the same answers from the stub and from real IDM in cpdev | In place |
| MDM | `trade-imports-contract-tests` | The MDM stub has the same shape as real MDM, for the calls reference data makes | Planned |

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

MDM has two stubs today, `trade-imports-stub` and reference data's own, and they
disagree on shape. The MDM contract tests use `trade-imports-stub`, and reference
data's own stub goes. GitHub Actions can't reach real MDM, so the scheduled run
against it is on CDP.

### Outside consumers

| Contract test | Provider | Outside consumer | What it checks | Status |
|---|---|---|---|---|
| GBN-AG notification event | `trade-imports-animals-backend` | TDS | Every event version it sends matches its `gbn-ag-event-*-v1` schema | Planned |
| GBN-AG PIMS message | `trade-imports-dynamics-gateway` | PIMS | Every PIMS message version it sends matches its `gbn-ag-pims-v0.x` schema | Planned |

A schema's version is in its file name, such as `gbn-ag-pims-v0.4.0.schema.json`,
and each message links to that file on `main`. Until a schema has consumers in
production, any change can be made to its file. Today, the dynamics gateway sends
each PIMS message version side by side, and PIMS chooses which to take.

Whether TDS and PIMS validate against the schemas is up to them.

### Messages between our services

| Contract test | Repo | What it checks | Status |
|---|---|---|---|
| GBN-AG notification event | `trade-imports-animals-backend` | The events it sends match their schemas. The same test as for TDS above | Planned |
| Gateway consumes schema examples | `trade-imports-dynamics-gateway` | Its tests use the schemas repo's example events, not its own frozen copies | Planned |
| ins-backend consumes schema examples | `trade-imports-ins-backend` | Its tests use the schemas repo's example events, not its own frozen copies | Planned |

The consumers test against frozen copies of events in their own repos today. Those
copies can repeat the provider's mistakes, so both sides agree and are both wrong.
The consumers will test with the schemas repo's example events instead, read from
`main`. The schemas repo checks every example against its schema. Schemas are
versioned as in [Outside consumers](#outside-consumers).

### HTTP calls between our services

> The checks in this section are proposed, not agreed. With one team owning both
> sides and no consumers in production, the backward-compatibility rule below may be
> enough on its own. The [tools](#proposed-tools) are light. The effort is in
> wiring them in: running each backend in CI for Schemathesis, and checking each
> consumer's stubs against its copy of the OpenAPI description.

Each backend marks as required every field it always returns, saves its OpenAPI
description, and checks its real responses against it. Its build fails if the saved
description is out of date, or if a change to it would break a consumer, unless the
pull request accepts that break because no deployed consumer still relies on it.

Each consumer keeps a copy of the OpenAPI description of each backend it calls,
taken at that backend's latest version tag (the version CDP publishes as an image
and deploys to dev). It checks its requests and stubs against the copy. A stub may
leave fields out, but each field it returns must be in the copy, with the right
type. A daily job refreshes the copy and raises a pull request when it changes, so a
backend change reaches the consumer as its own pull request, never as a red build on
an unrelated pull request.

| Provider | Consumers | Provider checks | Consumer checks |
|---|---|---|---|
| `trade-imports-animals-backend` | animals-frontend, ins-administration | Proposed | Proposed |
| `trade-imports-plants-backend` | plants-frontend, ins-administration | Proposed | Proposed |
| `trade-imports-address-book` | animals-frontend, plants-frontend, ins-frontend | Partly | Proposed |
| `trade-imports-reference-data` | animals-frontend, plants-frontend, ins-frontend | Proposed | Proposed |
| `trade-imports-ins-backend` | ins-frontend | Proposed | Proposed |
| `trade-imports-dynamics-gateway` | ins-administration | Proposed | Proposed |

The address book saves its OpenAPI description and checks it's up to date. For
breaking changes it uses a hand-written lock file, edited on every API change,
which oasdiff would replace.

Backend changes stay backward compatible and deploy before the frontends that need
them. To remove or change a field, add the new one first, move the consumers, then
remove the old one.

While these checks aren't in place, the stack's end-to-end tests cover these calls,
because they run both sides together.

## When a contract has consumers in production

Once a contract has consumers in production, a break reaches real users or outside
teams, who can't always change when we do. So we tighten the contract:

- Proposed: every backend has the provider checks from
  [HTTP calls between our services](#http-calls-between-our-services), if it hasn't
  already.
- Proposed: consumers stop refreshing their copy of a backend's OpenAPI description
  daily. Each pins its copy to a version tag and moves to a newer one when it
  chooses. Each backend's breaking-change check then compares the changed
  description with the one at every tag a consumer pins, not only with `main`'s.
- Schema files stop changing freely. Either every change gets a new file, or only a
  breaking change does, enforced by a pull request check in `trade-imports-schemas`.
  If TDS or PIMS need a schema link whose file never changes, messages link to a tag,
  not `main`.

## Proposed tools

Each runs in CI as a command, GitHub Action or library. Checking that a backend's
saved OpenAPI description is up to date needs no tool: it's a plain test.

| Tool | Check | What it does |
|---|---|---|
| [Schemathesis](https://schemathesis.readthedocs.io/) | HTTP provider | Automatically generates property-based tests from a backend's saved OpenAPI description, and runs them against the running backend |
| [oasdiff](https://www.oasdiff.com/) | HTTP provider | Compares the OpenAPI description changed in a pull request with `main`'s, and fails on a break its ignore file doesn't accept |
| [ajv](https://ajv.js.org/) | HTTP consumer | Checks each consumer's request and stub bodies against the schemas in its copy of the backend's OpenAPI description |
| [networknt json-schema-validator](https://github.com/networknt/json-schema-validator) | Message provider | Checks each message a backend sends against its schema |

We don't use Pact. Outside teams won't take part, and for our own services, without
a shared broker (neither Defra nor CDP provides one), it costs more to maintain than
it adds over checks against the provider's own contract.

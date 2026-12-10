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
production, we tighten it.

## The approach

How we test a boundary depends on who controls the other side.

- **Outside providers** are services we call and don't control. We test against a
  stub, and check on a schedule that the stub still behaves like the real service
  (Martin Fowler's [contract test](https://martinfowler.com/bliki/ContractTest.html)).
- **Everywhere else, we are the provider, or we own both sides.** For messages, such
  as notification events and PIMS messages, we use provider-driven contract testing:
  the provider publishes a JSON schema in `trade-imports-schemas`, and tests will
  prove both sides match it.
  [HTTP calls between our services](#http-calls-between-our-services) rely on a
  backward-compatibility rule instead.

We don't use Pact. Outside teams won't take part, and for our own services, without
a shared broker (neither Defra nor CDP provides one), it costs more to maintain than
it adds over checks against the provider's own contract.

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
| A schema we own | in the provider's repo, and in each consumer's repo that checks against it | on every pull request |

When and how each contract test runs will be in `contract-tests-gh-actions.md` and
`contract-tests-cdp.md` (both planned). The GitHub Actions runs that post to Slack
are in [gh-actions-slack.md](gh-actions-slack.md).

## The boundaries

| Boundary | Examples | Our role | The contract |
|---|---|---|---|
| [Outside providers](#outside-providers) | IDM, MDM | consumer | the real service's behaviour |
| [Outside consumers](#outside-consumers) | TDS, PIMS | provider | a versioned schema |
| [Messages between our services](#messages-between-our-services) | animals backend → dynamics gateway, ins-backend | provider and consumer | a versioned schema |
| [HTTP calls between our services](#http-calls-between-our-services) | frontends → backends | provider and consumer | the backward-compatibility rule (OpenAPI contract tests deferred) |

CDP platform services, such as `cdp-uploader`, are out of scope: CDP owns them, and
our stack runs CDP's own image rather than a stub.

## Contract tests by boundary

Status is **In place** or **Planned** (agreed, not built yet).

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
disagree on shape. The MDM contract tests will use `trade-imports-stub`, and
reference data's own stub will go. GitHub Actions can't reach real MDM, so the
scheduled run against it will be on CDP.

### Outside consumers

| Contract test | Provider | Outside consumer | What it checks | Status |
|---|---|---|---|---|
| GBN-AG notification event | `trade-imports-animals-backend` | TDS | Every event version it sends matches its `gbn-ag-event-*-v1` schema | Planned |
| GBN-AG PIMS message | `trade-imports-dynamics-gateway` | PIMS | Every PIMS message version it sends matches its `gbn-ag-pims-v0.x` schema | Planned |

The providers' tests will check each message against its schema with
[networknt json-schema-validator](https://github.com/networknt/json-schema-validator).

A schema's version is in its file name, such as `gbn-ag-pims-v0.4.0.schema.json`,
and each message links to that file on `main`. Until a schema has consumers in
production, any change can be made to its file. Today, the dynamics gateway sends
each PIMS message version side by side, and PIMS chooses which to take.

Once a schema has consumers in production, a break reaches real users or outside
teams, so the file stops changing freely. Either every change gets a new file, or
only a breaking change does, enforced by a pull request check in
`trade-imports-schemas`. If TDS or PIMS need a schema link whose file never changes,
messages link to a tag, not `main`.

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

> "In my experience, contract testing doesn't add a lot of value if your entire
> software system is built within the same team. If component / service
> integration still gives you headaches in this case, you're probably better off
> working closer together as a team rather than relying on contract testing as a
> band-aid."
>
> Bas Dijkstra,
> [Some things to consider when implementing contract testing](https://www.ontestautomation.com/some-things-to-consider-when-implementing-contract-testing/)

One team owns both sides of these calls, so, following this advice, we've deferred
[OpenAPI contract tests](contract-tests-openapi.md) and follow one rule instead:
backend changes stay [backward compatible](https://google.aip.dev/180) and deploy
before the frontends that need them. To change a field, add the new one alongside
it, update the consumers to use it, then remove the old one. To remove a field,
update the consumers to stop using it first. Roll a backend back only to a version
the deployed frontends still work with.

The stack's end-to-end tests cover the calls our journeys make, because they run
both sides together. They don't cover one side being deployed ahead of the other,
which is why the rule matters.
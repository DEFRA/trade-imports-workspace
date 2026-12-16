# Contract tests

**Check that two sides of a boundary still agree, without running both together.**

This page records the contract tests for the Import Notification Service (INS):
the boundaries they cover, how we test each one, and which tests exist. For the
general theory, see [Contract testing](theory/contract-testing.md).

## The approach

How we test a boundary depends on who controls the other side.

| Boundary | Examples | Our role | The contract | We contract test |
|---|---|---|---|---|
| [Outside providers](#outside-providers) | IDM, MDM | consumer | the real services' behaviour | Yes (IDM built, MDM proposed) |
| [Outside consumers](#outside-consumers) | PIMS (animals), TDS (route not decided), IDCOMMS (plants) | provider | versioned schemas | Yes (proposed) |
| [Messages between our services](#messages-between-our-services) | animals-backend → dynamics-gateway, ins-backend | provider and consumer | versioned schemas | No (vetoed) |
| [HTTP calls between our services](#http-calls-between-our-services) | frontends → backends | provider and consumer | the backends' APIs | No (vetoed) |

- **Outside providers** are services we call and don't control. We test against a
  stub, and check on a schedule that the stub still behaves like the real service
  (Martin Fowler's [contract test](https://martinfowler.com/bliki/ContractTest.html)).
- **Outside consumers** are teams we send messages to. We are the provider, so we
  use provider-driven contract testing: we publish a JSON schema in
  `trade-imports-schemas`, and provider checks would prove each message matches it.
- **Between our services**, one team owns both sides, so we don't contract test.
  [Messages](#messages-between-our-services) and
  [HTTP calls](#http-calls-between-our-services) follow a backward-compatibility
  rule instead.

CDP platform services, such as `cdp-uploader`, are out of scope: our stack runs
CDP's own image, not a stub, so the end-to-end tests already call the real service.

We don't use Pact. It needs both sides to take part, and it isn't widely used across
Defra today, so outside teams aren't set up for it. For our own services, without a
shared broker (neither Defra nor CDP provides one), it costs more to maintain than
it adds.

### What a contract test checks

A contract test checks the shape of what passes between two sides, not the data in
it: the fields one side relies on, their types, which are always present, and the
status codes and errors it handles. It doesn't check values, which change over time
for reasons that don't matter to our code. Data a stub holds for our own tests is
test data, not part of the contract.

### Where contract tests live and run

| The contract is | Tests live | They run |
|---|---|---|
| A live outside service that GitHub Actions can reach (it's on the internet) | in the consumer's repo | on pull requests against a stub, and on a schedule against the stub and the real service, in GitHub Actions |
| A live outside service that GitHub Actions can't reach (only from CDP, or locally over Defra's corporate VPN) | in `trade-imports-contract-tests` (proposed) | on pull requests against a stub in GitHub Actions, and on a schedule against the stub in GitHub Actions and against the real service on CDP |
| A schema we own | in the provider's repo | on every pull request |

If a scheduled run fails against the real service but passes against the stub, the
real service, or our access to it, has changed. If it fails against the stub too,
the fault is in our tests or the stub.

A schema we own has no scheduled run: we make every change to both the provider and
the schema, so nothing outside our control can break the contract.

When and how each contract test runs will be in `contract-tests-gh-actions.md` and
`contract-tests-cdp.md` (not written yet). The GitHub Actions runs that post to
Slack are in [gh-actions-slack.md](gh-actions-slack.md).

## Contract tests by boundary

Status is **Expected** (likely to be needed), **Proposed** (under discussion) or
**Built**.

### Outside providers

| Contract | Repo | Our role | What it checks | Status |
|---|---|---|---|---|
| IDM sign-in | `trade-imports-ins-frontend` | consumer | Signing in by direct HTTP requests gives the same responses from the stub and from real IDM in cpdev | Built |
| MDM | `trade-imports-contract-tests` | consumer | `trade-imports-stub` has the same shape as real MDM, for the calls reference data makes | Proposed ([EUDPA-889](https://eaflood.atlassian.net/browse/EUDPA-889)) |

The IDM contract tests (`npm run test:contract`,
[workflow](https://github.com/DEFRA/trade-imports-ins-frontend/blob/main/.github/workflows/idm-contract-tests.yml))
run:

- on pull requests that change the tests or the stub version, against a pinned stub.
  These block the merge.
- daily and on demand, against the stub and real IDM. These don't block. A failure
  against real IDM alone points at IDM or a lapsed test account.

They cover every service that signs in through IDM only while the four copies of
the sign-in code (`trade-imports-ins-frontend`, `trade-imports-animals-frontend`,
`trade-imports-plants-frontend`, `trade-imports-ins-administration`) keep the same
scope and claims as the tests.

MDM has two stubs today, `trade-imports-stub` and reference data's own, and they
disagree on shape. The MDM contract tests would check `trade-imports-stub` against
real MDM. Reference data's own stub would be brought in line once, but they
wouldn't check it. GitHub Actions can't reach real MDM, so the scheduled run
against it would be on CDP. A daily run against the latest `trade-imports-stub`
image in GitHub Actions would catch the tests and the stub falling out of step on
`main`, such as when same-name branches merge in the wrong order.

### Outside consumers

> [!IMPORTANT]
> We propose one GBN-AG schema as the contract for every message we send to
> PIMS and TDS, in place of the PIMS-only `gbn-ag-pims-v0.x` schemas. The dynamics
> gateway would forward messages without changing them, so the provider check
> would move to where the message is built, in `trade-imports-animals-backend`,
> and one check would cover both consumers. We would contract test only the
> schema versions we send: once a version is no longer sent, its check would go.
> The PIMS and TDS rows below are on hold until this is agreed.

| Contract | Repo | Our role | Outside consumer | What it checks | Status |
|---|---|---|---|---|---|
| GBN-AG PIMS message | `trade-imports-dynamics-gateway` | provider | PIMS (animals) | Sends a message for every PIMS version, and each matches its `gbn-ag-pims-v0.x` schema | Proposed, on hold ([EUDPA-893](https://eaflood.atlassian.net/browse/EUDPA-893)) |
| GBN-AG notification event | `trade-imports-animals-backend` | provider | TDS (route not decided) | Every event it sends matches its `gbn-ag-event-*-v1` schema | Proposed, on hold ([EUDPA-897](https://eaflood.atlassian.net/browse/EUDPA-897)) |
| IDCOMMS message | not decided | provider | IDCOMMS (plants) | Each message matches its schema, once the schemas exist | Expected |

Whether PIMS and TDS validate against the schemas is up to them.

The provider checks would validate each message against its schema with
[networknt json-schema-validator](https://github.com/networknt/json-schema-validator).

Today, a schema's version is in its file name, such as
`gbn-ag-pims-v0.4.0.schema.json`, and each message links to GitHub's web page for
that file on `main`, which can still change. `trade-imports-dynamics-gateway` sends
each PIMS message version side by side, and PIMS chooses which to take.

[DR-EUDP-008](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6638011289/DR-EUDP-008+Release+Process+for+trade-imports-schemas)
proposes a release process for the schemas, where each release is a fixed tag. Once
a schema is on it, each message will link to its schema at a release tag, and the
provider checks would use that tag.

### Messages between our services

> "In my experience, contract testing doesn't add a lot of value if your entire
> software system is built within the same team. If component / service
> integration still gives you headaches in this case, you're probably better off
> working closer together as a team rather than relying on contract testing as a
> band-aid."
>
> Bas Dijkstra,
> [Some things to consider when implementing contract testing](https://www.ontestautomation.com/some-things-to-consider-when-implementing-contract-testing/)

One team owns both sides of these messages, so, following this advice, we've vetoed
[message contract tests](not-adopted/contract-tests-messages.md) and follow one rule
instead: changes stay [backward compatible](https://google.aip.dev/180). Then the
provider and its consumers can each deploy or roll back without breaking the other.
Adding a field is safe, as long as consumers ignore fields they don't use. The
provider starts sending a field before a consumer reads it, and a consumer stops
reading a field before the provider stops sending it. So to rename or change a
field, send the new one alongside the old one, move the consumers to it, then stop
sending the old one. Rolling back follows the same rule: roll each side back only to
a version that still works with what the other side has deployed.

Messages also outlast a deploy. Events can wait in the queues or the dead-letter
queue. The outbox keeps every event and can send a notification's events again, in
the shape they were first sent. So a consumer keeps handling an old shape while
events of that shape can still arrive. A release tag doesn't change this: it fixes
the schema, not the events already sent.

The stack's end-to-end tests run both sides together, so they cover today's events,
but not older ones, which is why the rule matters.

Older events are covered only by the consumers' unit and integration tests, which
use frozen copies of events. When an event changes, add a copy of the new shape
alongside the old one, or the tests keep passing against a shape the provider no
longer sends. Keep the old copy for as long as the consumer still handles that
shape.

### HTTP calls between our services

One team owns both sides of these calls too, so we've vetoed
[OpenAPI contract tests](not-adopted/contract-tests-openapi.md) and follow one rule
instead: backend changes stay [backward compatible](https://google.aip.dev/180),
changing and removing fields as for
[messages between our services](#messages-between-our-services). Backends also
deploy before the frontends that need them, and roll back only to a version the
deployed frontends still work with.

The stack's end-to-end tests run both sides together, so they cover the calls our
journeys make. They don't cover one side being deployed ahead of the other,
which is why the rule matters.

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
- **Everywhere else, we are the provider, or we own both sides.** For messages to
  outside consumers, such as PIMS messages, we use provider-driven contract testing:
  the provider publishes a JSON schema in `trade-imports-schemas`, and provider
  checks will prove each message matches it.
  [Messages](#messages-between-our-services) and
  [HTTP calls](#http-calls-between-our-services) between our services rely on a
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
| A schema we own | in the provider's repo | on every pull request |

When and how each contract test runs will be in `contract-tests-gh-actions.md` and
`contract-tests-cdp.md` (both planned). The GitHub Actions runs that post to Slack
are in [gh-actions-slack.md](gh-actions-slack.md).

## The boundaries

| Boundary | Examples | Our role | The contract |
|---|---|---|---|
| [Outside providers](#outside-providers) | IDM, MDM | consumer | the real service's behaviour |
| [Outside consumers](#outside-consumers) | PIMS, TDS (route not decided) | provider | a versioned schema |
| [Messages between our services](#messages-between-our-services) | animals-backend → dynamics-gateway, ins-backend | provider and consumer | the backward-compatibility rule (message contract tests deferred) |
| [HTTP calls between our services](#http-calls-between-our-services) | frontends → backends | provider and consumer | the backward-compatibility rule (OpenAPI contract tests deferred) |

CDP platform services, such as `cdp-uploader`, are out of scope: CDP owns them, and
our stack runs CDP's own image rather than a stub.

## Contract tests by boundary

Status is **In place** or **Planned** (agreed, not built yet).

### Outside providers

| Contract | Repo | Our role | What it checks | Status |
|---|---|---|---|---|
| IDM sign-in | `trade-imports-ins-frontend` | consumer | Signing in by direct HTTP requests gives the same responses from the stub and from real IDM in cpdev | In place |
| MDM | `trade-imports-contract-tests` | consumer | `trade-imports-stub` has the same shape as real MDM, for the calls reference data makes | Planned ([EUDPA-889](https://eaflood.atlassian.net/browse/EUDPA-889)) |

The IDM contract tests (`npm run test:contract`,
[workflow](https://github.com/DEFRA/trade-imports-ins-frontend/blob/main/.github/workflows/idm-contract-tests.yml))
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
disagree on shape. The MDM contract tests will check `trade-imports-stub` against
real MDM. Reference data's own stub will be brought in line once, but they won't
check it. GitHub Actions can't reach real MDM, so the scheduled run against it
will be on CDP.

### Outside consumers

| Contract | Repo | Our role | Outside consumer | What it checks | Status |
|---|---|---|---|---|---|
| GBN-AG PIMS message | `trade-imports-dynamics-gateway` | provider | PIMS | Sends a message for every PIMS version, and each matches its `gbn-ag-pims-v0.x` schema | Planned ([EUDPA-893](https://eaflood.atlassian.net/browse/EUDPA-893)) |

TDS's route isn't decided yet. Once it is, TDS will receive the GBN-AG notification
event, and a separate ticket will add a provider check for it. Whether PIMS and TDS
validate against the schemas is up to them.

The PIMS provider check will validate each message against its schema with
[networknt json-schema-validator](https://github.com/networknt/json-schema-validator).

Today, a schema's version is in its file name, such as
`gbn-ag-pims-v0.4.0.schema.json`, and each message links to GitHub's web page for
that file on `main`, which can still change. `trade-imports-dynamics-gateway` sends
each PIMS message version side by side, and PIMS chooses which to take.

[DR-EUDP-008](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6638011289/DR-EUDP-008+Release+Process+for+trade-imports-schemas)
proposes a release process for the schemas, where each release is a fixed tag. Once
a schema is on it, each message will link to its schema at a release tag, and the
provider check will use that tag.

### Messages between our services

> "In my experience, contract testing doesn't add a lot of value if your entire
> software system is built within the same team. If component / service
> integration still gives you headaches in this case, you're probably better off
> working closer together as a team rather than relying on contract testing as a
> band-aid."
>
> Bas Dijkstra,
> [Some things to consider when implementing contract testing](https://www.ontestautomation.com/some-things-to-consider-when-implementing-contract-testing/)

One team owns both sides of these messages, so, following this advice, we've
deferred [message contract tests](deferred/contract-tests-messages.md) and follow one rule
instead: changes stay [backward compatible](https://google.aip.dev/180). To change
a field, add the new one alongside it, update the consumers to use it, then remove
the old one. To remove a field, update and deploy the consumers to stop using it
first. Consumers ignore fields they don't use, so adding a field never breaks them.
Events sent before a deploy or rollback can still wait in the outbox, the queues or
the dead-letter queue, which can replay them later, so consumers must keep handling
the old shape until those events have been read.

The stack's end-to-end tests run both sides together, so they cover today's events,
but not older events still waiting in the queues, which is why the rule matters.

The consumers' unit and integration tests use frozen copies of events. When an
event changes, add a copy of the new shape alongside the old one, or the tests keep
passing against a shape the provider no longer sends. Delete the old copy once no
events of that shape are left to read. Testing with the schemas repo's example events would
keep them in step for us, but it costs more than it adds while one team owns both
sides.

### HTTP calls between our services

One team owns both sides of these calls too, so we've deferred
[OpenAPI contract tests](deferred/contract-tests-openapi.md) and follow one rule
instead: backend changes stay [backward compatible](https://google.aip.dev/180),
changing and removing fields as for
[messages between our services](#messages-between-our-services). Backends also
deploy before the frontends that need them, and roll back only to a version the
deployed frontends still work with.

The stack's end-to-end tests cover the calls our journeys make, because they run
both sides together. They don't cover one side being deployed ahead of the other,
which is why the rule matters.

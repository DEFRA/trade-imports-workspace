# INS contract testing proposal

> Written before [`contract-tests.md`](../../../docs/testing/contract-tests.md), which
> is the official approach. Kept for reference, and not kept up to date.

## The boundaries

| Boundary | Examples | Our role | Today |
|---|---|---|---|
| Outside providers | IDM, MDM | consumer | IDM in place. MDM not started |
| Outside consumers | PIMS, TDS (route not decided) | provider | No check of what we send against the schema |
| Messages between our services | animals backend → gateway, → ins-backend | provider and consumer | No contract tests. Consumers test against frozen copies |
| HTTP calls between our services | frontends → backends, address book, reference data | provider and consumer | No contract tests. Partly covered by end-to-end tests |

A **frozen copy** is test input kept in the consumer's repo, standing in for what the
provider sends. Nothing ties it to the provider or to the schema when the tests run,
so it drifts without anyone noticing.

Only the IDM contract tests exist today. The sections below describe the approach we
follow for IDM, and the approach we should follow for the other boundaries.

## Outside providers: IDM and MDM

Outside providers are services we call and don't control. Here we use Martin Fowler's
[contract test](https://martinfowler.com/bliki/ContractTest.html) pattern: we test
against a stub, and check regularly that the stub still behaves like the real service.

**IDM.** The IDM contract tests in `trade-imports-ins-frontend` sign in to IDM by
making the HTTP requests directly, without a browser, and check what comes back. They
run:

- **on pull requests that change the tests or the stub,** against the workspace
  stack's IDM stub, the `trade-imports-idm-stub` image at its tag for the branch,
  else `latest`. ins-frontend's pull requests run them when they change the tests,
  the stub repo's when they change the stub, and the workspace's when they change
  how the stack runs the stub or how tim starts it. These block the merge, so a failure points at our change.
- **daily and on demand,** against the stub and real IDM in its test environment
  (cpdev). These don't block, so a failure points at IDM or a lapsed test account.

Passing against both shows IDM behaves as the tests expect, and the stub matches it,
for the users cpdev has.

The IDM contract tests in `trade-imports-ins-frontend` can cover every service that
signs in through IDM, as long as they share one sign-in integration. Today that means
the four copies of the sign-in code (`trade-imports-ins-frontend`,
`trade-imports-animals-frontend`, `trade-imports-plants-frontend`,
`trade-imports-ins-administration`) and the IDM contract tests must keep the same
scope and claims. Moving sign-in into one place would remove that condition.

**MDM should follow the same approach.** `trade-imports-stub` replays saved MDM
answers that nothing checks against real MDM, and MDM already has a breaking change
proposed.

## Outside consumers: PIMS and TDS

Outside consumers are teams we send data to. We control the data, but not how their
teams work.

We are the provider, so we should use <ins>provider-driven contract testing</ins>,
with a schema as the contract: we publish the contract, and our own tests prove that
what we send matches it.

| Message (contract) | Provider | Outside consumer |
|---|---|---|
| GBN-AG PIMS message (`gbn-ag-pims-v0.x`) | dynamics gateway | PIMS |

TDS's route isn't decided yet. Once it is, TDS will receive the GBN-AG notification
event (`gbn-ag-event-*-v1`), and the animals backend should prove each event matches
its schema.

What we should do:

1. **Pin the contract.** Each message's schema should be a fixed, versioned release in
   `trade-imports-schemas`. Messages and tests should point at that release, never at
   `main`, and a release never changes. This comes first: the other steps need a
   release to pin to.
2. **The provider proves it.** The provider's tests should check each message version
   it sends against that version's schema in the pinned release. This is the contract
   test.
3. **Outside consumers get the release.** Whether TDS and PIMS validate against it is
   up to them.

The event and PIMS schemas should list as required every field the provider always
sends, so a consumer can rely on those fields. Message bodies should stay open to new
fields, so adding one doesn't break a consumer that validates against the schema. The
envelope is strict, so a new envelope field is a breaking change. Our provider tests
should start against these schemas as published, and the strict envelope would already
catch a wrong field name such as `schemaUrl`. Later, they should also fail on any
field a body schema doesn't declare. That would catch a renamed optional field before
a consumer does.

A schema proves shape, not meaning. The animals PIMS end-to-end test, which reads a
submitted notification back from PIMS Dynamics, checks that PIMS stores it correctly,
for the fields PIMS fills in today. Plants will send IDCOMMS messages, not PIMS ones,
on its own schemas.

## Messages between our services

The animals backend sends notification events to the dynamics gateway and ins-backend.

**Messages between our services should follow the outside consumers approach,
<ins>provider-driven contract testing</ins>, plus one step.** The gateway and
ins-backend test against frozen copies today, which can be wrong. The schemas repo
already holds an example event for each schema, checked against it. Because we own the
gateway and ins-backend, they should test with those examples instead. Then both sides
would be checked against the same contract: the backend's events, and the examples its
consumers test with.

Testing against the schema catches mistakes both sides share. When one side is built
to match the other, not the schema, the two can agree and both be wrong. For example,
the backend sends a field named `schemaUrl` where the schema requires `schemaUri`, and
the gateway's frozen copy repeats the mistake. A schema check would catch it on the
first run.

## HTTP calls between our services

Our frontends call our backends over HTTP, and we write both sides.

The frontends' own tests run against stubs of the backends, and nothing checks those
stubs against the real backends. animals-frontend's `mapper-a-contract` tests pin the
data it sends to save a notification, but only on its own side. The stack's end-to-end
tests cover these calls today, because they run both sides together. They don't cover
the gap between deploys, when one side is newer than the other, or responses the
journeys never reach. To cover the gap between deploys, backend changes should stay
backward compatible and deploy before the frontends that need them.

We should use <ins>provider-driven contract testing</ins> here, with each backend's
OpenAPI description (often called its OpenAPI spec) as the contract. Every backend
already generates one. Next, each backend should mark as required every field it
always returns, save the description, fail its build on a breaking change, and check
its real responses against it in its own tests. Its frontends should check their
requests and stubs against the saved file in the backend's repo.

## How we should test each boundary

| Boundary | The contract | What our tests should check |
|---|---|---|
| Outside providers | the real service's behaviour | our stub and the real service give the same answers |
| Outside consumers | a schema in a pinned release | each message our code builds matches its schema |
| Messages between our services | a schema in a pinned release | the backend's events match the schema, and the consumers test with the schemas repo's example events |
| HTTP calls between our services | the backend's saved OpenAPI description | the backend's responses match the description, the build fails on a breaking change, and the frontends' requests and stubs match it |

## Why we don't use Pact

Pact is a tool for <ins>consumer-driven contract testing</ins>. Both sides take part:
the consumer writes a Pact file from its own tests, and the provider runs it against
its code. A broker usually shares the Pact files between repos and runs a deploy
check, which stops a version that would break the other side from being deployed.

**Where it stands in Defra.** Defra's tech radar lists Pact as Adopt for testing
between services within the organisation
([TR-135](https://eaflood.atlassian.net/browse/TR-135)), though the entry is old.
Neither Defra nor CDP provides a shared broker. CDP can't run the deploy check or tell
a broker what it deployed, so the check could only compare against the other side's
`main`, which the provider's own tests would already cover. A few teams use a broker
on Defra's older FCP Platform, which is winding down, and contract testing has seen
little use across Defra. A broker would cost us either way: the free open-source one
would be ours to host and support, and PactFlow is paid. Without the deploy check, it
wouldn't be worth that, so we shouldn't run one. Pact can work without a broker, by
passing Pact files between repos, but that brings its own coordination across repos
(see below).

**How it fits our boundaries.** Pact fits only one of our boundaries, HTTP calls
between our services:

- **Outside providers (IDM, MDM):** we could write the Pact files, but their teams
  would have to run them.
- **Outside consumers (PIMS, TDS):** they would have to write the Pact files, and we
  can't require them to.
- **Messages between our services:** the schema release gives both sides one contract,
  so Pact would add a second, which isn't worth it for two consumers of our own (the
  gateway and ins-backend).
- **HTTP calls between our services:** Pact fits here. Without a broker, though, each
  backend would have to fetch and check the Pact file of every frontend that calls it.

For HTTP calls between our services, Pact would add little on top of the OpenAPI step:
it would show which fields each frontend uses, catch a frontend relying on an optional
field, and check a backend's response in a given state, such as a 404. But every
frontend and backend pair would need its own Pact file, kept up to date and checked by
the backend, and a backend would protect only the frontends whose Pact files it
checks. With OpenAPI, a backend's build would fail on any breaking change, whichever
frontend calls it. Pact's gains are small while we write both sides, and its upkeep is
large without a shared broker, so we'll use OpenAPI.

We'd revisit Pact for HTTP calls between our services if a break gets past our other
checks, another team that calls our backends wants to write Pact files, or Defra or
CDP provides a shared broker.

# INS contract testing approach

## The boundaries

| Boundary | Examples | Our role | Today |
|---|---|---|---|
| Outside providers | IDM, MDM | consumer | IDM in place. MDM not started |
| Outside consumers | PIMS, TDS | provider | No check of what we send against the schema |
| Messages between our services | animals backend → gateway, → ins-backend | provider and consumer | No contract tests. Consumers test against frozen copies |
| HTTP calls between our services | frontends → backends, address book, reference data | provider and consumer | No contract tests. Partly covered by end-to-end tests |

A **frozen copy** is test input kept in the consumer's repo, standing in for what the
provider sends. Nothing ties it to the provider or to the schema when the tests run,
so it drifts without anyone noticing.

Only the IDM contract tests exist today. The sections below describe the approach we
follow for IDM, and the approach we should follow for the other boundaries.

## Outside providers: IDM and MDM

Outside providers are services we call and don't control.

**IDM.** Our approach follows an established pattern: Martin Fowler's
[contract test](https://martinfowler.com/bliki/ContractTest.html). We test against a
stub, and check regularly that the stub still behaves like the real service. The IDM
contract tests in `trade-imports-ins-frontend` sign in to IDM by making the HTTP
requests directly, without a browser, and check what comes back. They run:

- **on pull requests that change the tests or the stub version,** against a pinned
  stub. These block the merge, so a failure points at our change.
- **daily and on demand,** against the stub and real IDM in its test environment
  (cpdev). These don't block, so a failure points at IDM or a lapsed test account.

Passing against both shows IDM behaves as the tests expect, and the stub matches it,
for the users cpdev has.

The IDM contract tests in `trade-imports-ins-frontend` can cover every service that
signs in through IDM, as long as they share one sign-in integration. Today that means
the four copies of the sign-in code (`trade-imports-ins-frontend`,
`trade-imports-animals-frontend`, `trade-imports-plants-frontend`,
`trade-imports-ins-administration`) and the IDM contract tests must keep the same
scope and claims. Moving sign-in into one place removes that condition.

**MDM should follow the same approach.** `trade-imports-stub` replays saved MDM
answers that nothing checks against real MDM, and MDM already has a breaking change
proposed.

## Outside consumers: PIMS and TDS

Outside consumers are teams we send data to. We control the data, but not how their
teams work.

We are the provider, so we should prove that what we send matches the contract.

We send two messages, each with its own contract:

| Message (contract) | Provider | Outside consumer |
|---|---|---|
| GBN-AG notification event (`gbn-ag-event-*-v1`) | animals backend | TDS |
| GBN-AG PIMS message (`gbn-ag-pims-v0.x`) | dynamics gateway | PIMS |

What we should do:

1. **Pin the contract.** Each message's schema is a fixed, versioned release in
   `trade-imports-schemas`. Messages and tests point at that release, never at
   `main`, and a release never changes. This comes first: the other steps need a
   release to pin to.
2. **The provider proves it.** The provider's tests check each message version it
   sends against that version's schema in the pinned release. This is the contract
   test.
3. **Outside consumers get the release.** Whether TDS and PIMS validate against it is
   up to them.

The event and PIMS schemas should list as required every field the provider always
sends, so a consumer can rely on those fields. The schemas stay open to new fields
(the envelope is strict), so adding a field doesn't break a consumer that validates
against the schema. Our provider tests start against the open schema. Later, they
should also fail on any field the schema doesn't declare. That catches a renamed
optional field before a consumer does.

A schema proves shape, not meaning. The animals PIMS end-to-end test, which reads a
submitted notification back from PIMS Dynamics, checks that PIMS stores it correctly,
for the fields PIMS fills in today. Plants is still to come.

## Messages between our services

The animals backend sends notification events to the dynamics gateway and
ins-backend. The gateway is on both sides: it consumes those events, and provides
PIMS messages to PIMS.

**Messages between our services should follow the outside consumers approach, plus
one step.** The gateway and ins-backend test against frozen copies today. Because we
own them too, they should test with the sample messages published in the release
instead. The samples and the backend's messages are both checked against the same
schema.

Testing against the schema catches mistakes both sides share. When one side is built
to match the other, not the schema, the two can agree and both be wrong. For example,
the backend sends a field named `schemaUrl` where the schema requires `schemaUri`, and
the gateway's frozen copy repeats the mistake. A schema check would catch it on the
first run.

## HTTP calls between our services

Our frontends call our backends over HTTP, and we write both sides.

The frontends' own tests run against stubs of the backends, and nothing checks those
stubs against the real backends. animals-frontend's `mapper-a-contract` tests pin the
data it sends to save a notification, but only on its own side. The stack's
end-to-end tests cover these calls today, because they run both sides together. They
don't cover the gap between deploys, when one side is newer than the other, or
responses the journeys never reach. To cover the gap between deploys, backend changes
should stay backward compatible and deploy before the frontends that need them.

Every backend already generates an OpenAPI description. Next, each backend should mark
as required every field it always returns, save the description, fail its build on a
breaking change, and check its real responses against it in its own tests. Its
frontends should check their requests and stubs against the saved file in the
backend's repo.

## Why we don't use Pact

Pact is a tool for consumer-driven contract testing. Both sides take part: the
consumer writes a Pact file from its own tests, and the provider runs it against its
code. A broker usually shares the Pact files between repos and runs a deploy check,
which stops a version that would break the other side from being deployed.

**Where it stands in DEFRA.** DEFRA's tech radar lists Pact as Adopt for testing
between services within the organisation
([TR-135](https://eaflood.atlassian.net/browse/TR-135)), though the entry is old.
Neither DEFRA nor CDP provides a shared broker. CDP can't run the deploy check or tell
a broker what it deployed, so the check could only compare against the other side's
`main`, which the provider's own tests already cover. A few teams use a broker on
DEFRA's older FCP Platform, which is winding down, and contract testing has seen
little use across DEFRA. A broker would be ours to host and support, either the free
open-source one or the paid PactFlow service, so we shouldn't run one. Pact can work
without a broker, by passing Pact files between repos, but that brings its own
coordination across repos (see below).

**How it fits our boundaries.** Pact fits only one of our boundaries, HTTP calls
between our services:

- **Outside providers (IDM, MDM):** we could write the Pact files, but their teams
  would have to run them.
- **Outside consumers (PIMS, TDS):** they would have to write the Pact files, and we
  can't require them to.
- **Messages between our services:** the schema release already gives both sides one
  contract, so Pact would add a second, which isn't worth it for two consumers of our
  own (the gateway and ins-backend).
- **HTTP calls between our services:** Pact fits here, but without a broker it means
  a Pact file committed in each frontend's repo, a daily check in the backend and a
  rule on which side merges first.

For HTTP calls between our services, Pact would add three things on top of the
OpenAPI step. It would show which fields each frontend uses, so a backend could
remove one no frontend reads. It would catch a frontend relying on a field the
description marks optional. And it would check the response a backend gives in a
given state, such as a 404 for a missing notification. While one team owns both
sides, these gains aren't worth the coordination across repos that Pact needs.

We'd revisit Pact for HTTP calls between our services if a break gets past our other
checks, another team starts calling our backends, or DEFRA provides a broker.

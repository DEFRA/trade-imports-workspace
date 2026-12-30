# OpenAPI contract tests (vetoed)

> **Vetoed.** We've decided not to use these contract tests for now, because one
> team owns both sides of these calls.
> [HTTP calls between our services](../contract-tests.md#http-calls-between-our-services)
> sets out the approach we use instead, building on
> [Messages between our services](../contract-tests.md#messages-between-our-services),
> which explains why. Revisit this if the frontends and backends come to be owned by
> different teams, or if a backend change breaks a frontend despite the rule.

This page records what the checks would be as of December 2026, so they're ready if
we revisit. We don't keep it up to date, so check it against the code before using
it.

## The checks

Each provider (backend) marks as required every field it always returns, saves its
OpenAPI description, and checks its real responses against it. Its build fails if
the saved description is out of date, or if a change to it would break a consumer,
unless the pull request accepts that break because no deployed consumer still relies
on it.

Each consumer (frontend) keeps a copy of the OpenAPI description of each backend it
calls, taken at that backend's latest version tag (the version CDP publishes as an
image and deploys to dev). It checks its requests and stubs against the copy. A stub
may leave fields out, but each field it returns must be in the copy, with the right
type. A daily job refreshes the copy and raises a pull request when it changes, so a
backend change reaches the consumer as its own pull request, never as a red build on
an unrelated pull request.

Once a contract has consumers in production, every backend has the provider checks,
and consumers pin their copy to a version tag instead of refreshing it daily, moving
to a newer one when they choose. Each backend's breaking-change check then compares
the changed description with the one at every tag a consumer pins, not only with
`main`'s.

The [tools](#tools) are light. The effort is in wiring them in: running each backend
in CI for Schemathesis, and checking each consumer's stubs against its copy of the
OpenAPI description.

## Providers and consumers

Status is **Vetoed**.

| Provider | Consumers | Provider checks | Consumer checks |
|---|---|---|---|
| `trade-imports-animals-backend` | animals-frontend, ins-administration | Vetoed | Vetoed |
| `trade-imports-plants-backend` | plants-frontend, ins-administration | Vetoed | Vetoed |
| `trade-imports-address-book` | animals-frontend, plants-frontend, ins-frontend | Vetoed | Vetoed |
| `trade-imports-reference-data` | animals-frontend, plants-frontend, ins-frontend | Vetoed | Vetoed |
| `trade-imports-ins-backend` | ins-frontend | Vetoed | Vetoed |
| `trade-imports-dynamics-gateway` | ins-administration | Vetoed | Vetoed |

## Tools

Each runs in CI as a command, GitHub Action or library. Checking that a backend's
saved OpenAPI description is up to date needs no tool: it's a plain test.

| Tool | Check | What it does |
|---|---|---|
| [Schemathesis](https://schemathesis.readthedocs.io/) | HTTP provider | Automatically generates property-based tests from a backend's saved OpenAPI description, and runs them against the running backend |
| [oasdiff](https://www.oasdiff.com/) | HTTP provider | Compares the OpenAPI description changed in a pull request with `main`'s, and fails on a break its ignore file doesn't accept |
| [ajv](https://ajv.js.org/) | HTTP consumer | Checks each consumer's request and stub bodies against the schemas in its copy of the backend's OpenAPI description |

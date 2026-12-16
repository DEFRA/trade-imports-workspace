# Message contract tests (vetoed)

> **Vetoed.** We've decided not to use these contract tests for now, because one
> team owns both sides of these messages.
> [Messages between our services](../contract-tests.md#messages-between-our-services)
> sets out the approach we use instead, and why. Revisit this if a consumer comes to
> be owned by another team, or if an event change breaks a consumer despite the
> rule.

This page records what the checks would be as of December 2026, so they're ready if
we revisit. We don't keep it up to date, so check it against the code before using
it.

## The checks

The flow shows where checks 1 to 4 sit. Check 4, the GBN-AG PIMS message, is in
[Outside consumers](../contract-tests.md#outside-consumers). Checks 1 to 3 are
vetoed.

```mermaid
flowchart LR
  AB[animals-backend] -->|"outbox, 1: provider check"| SNS{{SNS FIFO topic}}
  SNS --> SQS1{{SQS: gateway queue}}
  SNS --> SQS2{{SQS: ins-backend queue}}
  SQS1 -->|"2: consumer check"| GW[dynamics-gateway]
  SQS2 -->|"3: consumer check"| IB[ins-backend]
  GW -->|"4: provider check"| ASB{{Azure Service Bus}}
  ASB --> PIMS[PIMS]
  IB -->|HTTP| INSFE[ins-frontend]
```

- **Check 1, provider:** `trade-imports-animals-backend` checks every event it sends
  against its schema.
- **Check 2, consumer:** `trade-imports-dynamics-gateway` gets one contract test,
  fed every example event from `trade-imports-schemas`, including a new minimal one
  with only the required fields. It checks the gateway accepts each event and sends
  every PIMS message version for each submitted or amended notification.
- **Check 3, consumer:** `trade-imports-ins-backend` gets the same, and checks it
  accepts every example event.

The consumers test against frozen copies of events in their own repos today. Those
copies can repeat the provider's mistakes, so both sides agree and are both wrong.
Checks 2 and 3 would use the examples in the schemas repo instead, which checks
every example against its schema.

## Contracts

Status is **Vetoed**.

| Contract | Repo | Our role | What it checks | Why vetoed | Status |
|---|---|---|---|---|---|
| GBN-AG notification event (check 1) | `trade-imports-animals-backend` | provider | Every event it sends matches its `gbn-ag-event-*-v1` schema | One team owns both sides. The TDS provider check, once TDS's route is decided, is planned under [Outside consumers](../contract-tests.md#outside-consumers) instead | Vetoed |
| GBN-AG notification event (check 2) | `trade-imports-dynamics-gateway` | consumer | It accepts every example event and sends every PIMS message version | Check 4 will send an event through `trade-imports-dynamics-gateway`'s real mapping | Vetoed |
| GBN-AG notification event (check 3) | `trade-imports-ins-backend` | consumer | It accepts every example event | The end-to-end tests already cover animals-backend to ins-backend on both repos' pull requests | Vetoed |

## Tools

| Tool | Check | What it does |
|---|---|---|
| [networknt json-schema-validator](https://github.com/networknt/json-schema-validator) | Message provider (check 1) | Checks each event the provider sends against its schema |
| `trade-imports-schemas`' own example validation | Message consumer (checks 2 and 3) | Checks every example event against its schema, so the consumers' inputs are valid |

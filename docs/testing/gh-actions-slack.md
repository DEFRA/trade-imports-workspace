# GitHub Actions Slack notifications

**Posted to `#trade-eudp-ins-cdp-notifications` by the GitHub Slack app. Configured in Slack with `/github subscribe`, not in any repo.**

This page records the GitHub Actions workflows the channel is subscribed to. For the e2e runs on pull requests, see [E2E tests: GitHub Actions](e2e-tests-gh-actions.md). For the runs the CDP Portal triggers, see [E2E tests: CDP](e2e-tests-cdp.md).

## Subscriptions

| Repo | Workflow | Filter |
|---|---|---|
| `DEFRA/trade-imports-ins-frontend` | [IDM Contract Tests](../../repos/trade-imports-ins-frontend/.github/workflows/idm-contract-tests.yml) | `workflows:{name:"IDM Contract Tests" event:"workflow_dispatch","schedule"}` |

The subscription filters by event too, so the app posts only the daily run and runs started by hand.

## Changing a subscription

Run these in the channel. Unsubscribe from the whole repo first, because `/github unsubscribe` takes only the repo:

```text
/github unsubscribe <owner>/<repo>
/github subscribe <owner>/<repo> workflows:{name:"<workflow name>" event:"<event>"}
/github subscribe list features
```

When you change a subscription, update the table above.

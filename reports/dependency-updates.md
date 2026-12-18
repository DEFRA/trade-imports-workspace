# Nightly digest, 18 December 2026

Window: Thursday 21:00 to Friday 07:00. Digest written at 07:43.

## Needs you (5)

- **workspace main**: tim CI red after the Playwright 1.66.0 merge (#464), job `build`. Two `tim docker domain list` tests in `src/commands/docker/domain.test.js` timed out at 30 seconds; the same commit was green on its pull request. [Run 50171003733](https://github.com/DEFRA/trade-imports-workspace/actions/runs/50171003733)
  **Decide:** rerun it, or look at why those tests can take 30 seconds.
- **ins-tests main**: Scheduled Security Scan red again, job `security-scan / scan-and-publish`. [Run 50198628216](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/50198628216)
  **Decide:** triage the scan's alerts as real or false positives.
- **ins-backend #51**: Maven group of 3 (awssdk 2.60.4, springdoc 2.10.2, testcontainers-floci-aws 2.18.0), parked. SonarCloud Scan is red on a flaky integration test the bump did not cause: `NoWebSecurityIT` leaves a second Spring context whose SQS listener takes `NotificationSqsListenerIT`'s messages. A set-up fix (`@DirtiesContext`, no assertion change) is ready, but Docker is not running on the always-on Mac, so the Java pre-push gate cannot pass and nothing was pushed. [PR](https://github.com/DEFRA/trade-imports-ins-backend/pull/51)
  **Decide:** start Docker so the next run can push the fix, or apply it by hand. The fix belongs on main too: the flake hits every branch.
- **@playwright/cli 0.1.26** in ins-tests: parked, no pull request. It depends on a Playwright 1.66.0 alpha that clashes with `@playwright/test` 1.66.0, so lint fails; only an npm override would fix it.
  **Decide:** approve an override in `approvedChanges`, or wait for 0.1.27 to clear the cooldown.
- **@lhci/cli 0.17.0 groups**: animals-frontend [#567](https://github.com/DEFRA/trade-imports-animals-frontend/pull/567), ins-frontend [#155](https://github.com/DEFRA/trade-imports-ins-frontend/pull/155) and plants-frontend [#212](https://github.com/DEFRA/trade-imports-plants-frontend/pull/212) wait on the person's lhci pull requests ([#563](https://github.com/DEFRA/trade-imports-animals-frontend/pull/563), [#154](https://github.com/DEFRA/trade-imports-ins-frontend/pull/154), [#208](https://github.com/DEFRA/trade-imports-plants-frontend/pull/208)), which are green.
  **Decide:** merge or close the lhci pull requests.

## Merged (13)

| Pull request | What | Policy | Merged | Dev |
|---|---|---|---|---|
| [ins-tests #209](https://github.com/DEFRA/trade-imports-ins-tests/pull/209) | @aws-sdk/client-sqs 3.1188.0, browserstack-node-sdk 1.81.6 | ci-is-enough | 21:28 run | does not deploy |
| [workspace #462](https://github.com/DEFRA/trade-imports-workspace/pull/462) | js-yaml 5.6.0 (tim) | ci-is-enough | 21:28 run | does not deploy |
| [routing-proxy #31](https://github.com/DEFRA/trade-imports-routing-proxy/pull/31) | cssnano 10.1.1 | ci-is-enough | 21:28 run | deployed 21:36 |
| [workspace #464](https://github.com/DEFRA/trade-imports-workspace/pull/464) | playwright 1.66.0 | cross-repo set | 22:16 | does not deploy |
| [ins-tests #211](https://github.com/DEFRA/trade-imports-ins-tests/pull/211) | playwright 1.66.0, image pins | cross-repo set | 22:17 | does not deploy |
| [animals-frontend #566](https://github.com/DEFRA/trade-imports-animals-frontend/pull/566) | playwright 1.66.0 | cross-repo set | 22:17 | deployed 22:23 |
| [ins-frontend #156](https://github.com/DEFRA/trade-imports-ins-frontend/pull/156) | playwright 1.66.0 | cross-repo set | 22:48 | deployed 22:50 |
| [plants-frontend #211](https://github.com/DEFRA/trade-imports-plants-frontend/pull/211) | playwright 1.66.0 | cross-repo set | 23:15 | deployed 23:19 |
| [address-book #45](https://github.com/DEFRA/trade-imports-address-book/pull/45) | springdoc 2.10.2, awssdk 2.60.4 | ci-is-enough | 23:45 | deployed 23:47 |
| [stub #52](https://github.com/DEFRA/trade-imports-stub/pull/52) | Maven group of 6 | ci-is-enough | 00:30 | deployed 00:31 |
| [defra-id-stub #44](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/44) | @aws-sdk/client-s3 3.1188.0, cssnano 10.1.1 | ci-is-enough | 01:29 | deployed 01:31 |
| [reference-data #59](https://github.com/DEFRA/trade-imports-reference-data/pull/59) | Maven group of 6 | ci-is-enough | 02:29 | deployed 02:34 |
| [ins-administration #24](https://github.com/DEFRA/trade-imports-ins-administration/pull/24) | cssnano 10.1.1 | ci-is-enough | 03:33 | deployed 03:34 |

## Waiting

- Open Dependabot pull requests: only the four above (ins-backend #51 and the three @lhci/cli groups). No open nightly pull requests.
- Playwright 1.66.1 (and @playwright/cli 0.1.27) in the cooldown until 24 December, then the cross-repo-sets job moves every repo.
- Holds:
  - stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy: clashes with stylelint-config-gds.
  - typescript 7.x in ins-tests: clashes with typescript-eslint.
  - spring-boot-starter-parent 4.x in the 7 Java services: waits on EUDPA-852.
  - springdoc-openapi-starter-webmvc-ui 3.x, spring-cloud-starter-openfeign 5.x, spring-cloud-dependencies 2025.1 to 2026.x, spring-cloud-aws-dependencies 4.x and spring-cloud-aws-starter-sqs 4.x: clash with Spring Boot 3.5.
- Allowlist: routing-proxy GHSA-4528-x5fx-h6hg, expires 2027-01-25, owner Sam Farrington. hapi-pulse 4.0.0 and blankie 5.0.0 pin the vulnerable joi range.
- No open security alerts on a cross-repo set member or a held package. No other red main builds.

## Drift

### Available, not taken yet (31)

| Package | Version | Repos | Why it waits |
|---|---|---|---|
| @playwright/test, playwright, @playwright/cli | 1.66.1, 0.1.27 | 5 | In the cooldown until 24 December, then the cross-repo-sets job; cli 0.1.26 parked (above) |
| @lhci/cli | 0.17.0 | 3 | Parked; the person's lhci pull requests take it (above) |
| cssnano, puppeteer | | 3 | In the @lhci/cli groups (above) |
| @aws-sdk/client-s3, @aws-sdk/client-sqs, @types/node, jsdom, acorn | | 1 to 2 | Installable; deps-fix, from Dependabot's pull requests, has until 20 to 21 December |
| @ministryofjustice/frontend, browserstack-node-sdk, eslint | | 1 to 9 | Installable from 18 December, then deps-fix |
| global-agent, tsx | | 1 to 4 | In the cooldown until 19 December, then deps-fix |
| ioredis, prettier, testcontainers, typescript-eslint, vite | | 1 to 8 | In the cooldown until 21 December, then deps-fix |
| audit-ci, sass, sass-embedded | 8.0.0, 2.0.0 | 4 to 9 | In the cooldown until 23 December, then the changelog-driven job |
| mongodb, webpack-assets-manifest | | 2 to 4 | In the cooldown until 23 December, then deps-fix |
| jscpd, webpack | | 1 to 4 | In the cooldown until 24 and 25 December, then deps-fix |
| stylelint, typescript | 18.x, 7.x | 5, 1 | Held (above) |
| npm | | 4 | Moves with Node: a person moves it |

### Worth flagging

Nothing.

Totals across 10 repos: 28 major, 35 minor, 36 patch moves, every one waiting for a reason above. idm-stub had nothing to read (not cloned).

## Job runs (15)

<details>
<summary>deps-fix, Thu 21:28</summary>

- Merged ins-tests #209 and workspace #462 (neither deploys) and routing-proxy #31 (deployed 21:36; no settle for routing-proxy).
- ins-backend #51 parked: SonarCloud Scan red on a flaky integration test; the set-up fix could not be pushed because Docker is not running, so the Java pre-push gate fails.
- The @lhci/cli groups in the three frontends left for the person's lhci pull requests, not held back.
- stub #52, reference-data #59, address-book #45, ins-administration #24 and defra-id-stub #44 green, waiting.
- Allowlist: routing-proxy entry unchanged. Hold re-checks: nothing to try; typescript 7.1.2, Spring Boot 4.2.1, openfeign 5.1.1 and spring-cloud-dependencies 2026.0.1 can be tried from 24 December, springdoc 3.3.0 from 19 December.

</details>

<details>
<summary>changelog-driven, Thu 21:44</summary>

- Nothing to do: govuk-frontend current; audit-ci 8.x and sass 2.x in the cooldown; Maven majors held. @lhci/cli 0.17.0 stays parked: the person is taking it.

</details>

<details>
<summary>cross-repo-sets, Thu 21:44</summary>

- Moved Playwright 1.65.2 to 1.66.0 in all five repos together on chore/EUDPA-802-playwright-1.66.0, with ins-tests' image pins in `Dockerfile` and `bin/update-visual-baselines-linux.sh`. Every pull request merged (above), each deploy settled before the next.
- Parked @playwright/cli 0.1.26 in ins-tests: its alpha Playwright clashes with `@playwright/test` 1.66.0 and lint fails. No pull request.

</details>

<details>
<summary>deps-fix, Thu 23:44</summary>

- Merged address-book #45 (deployed 23:47, settle ended 00:11).
- Dependabot replaced animals-frontend #564 with #567 and plants-frontend #209 with #212 (now also carrying jsdom 31.1.0). ins-backend #51 still parked.

</details>

<details>
<summary>deps-fix, Fri 00:28</summary>

- Merged stub #52 (deployed 00:31, settle ended 00:54). Updated defra-id-stub #44 from main; all checks green.

</details>

<details>
<summary>changelog-driven, Fri 00:55</summary>

- Nothing to do. @lhci/cli 0.18.0 is out but in the cooldown.

</details>

<details>
<summary>cross-repo-sets, Fri 00:55</summary>

- Nothing to move: every repo on Playwright 1.66.0; 1.66.1 and @playwright/cli 0.1.27 in the cooldown.

</details>

<details>
<summary>deps-fix, Fri 01:28</summary>

- Merged defra-id-stub #44 (deployed 01:31, settle ended 01:58).

</details>

<details>
<summary>deps-fix, Fri 02:28</summary>

- Merged reference-data #59 (deployed 02:34, settle ended 02:57).

</details>

<details>
<summary>deps-fix, Fri 03:28</summary>

- Merged ins-administration #24 (deployed 03:34, settle ended 03:55). The green queue is empty. No open pull request adds an audit-ci.jsonc entry.

</details>

<details>
<summary>deps-fix, Fri 04:28</summary>

- Nothing to do.

</details>

<details>
<summary>changelog-driven, Fri 04:35</summary>

- Nothing to do: nothing new installable since 00:55.

</details>

<details>
<summary>cross-repo-sets, Fri 04:35</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Fri 05:28</summary>

- Nothing to do.

</details>

<details>
<summary>deps-fix, Fri 06:28</summary>

- 31 minutes left, too few for a merge in a repo that deploys; no Dependabot pull requests in the repos that do not deploy. Nothing to do.

</details>

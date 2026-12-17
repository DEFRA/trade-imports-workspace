# Nightly digest, 17 December 2026

Window: Wednesday 21:00 to Thursday 07:00. Digest written at 07:43.

## Needs you (4)

- **@lhci/cli 0.17.0** in animals-frontend, ins-frontend and plants-frontend: parked, no pull request. 0.17.0 moves to lighthouse 13.8.0, but each frontend overrides lighthouse to 13.4.1 (added to get clear of an advisory in extract-zip). [Release notes](https://github.com/GoogleChrome/lighthouse-ci/releases/tag/v0.17.0)
  **Decide:** drop the `overrides.lighthouse` pin, after checking the scores still meet `lighthouserc.cjs` and that 13.8.0 is clear of the advisory, or approve it as an `approvedChanges` entry so the nightly job can do it.
- **ins-tests main**: Publish red for #207, job `Build, version and publish`. `apt-get update` failed on an Ubuntu mirror mid-sync, not the code. Main's head has no image of its own. [Run 49909556137](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/49909556137)
  **Decide:** rerun it.
- **ins-tests main**: Scheduled Security Scan red again, job `security-scan / scan-and-publish`: the ZAP gate found 3 high-risk, low-confidence alerts. [Run 49947921171](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/49947921171)
  **Decide:** triage the alerts as real or false positives.
- **tim**: printed "Could not update the workspace: fatal: Cannot fast-forward to multiple branches" twice during `tim npm packages add-evidence` in the 23:39 run. Nothing broke, but tim seems to try to update the workspace from inside a nightly run.
  **Decide:** look at tim's auto-update.

## Merged (4)

| Pull request | What | Policy | Merged | Dev |
|---|---|---|---|---|
| [ins-tests #207](https://github.com/DEFRA/trade-imports-ins-tests/pull/207) | @aws-sdk/client-sqs 3.1187.0, browserstack-node-sdk 1.81.5 (its Publish failed, above) | ci-is-enough | 21:29 | does not deploy |
| [plants-frontend #207](https://github.com/DEFRA/trade-imports-plants-frontend/pull/207) | dependency-cruiser, sass, sass-embedded | ci-is-enough | 21:33 | deployed 21:37 |
| [ins-administration #23](https://github.com/DEFRA/trade-imports-ins-administration/pull/23) | sass-embedded 1.109.0 | ci-is-enough | 22:29 | deployed 22:31 |
| [routing-proxy #30](https://github.com/DEFRA/trade-imports-routing-proxy/pull/30) | sass-embedded 1.109.0 | ci-is-enough | 23:31 | deployed 23:34 |

## Waiting

- No open Dependabot or nightly pull requests in any repo.
- Holds:
  - stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy: clashes with stylelint-config-gds.
  - typescript 7.x in ins-tests: clashes with typescript-eslint.
  - spring-boot-starter-parent 4.x in the 7 Java services: waits on EUDPA-852.
  - springdoc-openapi-starter-webmvc-ui 3.x, spring-cloud-starter-openfeign 5.x, spring-cloud-dependencies 2025.1 to 2026.x, spring-cloud-aws-dependencies 4.x and spring-cloud-aws-starter-sqs 4.x: clash with Spring Boot 3.5.
- Allowlist: routing-proxy GHSA-4528-x5fx-h6hg, expires 2027-01-25, owner Sam Farrington. hapi-pulse 4.0.0 and blankie 5.0.0 pin the vulnerable joi range.
- EUDPA-896 (animals backend empty SNS correlationId) is Ready for Dev. The workspace stack stays on Floci 2.6.0 until it lands.
- No open security alerts on a cross-repo set member or a held package. No other red main builds.

## Drift

### Available, not taken yet (30)

| Package | Version | Repos | Why it waits |
|---|---|---|---|
| @playwright/test, playwright, @playwright/cli | 1.66.0, 0.1.26 | 5 | In the cooldown until 17 December, then the cross-repo-sets job |
| audit-ci | 8.0.1 | 9 | In the cooldown until 23 December, then the changelog-driven job |
| sass, sass-embedded | 2.1.0 | 4, 5 | In the cooldown until 23 December, then the changelog-driven job |
| @lhci/cli | 0.17.0 | 3 | Parked for a person (above) |
| stylelint | 18.2.0 | 5 | Held: clashes with stylelint-config-gds |
| typescript | 7.0.2 | 1 | Held: clashes with typescript-eslint |
| npm | 12.2.3 | 4 | Moves with Node: a person moves it |
| @aws-sdk/client-s3, @aws-sdk/client-sqs, browserstack-node-sdk, cssnano, js-yaml, puppeteer | various | 1 to 6 | Installable since 16 December; deps-fix has until 19 December |
| @ministryofjustice/frontend 13.0.1, acorn, eslint 10.17.0 | | 1 to 9 | In the cooldown until 18 December, then deps-fix |
| @types/node, jsdom | | 2 | In the cooldown until 17 December, then deps-fix |
| global-agent, tsx | | 1 to 4 | In the cooldown until 19 December, then deps-fix |
| ioredis, prettier, testcontainers, typescript-eslint, vite | | 1 to 8 | In the cooldown until 21 December, then deps-fix |
| mongodb, webpack-assets-manifest | | 2 to 4 | In the cooldown until 23 December, then deps-fix |

### Worth flagging

Nothing.

Totals across 10 repos: 28 major, 38 minor, 32 patch moves, every one waiting for a reason above.

## Job runs (25)

<details>
<summary>deps-fix, Wed 21:28</summary>

- Merged ins-tests #207 (does not deploy) and plants-frontend #207 (deployed 21:37, settle ended 22:00).
- ins-administration #23 and routing-proxy #30 green, waiting.
- Allowlist: routing-proxy entry unchanged; hapi-pulse and blankie have no new release.
- Hold re-checks: no new stable release to try for any of the 8 holds; springdoc-openapi 3.3.0 in the cooldown until 19 December.
- No red pull requests. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 22:01</summary>

- Nothing to do: govuk-frontend current. @lhci/cli 0.17.0 left the cooldown at 23:20; audit-ci 8.x in the cooldown; stylelint 18, typescript 7 and the Spring majors held.

</details>

<details>
<summary>cross-repo-sets, Wed 22:01</summary>

- Nothing to move: Playwright 1.65.2 and @playwright/cli 0.1.25 are the newest installable.

</details>

<details>
<summary>deps-fix, Wed 22:28</summary>

- ins-administration #23 merged 22:29, deployed 22:31 (0.17.0), settle ended 22:51.
- routing-proxy #30 green, waiting. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 22:52</summary>

- Nothing to do: @lhci/cli 0.17.0, audit-ci 8.0.0 and sass 2.0.0 still in the cooldown; Maven majors held.

</details>

<details>
<summary>cross-repo-sets, Wed 22:52</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Wed 23:28</summary>

- routing-proxy #30 merged 23:31, deployed 23:34 (0.25.0); no settle for routing-proxy.
- The queue is empty. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 23:39</summary>

- Parked @lhci/cli 0.16.1 to 0.17.0 in animals-frontend, ins-frontend and plants-frontend, no pull request. 18 of its 19 changelog items do not apply; one needs a person (the lighthouse 13.8.0 move against the 13.4.1 override). animals-frontend was the canary.
- Nothing else to start: audit-ci 8.0.1, sass 2.0.0 and sass-embedded 2.0.0 installable from 23 December; Maven majors held.
- tim printed "Could not update the workspace" twice during `tim npm packages add-evidence`; nothing broke.
- Needs you: @lhci/cli 0.17.0 (above).

</details>

<details>
<summary>cross-repo-sets, Wed 23:39</summary>

- Nothing to move: Playwright 1.66.0 and @playwright/cli 0.1.26 become installable on 17 December.

</details>

<details>
<summary>deps-fix, cross-repo-sets and changelog-driven, Thu 00:28 to 06:30</summary>

- Nothing to do in any run: no open Dependabot or nightly pull requests, Playwright 1.66.0 installable about 19:55 on 17 December, nothing else out of the cooldown.

</details>

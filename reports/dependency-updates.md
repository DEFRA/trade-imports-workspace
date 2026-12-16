# Nightly digest, 16 December 2026

Push not delivered: Not sent — this terminal is active.

Window: Tuesday 21:00 to Wednesday 07:00. Digest written at 07:43.

## Needs you (3)

- **ins-tests main**: Publish red for #204 (typescript-eslint), job `Build, version and publish`. #205 merged 16 seconds earlier and both runs took version 0.187.0. ECR tags are immutable, so the second push was refused, and main's head has no image of its own. [Run 49652342907](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/49652342907)
  **Decide:** rerun the Publish run, and whether the nightly jobs should wait for one ins-tests Publish run to finish before the next merge there.
- **ins-tests main**: Scheduled Security Scan red again, job `security-scan / scan-and-publish`. [Run 49689968502](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/49689968502)
  **Decide:** look at the scan's failure and fix or rerun it.
- **Approved changes, first real run (MOJ 13)**: four gaps in the rules, from the changelog-driven 22:08 run. Unparking reuses the old upgrade state; `render-evidence` says "with no code change" on an approved change; the count before merge needs the PR branch checked out; and each PR carried a 1,800 to 3,000 line lockfile refresh.
  **Decide:** fix the first three in the skill and tim, and whether approved-change PRs should skip the lockfile refresh.

## Merged (14)

| Pull request | What | Policy | Merged | Dev |
|---|---|---|---|---|
| [ins-tests #205](https://github.com/DEFRA/trade-imports-ins-tests/pull/205) | @aws-sdk/client-sqs, browserstack-node-sdk | ci-is-enough | 21:28 run | does not deploy |
| [ins-tests #204](https://github.com/DEFRA/trade-imports-ins-tests/pull/204) | typescript-eslint 8.75.0 (its Publish failed, above) | ci-is-enough | 21:28 run | does not deploy |
| [plants-frontend #205](https://github.com/DEFRA/trade-imports-plants-frontend/pull/205) | cssnano, undici, audit-ci, webpack-cli | ci-is-enough | 21:28 run | deployed 21:41 |
| [animals-frontend #560](https://github.com/DEFRA/trade-imports-animals-frontend/pull/560) | @ministryofjustice/frontend 13.0.0 plus the approved NodePackageImporter change | changelog-driven | 22:34 | deployed 22:41 |
| [dynamics-gateway #52](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/52) | awssdk bom, testcontainers-floci | ci-is-enough | 23:09 | deployed 23:16 |
| [ins-frontend #152](https://github.com/DEFRA/trade-imports-ins-frontend/pull/152) | MOJ 13.0.0 plus the approved change | changelog-driven | 23:44 | deployed 23:46 |
| [ins-administration #22](https://github.com/DEFRA/trade-imports-ins-administration/pull/22) | cssnano, undici, audit-ci, vite | ci-is-enough | 00:12 | deployed 00:14 |
| [plants-frontend #206](https://github.com/DEFRA/trade-imports-plants-frontend/pull/206) | MOJ 13.0.0 plus the approved change | changelog-driven | 00:37 | deployed 00:40 |
| [routing-proxy #29](https://github.com/DEFRA/trade-imports-routing-proxy/pull/29) | vite 8.4.2 | ci-is-enough | 01:06 | deployed 01:09 |
| [plants-backend #36](https://github.com/DEFRA/trade-imports-plants-backend/pull/36) | awssdk 2.60.4 | ci-is-enough | 01:30 | deployed 01:35 |
| [ins-frontend #153](https://github.com/DEFRA/trade-imports-ins-frontend/pull/153) | group of 6 | ci-is-enough | 02:31 | deployed 02:33 |
| [animals-frontend #561](https://github.com/DEFRA/trade-imports-animals-frontend/pull/561) | group of 5 | ci-is-enough | 03:31 | deployed 03:37 |
| [defra-id-stub #43](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/43) | @aws-sdk/client-s3, sass, webpack-cli | ci-is-enough | 04:30 | deployed 04:33 |
| [animals-backend #166](https://github.com/DEFRA/trade-imports-animals-backend/pull/166) | awssdk bom, httpclient5, nimbus-jose-jwt, testcontainers-floci | ci-is-enough | 05:29 | deployed 05:35 |

## Waiting

- No open Dependabot or nightly pull requests in any repo.
- Playwright set: 1.66.0 (and @playwright/cli 0.1.26) is inside the cooldown until about 17 December 19:55. tim, animals-frontend, ins-frontend, plants-frontend and ins-tests are on 1.65.2.
- Inside the cooldown: audit-ci 8.0.0 (a major, all 10 npm repos, about 23 December), @lhci/cli 0.17.0, MOJ 13.0.1, springdoc-openapi 3.3.0 (from 19 December, still held).
- Holds:
  - stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy: clashes with stylelint-config-gds.
  - typescript 7.x in ins-tests: clashes with typescript-eslint.
  - spring-boot-starter-parent 4.x in the 7 Java services: waits on EUDPA-852.
  - springdoc-openapi-starter-webmvc-ui 3.x, spring-cloud-starter-openfeign 5.x, spring-cloud-dependencies 2025.1 to 2026.x, spring-cloud-aws-dependencies 4.x and spring-cloud-aws-starter-sqs 4.x: clash with Spring Boot 3.5.
- Allowlist: routing-proxy GHSA-4528-x5fx-h6hg, expires 2027-01-25, owner Sam Farrington. hapi-pulse 4.0.0 and blankie 5.0.0 pin the vulnerable joi range.
- EUDPA-896 (animals backend empty SNS correlationId) is Ready for Dev. The workspace stack stays on Floci 2.6.0 until it lands.
- No open security alerts on a cross-repo set member or a held package. No other red main builds.

## Drift

| Repo | Major | Minor | Patch |
|---|---|---|---|
| tim | 0 | 5 | 5 |
| animals-frontend | 2 | 7 | 4 |
| defra-id-stub | 1 | 4 | 3 |
| ins-administration | 2 | 4 | 3 |
| ins-frontend | 2 | 6 | 2 |
| ins-tests | 2 | 4 | 5 |
| performance-tests | 1 | 1 | 1 |
| plants-frontend | 2 | 9 | 5 |
| routing-proxy | 2 | 3 | 2 |
| schemas | 1 | 0 | 0 |

Majors: audit-ci 8.0.0 (every npm repo but tim; inside the cooldown), stylelint 18.2.0 (held), typescript 7.0.2 (ins-tests; held).

## Job runs (28)

<details>
<summary>deps-fix, Tue 21:28</summary>

- Merged ins-tests #205 and #204, and plants-frontend #205 (deployed 21:41, settle done).
- Left animals-frontend #557 (MOJ 13.0.0) for changelog-driven.
- Green and waiting, one merge a run in the repos that deploy: dynamics-gateway #52, routing-proxy #29, ins-administration #22 (replaces #21), plants-backend #36, animals-frontend #556, animals-backend #166, defra-id-stub #42, ins-frontend #149.
- Allowlist unchanged; no fix the repo can take. Hold re-checks: no new release to try.
- No red pull requests, no fixers. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Tue 22:08</summary>

- Unparked @ministryofjustice/frontend 13.0.0 under the approvedChanges entry (13.x, Sam Farrington, 2026-12-15) and took it in all three frontends on `chore/EUDPA-802-ministryofjustice-frontend-13.0.0`, with the approved NodePackageImporter change in each.
- animals-frontend #560: evidence clean (11 rows), `new NodePackageImporter()` found before merge, every check green. Merged 22:34, deployed 22:41, settle ended 23:05. Dependabot closed #557.
- ins-frontend #152 and plants-frontend #206: evidence clean, green, waiting.
- First run of approved changes. Gaps found in the rules, for a person:
  - Unparking reuses the run id, and the old npm-upgrade state (a needs-a-person row) would have kept the evidence red. The job renamed the old folder to `.parked-2026-12-15`; the skill should say what to do.
  - `render-evidence` prints "with no code change" on accepted rows, which is wrong for an approved change; the job removed those words from the PR bodies.
  - Step 7.2's count before merge needs the checkout on the PR branch, which the step does not say.
  - Each PR also carries npm-upgrade's "Refresh transitive dependencies" lockfile commit (1,800 to 3,000 lines).
- Needs you: the four gaps above.

</details>

<details>
<summary>cross-repo-sets, Tue 22:08</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 and @playwright/cli 0.1.26 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 23:07</summary>

- dynamics-gateway #52 merged 23:09, deployed 23:16, settled 23:41.
- [animals-frontend #556](https://github.com/DEFRA/trade-imports-animals-frontend/pull/556) closed by Dependabot and replaced by #561.
- Green, waiting: ins-administration #22, plants-backend #36, routing-proxy #29, animals-frontend #561, animals-backend #166, defra-id-stub #42, ins-frontend #149.
- ins-frontend #152 and plants-frontend #206 left for changelog-driven. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Tue 23:42</summary>

- ins-frontend #152 merged 23:44, deployed 23:46, settle ended 00:10.
- plants-frontend #206 green and up to date, waiting. 2 of the 3 frontends on MOJ 13.0.0. Needs you: nothing.

</details>

<details>
<summary>cross-repo-sets, Tue 23:42</summary>

- Nothing to move: Playwright 1.65.2 everywhere.

</details>

<details>
<summary>deps-fix, Wed 00:10</summary>

- ins-administration #22 merged 00:12, deployed 00:14, settle ended 00:34.
- [ins-frontend #149](https://github.com/DEFRA/trade-imports-ins-frontend/pull/149) closed by Dependabot after MOJ 13 merged, replaced by #153.
- Green, waiting: ins-frontend #153, plants-backend #36, routing-proxy #29, animals-frontend #561, animals-backend #166, defra-id-stub #42. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 00:35</summary>

- plants-frontend #206 merged 00:37, deployed 00:40, settle ended 01:03.
- MOJ 13.0.0 now in all three frontends; the run is finished and dropped from the state. Needs you: nothing.

</details>

<details>
<summary>cross-repo-sets, Wed 00:35</summary>

- Nothing to move: 1.66.0 becomes installable about 17 December 19:55.

</details>

<details>
<summary>deps-fix, Wed 01:04</summary>

- routing-proxy #29 merged 01:06, deployed 01:09 (0.24.0); no settle for routing-proxy.
- Hold re-checks: no new release to try. Allowlist: no new hapi-pulse or blankie release.
- Dependabot had not raised MOJ 13.0.1 yet. Needs you: nothing.

</details>

<details>
<summary>deps-fix, Wed 01:28</summary>

- plants-backend #36 merged 01:30, deployed 01:35, settle ended 01:59.
- Green, waiting: ins-frontend #153, animals-frontend #561, animals-backend #166, defra-id-stub #42. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 01:59</summary>

- Nothing to do. New: audit-ci 8.0.0 (a major, behind in all 10 npm repos) was published at 01:27 and is inside the cooldown until about 23 December.

</details>

<details>
<summary>cross-repo-sets, Wed 01:59</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Wed 02:28</summary>

- ins-frontend #153 merged 02:31, deployed 02:33, settle ended 02:57.
- Green, waiting: animals-frontend #561, animals-backend #166, defra-id-stub #42. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 02:58</summary>

- Nothing to do: unchanged since 01:59.

</details>

<details>
<summary>cross-repo-sets, Wed 02:58</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Wed 03:28</summary>

- animals-frontend #561 merged 03:31, deployed 03:37 (0.401.0), settle ended 04:02.
- [defra-id-stub #42](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/42) closed by Dependabot and replaced by #43.
- animals-backend #166 behind main; `@dependabot rebase` asked at 03:31, not acted on by 04:02. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 04:02</summary>

- Nothing to do.

</details>

<details>
<summary>cross-repo-sets, Wed 04:02</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Wed 04:28</summary>

- defra-id-stub #43 merged 04:30, deployed 04:33, settle ended 04:59.
- animals-backend #166: Dependabot did not rebase, so updated from main with `gh pr update-branch`; every check green on the new head. Needs you: nothing.

</details>

<details>
<summary>changelog-driven, Wed 05:00</summary>

- Nothing to do.

</details>

<details>
<summary>cross-repo-sets, Wed 05:00</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Wed 05:28</summary>

- animals-backend #166 merged 05:29, deployed 05:35, settle ended 05:58; main's E2E Tests green.
- No other open Dependabot or nightly pull requests. The queue is empty. Needs you: nothing.

</details>

<details>
<summary>changelog-driven and cross-repo-sets, Wed 05:58; deps-fix, cross-repo-sets and changelog-driven, Wed 06:28 to 06:34</summary>

- Nothing to do: no open pull requests, nothing out of the cooldown, and no merge margin left after 05:40.

</details>

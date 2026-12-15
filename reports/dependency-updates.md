# Nightly digest, 15 December 2026

Window: Monday 21:00 to Tuesday 07:00. Digest written at 07:43.

## Needs you (2)

- **animals-frontend, ins-frontend, plants-frontend**: @ministryofjustice/frontend 12.x to 13.0.0, parked by the changelog-driven job, no pull request. 13.0.0 needs the Sass `pkg:` importer: the webpack build fails until `NodePackageImporter` is added to `sassOptions.importers` in each repo's `webpack.config.js`, which is not a mechanical change. 13.0.1 clears the cooldown about 21 December and will likely need the same.
  **Decide:** take the webpack importer change, or leave MOJ on 12.x.
- **ins-tests main**: Scheduled Security Scan red, job `security-scan / scan-and-publish`, run started 01:14. [Run 49436500712](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/49436500712)
  **Decide:** look at the scan's failure and fix or rerun it.

## Merged (15)

| Pull request | What | Policy | Merged | Dev |
|---|---|---|---|---|
| [workspace #439](https://github.com/DEFRA/trade-imports-workspace/pull/439) | neostandard 0.14.2 (tim) | ci-is-enough | 21:28 run | does not deploy |
| [workspace #440](https://github.com/DEFRA/trade-imports-workspace/pull/440) | js-yaml 5.5.1, undici 8.14.1 (tim) | ci-is-enough | 21:28 run | does not deploy |
| [ins-tests #201](https://github.com/DEFRA/trade-imports-ins-tests/pull/201) | patch-and-minor group of 6 | ci-is-enough | 21:28 run | does not deploy |
| [performance-tests #64](https://github.com/DEFRA/trade-imports-performance-tests/pull/64) | neostandard 0.14.2 | ci-is-enough | 21:28 run | does not deploy |
| [performance-tests #65](https://github.com/DEFRA/trade-imports-performance-tests/pull/65) | audit-ci 7.1.1 | ci-is-enough | 21:28 run | does not deploy |
| [schemas #88](https://github.com/DEFRA/trade-imports-schemas/pull/88) | audit-ci 7.1.1 | ci-is-enough | 21:28 run | does not deploy |
| [animals-frontend #555](https://github.com/DEFRA/trade-imports-animals-frontend/pull/555) | patch-and-minor group of 5 (MOJ 12.0.2, undici, audit-ci, lint-staged, mongodb) | ci-is-enough | 21:48 | deployed 21:55 |
| [animals-frontend #554](https://github.com/DEFRA/trade-imports-animals-frontend/pull/554) | neostandard 0.14.2 | ci-is-enough | 22:37 | deployed 22:46 |
| [routing-proxy #27](https://github.com/DEFRA/trade-imports-routing-proxy/pull/27) | neostandard 0.14.2 | ci-is-enough | 23:33 | deployed 23:36 |
| [routing-proxy #28](https://github.com/DEFRA/trade-imports-routing-proxy/pull/28) | cssnano 10.0.2, audit-ci 7.1.1 | ci-is-enough | 00:30 | deployed 00:32 |
| [defra-id-stub #38](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/38) | neostandard 0.14.2 | ci-is-enough | 01:30 | deployed 01:32 |
| [defra-id-stub #40](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/40) | patch-and-minor group of 5 (replaced #39) | ci-is-enough | 02:30 | deployed 02:32 |
| [ins-frontend #147](https://github.com/DEFRA/trade-imports-ins-frontend/pull/147) | neostandard 0.14.2 | ci-is-enough | 03:30 | deployed 03:33 |
| [ins-administration #20](https://github.com/DEFRA/trade-imports-ins-administration/pull/20) | neostandard 0.14.2 | ci-is-enough | 04:30 | deployed 04:31 |
| [plants-frontend #203](https://github.com/DEFRA/trade-imports-plants-frontend/pull/203) | neostandard 0.14.2 | ci-is-enough | 05:29 | deployed 05:33 |

## Waiting

- Green, ready for tonight's deps-fix (one merge a run in the repos that deploy, and the margin ran out at 05:40):
  - [ins-frontend #149](https://github.com/DEFRA/trade-imports-ins-frontend/pull/149): cssnano, audit-ci, webpack-cli
  - [ins-administration #21](https://github.com/DEFRA/trade-imports-ins-administration/pull/21): cssnano, undici, audit-ci
  - [plants-frontend #205](https://github.com/DEFRA/trade-imports-plants-frontend/pull/205): patch-and-minor group of 4 (replaced #204)
  - [plants-backend #36](https://github.com/DEFRA/trade-imports-plants-backend/pull/36): awssdk 2.60.4
- Playwright set: 1.66.0 (and @playwright/cli 0.1.26) is inside the cooldown. tim, animals-frontend, ins-frontend, plants-frontend and ins-tests are on 1.65.2.
- Inside the cooldown: @ministryofjustice/frontend 13.0.1 (about 21 December), @lhci/cli 0.17.0, springdoc-openapi 3.3.0 (from 19 December, still held).
- Holds:
  - stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy: clashes with stylelint-config-gds 3.0.0.
  - typescript 7.x in ins-tests: clashes with typescript-eslint.
  - spring-boot-starter-parent 4.x in the 7 Java services: waits on EUDPA-852.
  - springdoc-openapi-starter-webmvc-ui 3.x in the 7 Java services: clashes with Spring Boot 3.5.
  - spring-cloud-starter-openfeign 5.x in ins-backend, plants-backend, reference-data, stub: clashes with Spring Boot 3.5.
  - spring-cloud-dependencies 2025.1 to 2026.x in animals-backend: clashes with Spring Boot 3.5.
  - spring-cloud-aws-dependencies 4.x in ins-backend, and spring-cloud-aws-starter-sqs 4.x in dynamics-gateway: clash with Spring Boot 3.5.
- Allowlist: routing-proxy GHSA-4528-x5fx-h6hg, expires 2027-01-25, owner Sam Farrington. hapi-pulse 4.0.0 and blankie 5.0.0 pin the vulnerable joi range.
- No open security alerts on a cross-repo set member or a held package. No other red main builds.

## Drift

| Repo | Major | Minor | Patch |
|---|---|---|---|
| tim | 0 | 5 | 5 |
| animals-frontend | 2 | 9 | 5 |
| defra-id-stub | 0 | 5 | 4 |
| ins-administration | 1 | 4 | 5 |
| ins-frontend | 2 | 8 | 4 |
| ins-tests | 1 | 4 | 5 |
| performance-tests | 0 | 1 | 1 |
| plants-frontend | 2 | 9 | 7 |
| routing-proxy | 1 | 3 | 2 |
| schemas | 0 | 0 | 0 |

Majors: @ministryofjustice/frontend 13.0.1 (animals, ins, plants frontends; parked), stylelint 18.2.0 (held), typescript 7.0.2 (ins-tests; held).

## Job runs (29)

<details>
<summary>deps-fix, Mon 21:28</summary>

- Merged workspace #439 and #440, ins-tests #201, performance-tests #64 and #65, schemas #88, and animals-frontend #555 (merged 21:48, Publish green, deployed 21:55, settle done; main's E2E Tests and Lighthouse CI green).
- Green and waiting, one merge a run in the repos that deploy: animals-frontend #554, defra-id-stub #38 and #39, ins-frontend #147 and #148, routing-proxy #27 and #28, ins-administration #20 and #21, plants-frontend #203 and #204, plants-backend #36.
- The cross-job check before the merge found no Publish run in flight, no recent deployment and no failure since the window opened.
- No red pull requests, so no fixers ran. Nothing went to a draft, nothing was held and nothing was left for changelog-driven or cross-repo-sets.
- Allowlist: routing-proxy GHSA-4528-x5fx-h6hg expires 2027-01-25. Neither parent has a new release, so the fix still cannot be taken. No other Node repo has an entry.
- Hold re-checks: no release to try for any hold. stylelint 18.2.0 already tried, and stylelint-config-gds is still 3.0.0. typescript is still 7.0.2, and typescript-eslint 8.76.0 still needs typescript <6.1.0. No new stable Spring Boot, Spring Cloud or Spring Cloud AWS release. springdoc 3.3.0 (12 December) can be tried from 19 December.
- No repo checkout was switched. The workspace stays on main.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Mon 22:23</summary>

- No open pull requests from earlier runs.
- Parked, no pull request: @ministryofjustice/frontend 12.0.x to 13.0.0 in animals-frontend, ins-frontend and plants-frontend (branch `chore/EUDPA-802-ministryofjustice-frontend-13.0.0`, never pushed). The canary, animals-frontend, built red: 13.0.0 makes MOJ's Sass use `pkg:` URLs, and the webpack build fails with "Can't find stylesheet to import" on `@forward "pkg:govuk-frontend/base"`, reached through the date-picker `@use`. The fix is to add `NodePackageImporter` to `sassOptions.importers` in each repo's `webpack.config.js`, a build-config change and not a mechanical one. ins-frontend and plants-frontend were not built separately; they import MOJ component Sass the same way. The other changelog items do not apply. It blocks no Dependabot group.
- Not started: @lhci/cli 0.16.1 to 0.17.0 in the same three repos. 0.17.0 is still inside the cooldown.
- Nothing else to take: govuk-frontend is current in every repo, and every Maven major is held (Spring Boot 4 family, EUDPA-852).
- Checkouts: animals, ins and plants frontends are back on main, clean, but behind origin/main.
- Needs you: @ministryofjustice/frontend 13.0.0, parked.

</details>

<details>
<summary>cross-repo-sets, Mon 22:31</summary>

- Nothing to move. Playwright is at 1.65.2 (@playwright/cli 0.1.25) in tim, animals-frontend, ins-frontend, plants-frontend and ins-tests, the newest installable release. 1.66.0 and @playwright/cli 0.1.26 are still inside the 7-day cooldown. No open pull requests, nothing merged, nothing parked.

</details>

<details>
<summary>deps-fix, Mon 22:33</summary>

- animals-frontend #554: neostandard 0.14.2, merged 22:37. Publish green at 22:52, dev deployment at 22:46, settle ended 23:12.
- 11 green pull requests wait for the next firing.
- Hold re-checks: no new release since 21:28. Allowlist unchanged.
- tim printed "Could not update the workspace: fatal: Cannot fast-forward to multiple branches." on two calls; both still returned valid results.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Mon 23:13</summary>

- Nothing to do. govuk-frontend is current; MOJ 13.0.0 is parked and 13.0.1 is inside the cooldown; @lhci/cli 0.17.0 is inside the cooldown; stylelint 18, typescript 7 and every Maven major are held.

</details>

<details>
<summary>deps-fix, Mon 23:28</summary>

- routing-proxy #27: neostandard 0.14.2, merged 23:33. Publish passed, deployed to dev at 23:36; no post-deploy test run in this repo, so no settle.
- The rest green and waiting, one merge per run in the repos that deploy.
- No red, draft, conflicting or held pull requests. Allowlist unchanged. No new release for any hold.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Mon 23:41</summary>

- Nothing to do: nothing has changed since 23:13.

</details>

<details>
<summary>cross-repo-sets, Mon 23:42</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 and @playwright/cli 0.1.26 are still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 00:28</summary>

- routing-proxy #28: cssnano 10.0.2, audit-ci 7.1.1, merged 00:30. Publish green, deployed to dev 00:32 (0.23.0); no settle for routing-proxy.
- Waiting, green and up to date: defra-id-stub #38, #39; ins-frontend #147, #148; ins-administration #20, #21; plants-frontend #203, #204; plants-backend #36.
- Nothing red, no fixers, nothing new for holds or the allowlist.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 00:37</summary>

- Nothing to do: unchanged since 23:41.

</details>

<details>
<summary>cross-repo-sets, Tue 00:37</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 01:28</summary>

- defra-id-stub #38: neostandard 0.14.2, merged 01:30. Publish green, deployed to dev 01:32, settle done 01:58.
- Waiting, green: defra-id-stub #39 (now behind main), ins-frontend #147, #148, ins-administration #20, #21, plants-frontend #203, #204, plants-backend #36.
- No new release for any npm hold; nothing red; no allowlist change.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 01:58</summary>

- Nothing to do: unchanged since 00:37. Dependabot opened defra-id-stub #40 at 01:33; it holds only minors and patches, so it is deps-fix's.

</details>

<details>
<summary>cross-repo-sets, Tue 01:58</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 02:28</summary>

- [defra-id-stub #39](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/39): closed by Dependabot at 01:33 and replaced by #40.
- defra-id-stub #40: patch-and-minor group (@aws-sdk/client-s3 3.1186.0, cssnano 10.0.2, undici 8.14.1, audit-ci 7.1.1, webpack-cli 7.3.2), merged 02:30. Publish green 02:38, deployed to dev 02:32, settle ended 02:58.
- Waiting, green and up to date: ins-frontend #147, #148; ins-administration #20, #21; plants-frontend #203, #204; plants-backend #36.
- Nothing red, no fixers.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 02:58</summary>

- Nothing to do: unchanged since 01:58.

</details>

<details>
<summary>cross-repo-sets, Tue 02:58</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 03:28</summary>

- ins-frontend #147: neostandard 0.14.2, merged 03:30. Publish green, deployed to dev 03:33, settle ended 03:58.
- Waiting, green and up to date: ins-frontend #148; ins-administration #20, #21; plants-frontend #203, #204; plants-backend #36.
- Nothing red, no fixers, nothing new for holds or the allowlist.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 03:58</summary>

- Nothing to do: unchanged since 02:58. Dependabot opened ins-frontend #149 (cssnano 10.0.2, audit-ci 7.1.1, webpack-cli 7.3.2), minors only, so it is deps-fix's.

</details>

<details>
<summary>cross-repo-sets, Tue 03:58</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 04:28</summary>

- ins-administration #20: neostandard 0.14.2, merged 04:30. Publish green, deployed to dev 04:31, settle ended 04:52.
- [ins-frontend #148](https://github.com/DEFRA/trade-imports-ins-frontend/pull/148): closed by Dependabot at 03:32 and replaced by #149.
- Waiting, green: ins-frontend #149; ins-administration #21 (now behind main); plants-frontend #203, #204; plants-backend #36.
- No new release for any npm hold; nothing red.
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 04:53</summary>

- Nothing to do: unchanged since 03:58.

</details>

<details>
<summary>cross-repo-sets, Tue 04:53</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 05:28</summary>

- plants-frontend #203: neostandard 0.14.2, merged 05:29. Publish green 05:38, deployed to dev 05:33 (0.138.0), settle ended 05:58.
- Waiting for the next window (the 80-minute merge margin had run out): plants-backend #36, [plants-frontend #204](https://github.com/DEFRA/trade-imports-plants-frontend/pull/204), ins-frontend #149, ins-administration #21 (behind main).
- Needs you: nothing from this run.

</details>

<details>
<summary>changelog-driven, Tue 05:59</summary>

- Nothing to do: unchanged since 04:53. The open Dependabot groups (plants-frontend #205, ins-frontend #149, ins-administration #21, plants-backend #36) hold only minors and patches, so they are deps-fix's.

</details>

<details>
<summary>cross-repo-sets, Tue 05:59</summary>

- Nothing to move: Playwright 1.65.2 everywhere; 1.66.0 still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 06:28</summary>

- Nothing started: 31 minutes left, so no merge margin in the repos that deploy, and the repos that do not deploy (workspace, ins-tests, performance-tests, schemas) have no open Dependabot pull requests. The waiting pull requests (plants-backend #36, plants-frontend #204/#205, ins-frontend #149, ins-administration #21) go to the next window.

</details>

<details>
<summary>cross-repo-sets, Tue 06:28</summary>

- Nothing to move: 1.65.2 is still the newest installable Playwright release; 1.66.0 is still inside the cooldown.

</details>

<details>
<summary>changelog-driven, Tue 06:34</summary>

- Nothing started: 25 minutes left in the window, no open pull requests of this job, and nothing has become installable since the 05:59 run.

</details>

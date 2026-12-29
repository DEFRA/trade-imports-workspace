# Nightly digest, 29 December 2026

Window: Monday 21:00 to Tuesday 07:00. Ran at 07:43: the 07:13 firing waited behind the hourly runs.

## Needs you (13)

- Run /nightly-start again today: the crons expire on 30 December 2026.
- sass-embedded 2.x Dependabot pull requests, red ("E2E Tests", "Run Pull Request Checks", "publish / Build amd64" and "publish / Build arm64"): sass-embedded 2 is parked because vite 8.4.5, the newest installable, declares an optional peer sass-embedded ^1.70.0, so the Docker build's `npm ci` refuses it. animals-frontend [#596](https://github.com/DEFRA/trade-imports-animals-frontend/pull/596), ins-frontend [#181](https://github.com/DEFRA/trade-imports-ins-frontend/pull/181), plants-frontend [#237](https://github.com/DEFRA/trade-imports-plants-frontend/pull/237) (all to 2.3.0), routing-proxy [#47](https://github.com/DEFRA/trade-imports-routing-proxy/pull/47), ins-administration [#38](https://github.com/DEFRA/trade-imports-ins-administration/pull/38) (to 2.2.0). Decide: leave them until vite accepts sass-embedded 2, or close them.
- sass 2.1.0, drafts, parked on vite (vite 8.4.5 still declares sass ^1.70.0): animals-frontend [#590](https://github.com/DEFRA/trade-imports-animals-frontend/pull/590), ins-frontend [#177](https://github.com/DEFRA/trade-imports-ins-frontend/pull/177), plants-frontend [#232](https://github.com/DEFRA/trade-imports-plants-frontend/pull/232), defra-id-stub [#60](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/60). The changelog-driven job retries once an installable vite accepts sass 2. Decide: nothing, unless you want them closed.
- prototype [#18](https://github.com/DEFRA/trade-imports-prototype/pull/18): js-yaml 5.6.0, draft. js-yaml 5 makes `load()` throw on empty YAML; keeping today's behaviour needs a guard round each `yaml.load` call, which is not mechanical. Decide: approve the guard, or keep js-yaml on 4.
- auth [#9](https://github.com/DEFRA/trade-imports-auth/pull/9): mockserver-client-java 7.6.0, draft (parked by you on 21 December).
- prototype [#21](https://github.com/DEFRA/trade-imports-prototype/pull/21): @playwright/test 1.66.1, green. The prototype is outside the Playwright set, so no job takes it. Decide: merge or close.
- ins-tests: Scheduled Security Scans red on main (01:07), jobs "security-scans / Scan (security)" and "security-scans / Scan (security:active)": the ZAP scan, parked by you on 21 December. [Run](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/52422477996)
- ins-administration: the scheduled "Check Pull Request" run on main is still the red one from 28 December 07:11 (job "Run Pull Request Checks"), from an expired audit allowlist entry. The renewal #39 merged at 22:34 and pull request checks on main's allowlist have passed since, but no scheduled run has run on main since. Decide: nothing, unless the next scheduled run is red too. [Run](https://github.com/DEFRA/trade-imports-ins-administration/actions/runs/52245636049)
- `tim deps drift` has failed since Friday 22:18 with "Cannot read properties of undefined (reading 'split')", so this digest has no Drift lists, and the cross-repo-sets job checked Playwright against the newest installable release instead. Decide: approve a workflow to fix it, or fix it attended.
- Alerts with a fix, open more than 7 days, with no pull request (parked by you on 21 December). Dependabot raised no pull request: take the fix by hand, or say why not.
  - animals-frontend: [55](https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55), [61](https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/61)
  - defra-id-stub: [155](https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155), [159](https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/159)
  - ins-administration: [20](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20), [23](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/23), [29](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/29)
  - ins-frontend: [66](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66), [71](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/71), [79](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/79)
  - plants-frontend: [38](https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38), [44](https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/44)
  - plants-prototype: [37](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37), [41](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/41), [47](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/47)
  - prototype: [1](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/1), [4](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/4)
  - routing-proxy: [20](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20), [23](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/23), [29](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/29)
- Alerts with no fixed version in animals-backend, stub and reference-data, open since 23 December. No release fixes them, so no job can take them. Decide: dismiss as not affected, or wait for a release. [animals-backend 2](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/2), [stub 7](https://github.com/DEFRA/trade-imports-stub/security/dependabot/7), [reference-data 7](https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/7)
- The changelog-driven job's full agent was refused by the permission check on 25 December. Decide: whether to add a permission rule so the job's upgrades never stall on this.
- workspace [#491](https://github.com/DEFRA/trade-imports-workspace/pull/491) (the pre-push Sonar gate fix) and [#505](https://github.com/DEFRA/trade-imports-workspace/pull/505) (`tim npm exec` runs inside the repo): both green, waiting for your go.

## Merged (13)

- Audit allowlist renewals, mechanical: three entries renewed to 4 January 2027, as a parent package still pins the vulnerable ranges. One merge per run:
  - ins-frontend [#184](https://github.com/DEFRA/trade-imports-ins-frontend/pull/184): Mon 21:45, dev 0.126.0.
  - ins-administration [#39](https://github.com/DEFRA/trade-imports-ins-administration/pull/39): Mon 22:34, dev 0.29.0.
  - routing-proxy [#48](https://github.com/DEFRA/trade-imports-routing-proxy/pull/48): Mon 23:34, dev 0.40.0.
  - plants-prototype [#49](https://github.com/DEFRA/trade-imports-plants-prototype/pull/49) (merge commit): Tue 00:34, dev 0.34.0.
- Patch-and-minor groups, ci-is-enough, one merge per run:
  - animals-frontend [#594](https://github.com/DEFRA/trade-imports-animals-frontend/pull/594) (audit-ci 8.1.0, lint-staged 17.7.1): Tue 01:34, dev 0.421.0.
  - defra-id-stub [#61](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/61) (@aws-sdk/client-s3 3.1194.0, audit-ci 8.1.0, cssnano 10.2.0, webpack 5.114.1): Tue 02:34, dev 0.46.0.
  - ins-frontend [#185](https://github.com/DEFRA/trade-imports-ins-frontend/pull/185) (@hapi/hapi 21.4.15, @hapi/wreck 18.1.4, audit-ci 8.1.0, webpack 5.114.2): Tue 03:34, dev 0.127.0.
  - plants-frontend [#236](https://github.com/DEFRA/trade-imports-plants-frontend/pull/236) (audit-ci 8.1.0): Tue 04:34, dev 0.156.0.
  - plants-backend [#40](https://github.com/DEFRA/trade-imports-plants-backend/pull/40) (springdoc-openapi-starter-webmvc-ui 2.10.3, awssdk cognitoidentity and sts 2.61.7): Tue 05:34, dev 0.30.0.
- ci-is-enough, merged Mon 21:40, do not deploy:
  - ins-tests [#237](https://github.com/DEFRA/trade-imports-ins-tests/pull/237) (@aws-sdk/client-sqs, audit-ci 8.1.0, browserstack-node-sdk, lint-staged).
  - performance-tests [#78](https://github.com/DEFRA/trade-imports-performance-tests/pull/78) (audit-ci 8.1.0).
  - schemas [#97](https://github.com/DEFRA/trade-imports-schemas/pull/97) (audit-ci 8.1.0).
  - workspace [#508](https://github.com/DEFRA/trade-imports-workspace/pull/508) (audit-ci 8.1.0, js-yaml 5.6.1 in tim).

## Waiting

- Green, ci-is-enough, for tonight's window (the 80-minute margin ran out after plants-backend #40): idm-stub [#16](https://github.com/DEFRA/trade-imports-idm-stub/pull/16), routing-proxy [#49](https://github.com/DEFRA/trade-imports-routing-proxy/pull/49), ins-administration [#37](https://github.com/DEFRA/trade-imports-ins-administration/pull/37).
- ins-tests [#218](https://github.com/DEFRA/trade-imports-ins-tests/pull/218): security update, green, inside the 7-day cooldown.
- Dependabot's sass 2.3.0 pull requests (red, like the drafts) wait on the sass drafts in the same repo: animals-frontend #595, defra-id-stub #62, ins-frontend #182, plants-frontend #238.
- auth #8: Dependabot's mockserver-client-java 9.4.1, red on "Run Pull Request Checks", behind the draft #9.
- prototype: Dependabot's js-yaml #12 waits on the draft #18. elkjs #6 (to 0.12.2, a 0.x minor) is green and left for the changelog-driven job.
- Holds: stylelint 18.x (5 frontends, clashes with stylelint-config-gds), typescript 7.x (ins-tests, clashes with typescript-eslint), Spring Boot 4 and the Spring packages that need it (springdoc 3, openfeign 5, spring-cloud 2025.1+, spring-cloud-aws 4) across the Java services.
- Audit allowlist entries, owner Sam Farrington: 3 in ins-frontend, routing-proxy, ins-administration and plants-prototype until 4 January 2027, and 1 in routing-proxy until 25 January 2027, each because a parent package pins a vulnerable range; and 7 in prototype until 31 December 2026, because govuk-prototype-kit 14.0.6 bundles the vulnerable copies, which tonight's deps-fix renews if the fix still cannot be taken.
- No red main builds besides those under "Needs you". No alert is open on a cross-repo set member or a held package.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 2 | 0 | 52 days |
| animals-backend | 0 | 1 | 0 | 0 | 5 days |
| stub | 0 | 1 | 0 | 0 | 5 days |
| reference-data | 0 | 1 | 0 | 0 | 5 days |
| defra-id-stub | 0 | 0 | 2 | 0 | 40 days |
| idm-stub | 0 | 0 | 0 | 1 | 7 days |
| ins-frontend | 0 | 1 | 5 | 0 | 53 days |
| routing-proxy | 0 | 3 | 5 | 1 | 46 days |
| ins-administration | 0 | 1 | 5 | 0 | 27 days |
| ins-tests | 0 | 0 | 2 | 1 | 48 days |
| plants-frontend | 0 | 0 | 2 | 0 | 54 days |
| plants-prototype | 0 | 1 | 5 | 0 | 40 days |
| prototype | 0 | 9 | 4 | 0 | 17 days |

No open alerts: dynamics-gateway, address-book, ins-backend, auth, plants-backend, performance-tests, schemas, workspace.

## Drift

Not available: `tim deps drift --fetch --json` failed with "Cannot read properties of undefined (reading 'split')" (see "Needs you").

### Node

- Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3), installable since 25 December 2026.
- Every repo and tim are on Node 26.15.1 and up to date; every repo with a base image is on 3.2.13.
- Security release: none. Older lines: none. Major: none.

## Job runs (30)

<details>
<summary>changelog-driven, Mon 21:31</summary>

- Nothing to merge: the job's open pull requests are still the six drafts (sass 2.1.0 ×4, auth #9 mockserver, prototype #18 js-yaml).
- sass and sass-embedded 2.x stay parked: vite 8.4.5, now the newest installable, still declares sass and sass-embedded ^1.70.0. Dependabot's new sass 2.2.0 pull requests wait on them.
- Candidates checked: govuk-frontend 6.6.0 is still the newest installable. Maven drift lists only mockserver-client-java in auth, which draft #9 covers. npm majors could not be listed: `tim deps drift` still fails. The new Dependabot groups are for deps-fix to classify.

</details>

<details>
<summary>deps-fix, Mon 21:33</summary>

- Audit allowlist renewals (the weekend runs missed them): three entries renewed for 7 days, to 4 January 2027, owner Sam Farrington, as a parent package still pins the vulnerable ranges. One branch name in each repo; the Security audit passes locally in all four.
  - ins-frontend #184: merged 21:45. Publish green, deployed to dev as 0.126.0 at 21:47, settled 22:07.
  - Waiting, green, one merge per run: ins-administration #39, routing-proxy #48, plants-prototype #49 (merge commit).
  - plants-prototype's pre-commit tests first failed on a stale local `node_modules` (missing @defra/cdp-log-pipeline); `npm ci` fixed it.
- Merged, do not deploy, ci-is-enough, 21:40: ins-tests #237, performance-tests #78, schemas #97, workspace #508.
- Waiting, green, ci-is-enough, one merge per run in the repos that deploy: animals-frontend #594, defra-id-stub #61, idm-stub #16, plants-frontend #236, plants-backend #40.
- Red on the expired allowlist entries, to update once each repo's renewal merges: ins-frontend #183 (`@dependabot rebase` asked), routing-proxy #46, ins-administration #37.
- Left as before: sass and sass-embedded 2.2.0 pull requests (parked on vite), auth #8, prototype #6, #12 and #21. ins-tests #218 (security update) still inside the cooldown.

</details>

<details>
<summary>cross-repo-sets, Mon 22:08</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 22:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 22:33</summary>

- ins-administration #39: audit allowlist renewal, merged 22:34. Publish green, deployed to dev as 0.29.0 at 22:35, settled 22:56. `@dependabot rebase` asked on ins-administration #37.
- ins-frontend #185 replaces #183 (closed by Dependabot): @hapi/hapi, @hapi/wreck, audit-ci 8.1.0, webpack, ci-is-enough, now green.
- Waiting, green, one merge per run: routing-proxy #48 and plants-prototype #49 (renewals) first, then animals-frontend #594, defra-id-stub #61, idm-stub #16, ins-frontend #185, plants-frontend #236, plants-backend #40.

</details>

<details>
<summary>cross-repo-sets, Mon 22:56</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 23:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 23:33</summary>

- routing-proxy #48: audit allowlist renewal, merged 23:34. Publish green, deployed to dev as 0.40.0 at 23:37 (no settle for this repo). `@dependabot rebase` asked on routing-proxy #46.
- ins-administration #37: Dependabot has not rebased it yet (last commit 10:36); still red on the old head.
- Waiting, green, one merge per run: plants-prototype #49 (renewal) first, then animals-frontend #594, defra-id-stub #61, idm-stub #16, ins-frontend #185, plants-frontend #236, plants-backend #40.

</details>

<details>
<summary>cross-repo-sets, Mon 23:42</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 00:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 00:33</summary>

- plants-prototype #49: audit allowlist renewal, merged 00:34 (merge commit). Publish green, deployed to dev as 0.34.0 at 00:38 (no settle for this repo). All four renewals are now on main.
- routing-proxy #49 replaces #46 (closed by Dependabot): a new patch-and-minor group of 5, CI running.
- ins-administration #37: still not rebased by Dependabot (last commit 28 December 10:36), so still red on the old head.
- Waiting, green, one merge per run: animals-frontend #594, defra-id-stub #61, idm-stub #16, ins-frontend #185, plants-frontend #236, plants-backend #40.

</details>

<details>
<summary>cross-repo-sets, Tue 00:43</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 01:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 01:33</summary>

- animals-frontend #594: audit-ci 8.1.0, lint-staged 17.7.1, ci-is-enough, merged 01:34. Publish green, deployed to dev as 0.421.0 at 01:37, settled 01:58.
- ins-administration #37 (audit-ci 8.1.0, vite 8.4.5): Dependabot never rebased it, so the branch was updated with main at 01:51; CI running on main's renewed allowlist.
- Waiting, green, one merge per run: defra-id-stub #61, idm-stub #16, ins-frontend #185, plants-frontend #236, plants-backend #40, routing-proxy #49.

</details>

<details>
<summary>cross-repo-sets, Tue 01:58</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 02:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 02:33</summary>

- defra-id-stub #61: @aws-sdk/client-s3 3.1194.0, audit-ci 8.1.0, cssnano 10.2.0, webpack 5.114.1, ci-is-enough, merged 02:34. Publish green, deployed to dev as 0.46.0 at 02:36, settled 02:57.
- ins-administration #37 is green after the update with main.
- Waiting, green, one merge per run: idm-stub #16, ins-frontend #185, plants-frontend #236, plants-backend #40, routing-proxy #49, ins-administration #37.

</details>

<details>
<summary>cross-repo-sets, Tue 02:57</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 03:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 03:33</summary>

- ins-frontend #185: @hapi/hapi 21.4.15, @hapi/wreck 18.1.4, audit-ci 8.1.0, webpack 5.114.2, ci-is-enough, merged 03:34. Publish green, deployed to dev as 0.127.0 at 03:36, settled 03:56.
- Waiting, green, one merge per run: idm-stub #16, plants-frontend #236, plants-backend #40, routing-proxy #49, ins-administration #37.

</details>

<details>
<summary>cross-repo-sets, Tue 03:57</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 04:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 04:33</summary>

- plants-frontend #236: audit-ci 8.1.0, ci-is-enough, merged 04:34. Publish green, deployed to dev as 0.156.0 at 04:37, settled 04:57.
- Waiting, green, one merge per run: idm-stub #16, plants-backend #40, routing-proxy #49, ins-administration #37.

</details>

<details>
<summary>cross-repo-sets, Tue 04:57</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 05:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Tue 05:33</summary>

- plants-backend #40: springdoc-openapi-starter-webmvc-ui 2.10.3, awssdk cognitoidentity and sts 2.61.7, ci-is-enough, merged 05:34. Publish green, deployed to dev as 0.30.0 at 05:38, settled 05:59.
- Waiting, green, for the next window (under 80 minutes left now): idm-stub #16, routing-proxy #49, ins-administration #37.

</details>

<details>
<summary>cross-repo-sets, Tue 05:59</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Tue 06:31</summary>

- No change: the same six drafts; vite 8.4.5 still declares sass ^1.70.0. Nothing to merge or start (under 80 minutes left).

</details>

<details>
<summary>deps-fix, Tue 06:33</summary>

- No merge: under 80 minutes left, and every green pull request left is in a repo that deploys. No new Dependabot pull requests.
- Waiting, green, for the next window: idm-stub #16, routing-proxy #49, ins-administration #37.

</details>

<details>
<summary>cross-repo-sets, Tue 06:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

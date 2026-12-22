# Nightly digest, 22 December 2026

Window: Monday 21:00 to Tuesday 07:00. Ran at 07:43: the 07:13 firing waited for the work jobs' runs to end.

## Needs you (8)

- auth #9: mockserver-client-java 6.1.0 to 7.6.0, draft. Decide the evidence row on `verify(never())` and `once()` after MockServer's event log evicts entries. https://github.com/DEFRA/trade-imports-auth/pull/9
- ins-tests `main`: "Scheduled Security Scans" is red, broken, first failing job "security-scans / Scan (security:active)". Parked by a person on 21 December. Decide when to take up the ZAP scan. https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/50940640250
- stub `main`: "Dependabot Updates" is red, broken, first failing job "Dependabot". Decide whether to take the update by hand. https://github.com/DEFRA/trade-imports-stub/actions/runs/50481974878
- reference-data `main`: "Dependabot Updates" is red, broken, first failing job "Dependabot". Decide whether to take the update by hand. https://github.com/DEFRA/trade-imports-reference-data/actions/runs/50954290967
- Alerts with a fix, open more than 7 days, with no pull request. Parked by a person on 21 December. Dependabot raised no pull request: take the fix by hand, or say why not.
  - animals-frontend: https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55 /61
  - defra-id-stub: https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155 /159
  - ins-administration: https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20 /23 /29
  - ins-frontend: https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66 /71 /79
  - plants-frontend: https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38 /44
  - plants-prototype: https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37 /41 /47
  - routing-proxy: https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20 /23 /29
  - reference-data: https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/2 /3 /5
  - stub: https://github.com/DEFRA/trade-imports-stub/security/dependabot/2 /3 /5
- The cross-repo-sets skill's lockfile command (`tim npm exec --repo <repo> -- exec --yes --package npm@<npm> -- npm install`) runs the inner npm in the workspace root and fails. Decide who fixes the skill or `tim npm exec`.
- This Mac runs Node 24.22.1, below every repo's `engines.node` of 26.15.1 or later. Decide whether to install Node 26.15.1 on it.
- The work-job crons expire around 28 December. Run `/nightly-start` before then.

## Merged (17)

- idm-stub #7: hapi, inert, ioredis, jose, oidc-provider, sass, ci-is-enough, merged 22:33, deployed to dev 0.6.0. https://github.com/DEFRA/trade-imports-idm-stub/pull/7
- ins-tests #224: prettier 3.10.3, tsx 4.23.16, ci-is-enough (does not deploy). https://github.com/DEFRA/trade-imports-ins-tests/pull/224
- performance-tests #73: prettier 3.10.3, ci-is-enough (does not deploy). https://github.com/DEFRA/trade-imports-performance-tests/pull/73
- workspace #484: @types/node 26.6.12, acorn 8.19.2, prettier 3.10.3 in tim, ci-is-enough. https://github.com/DEFRA/trade-imports-workspace/pull/484
- workspace #483: eslint 10.17.0 in tim, ci-is-enough. https://github.com/DEFRA/trade-imports-workspace/pull/483
- ins-frontend #165: parse5 audit allowlist entry to 28 December, merged 23:23, deployed to dev. https://github.com/DEFRA/trade-imports-ins-frontend/pull/165
- performance-tests #74: npm 11.21.3, Node set, merged 23:33 (does not deploy). https://github.com/DEFRA/trade-imports-performance-tests/pull/74
- ins-frontend #164: npm 11.21.3, Node set, merged 23:50, deployed to dev 0.118.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/164
- animals-frontend #577: npm 11.21.3, Node set, merged 00:16, deployed to dev 0.412.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/577
- plants-frontend #221: npm 11.21.3, Node set, merged 00:46, deployed to dev 0.148.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/221
- routing-proxy #38: parse5 audit allowlist entry to 28 December, merged 01:13, deployed to dev. https://github.com/DEFRA/trade-imports-routing-proxy/pull/38
- ins-administration #30: parse5 audit allowlist entry to 28 December, merged 01:21, deployed to dev 0.23.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/30
- idm-stub #6: eslint 10.17.0, neostandard 0.14.2, ci-is-enough, merged 01:45, deployed to dev 0.7.0. https://github.com/DEFRA/trade-imports-idm-stub/pull/6
- reference-data #61: awssdk cognitoidentity and sts 2.61.1, ci-is-enough, merged 02:28, deployed to dev 0.42.0. https://github.com/DEFRA/trade-imports-reference-data/pull/61
- plants-backend #38: springdoc 2.10.2 and awssdk 2.61.3, ci-is-enough, merged 03:28, deployed to dev 0.28.0. https://github.com/DEFRA/trade-imports-plants-backend/pull/38
- plants-frontend #217: eslint 10.17.0, ci-is-enough, merged 04:28, deployed to dev 0.149.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/217
- defra-id-stub #51: eslint 10.17.0, ci-is-enough, merged 05:28, deployed to dev 0.40.0. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/51

## Waiting

- Green, ready to merge for the deps-fix job in tonight's window, one at a time in the repos that deploy:
  - animals-frontend #578 https://github.com/DEFRA/trade-imports-animals-frontend/pull/578 and #572 https://github.com/DEFRA/trade-imports-animals-frontend/pull/572
  - animals-backend #170 https://github.com/DEFRA/trade-imports-animals-backend/pull/170
  - defra-id-stub #53 https://github.com/DEFRA/trade-imports-defra-id-stub/pull/53
  - dynamics-gateway #54 https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/54
  - address-book #47 https://github.com/DEFRA/trade-imports-address-book/pull/47
  - ins-frontend #163 https://github.com/DEFRA/trade-imports-ins-frontend/pull/163 and #160 https://github.com/DEFRA/trade-imports-ins-frontend/pull/160
  - routing-proxy #37 https://github.com/DEFRA/trade-imports-routing-proxy/pull/37 and #36 https://github.com/DEFRA/trade-imports-routing-proxy/pull/36
  - ins-backend #54 https://github.com/DEFRA/trade-imports-ins-backend/pull/54
  - ins-administration #29 https://github.com/DEFRA/trade-imports-ins-administration/pull/29 and #27 https://github.com/DEFRA/trade-imports-ins-administration/pull/27
  - plants-frontend #222 https://github.com/DEFRA/trade-imports-plants-frontend/pull/222
- ins-tests #218: security update, green, inside the npm cooldown until 25 December. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- auth #8: Dependabot's mockserver-client-java 9.4.1, red on "Run Pull Request Checks". The changelog-driven job's #9 moves the same package, and Dependabot closes #8 once that merges. https://github.com/DEFRA/trade-imports-auth/pull/8
- Holds:
  - stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy: clashes with stylelint-config-gds.
  - typescript 7.x in ins-tests: clashes with typescript-eslint.
  - springdoc-openapi-starter-webmvc-ui 3.x in 8 Java repos: clashes with spring-boot-starter-parent.
  - spring-boot-starter-parent 4.x in 8 Java repos: waits on EUDPA-852.
  - spring-cloud-starter-openfeign 5.x in auth, ins-backend, plants-backend, reference-data, stub: clashes with spring-boot-starter-parent.
  - spring-cloud-dependencies 2025.1 to 2026.x in animals-backend: clashes with spring-boot-starter-parent.
  - spring-cloud-aws-dependencies 4.x in ins-backend: clashes with spring-boot-starter-parent.
  - spring-cloud-aws-starter-sqs 4.x in dynamics-gateway: clashes with spring-boot-starter-parent.
- Playwright set: 1.66.1 (and @playwright/cli 0.1.27) in tim, animals-frontend, ins-frontend, ins-tests, plants-frontend, inside the cooldown until 24 December. The cross-repo-sets job then moves it.
- Audit allowlist entries:
  - GHSA-wp8c-jm64-5g84 in ins-frontend, routing-proxy and ins-administration, expires 28 December, owner Sam Farrington. Fix blocked upstream: cheerio pins parse5 ^7.3.0. deps-fix renews it while the fix cannot be taken.
  - GHSA-4528-x5fx-h6hg in routing-proxy, expires 25 January 2027, owner Sam Farrington.
- No red `main` build is a rerun. Alerts are counted below.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 2 | 0 | 45 days |
| defra-id-stub | 0 | 0 | 2 | 0 | 33 days |
| idm-stub | 0 | 0 | 2 | 1 | 5 days |
| ins-administration | 0 | 0 | 3 | 0 | 20 days |
| ins-frontend | 0 | 0 | 3 | 0 | 46 days |
| ins-tests | 0 | 0 | 2 | 1 | 41 days |
| plants-frontend | 0 | 0 | 2 | 0 | 47 days |
| plants-prototype | 0 | 0 | 3 | 0 | 33 days |
| reference-data | 0 | 0 | 4 | 0 | 188 days |
| routing-proxy | 0 | 2 | 3 | 1 | 39 days |
| stub | 0 | 0 | 4 | 0 | 188 days |

No open alerts: address-book, animals-backend, auth, dynamics-gateway, ins-backend, performance-tests, plants-backend, schemas, workspace.

## Drift

### Available, not taken yet

| Package | Version | Repos | Why not yet |
|---|---|---|---|
| @aws-sdk/client-s3 | 3.1190.0 | defra-id-stub | Pull request open: #53 |
| @aws-sdk/client-sqs | 3.1190.0 | ins-tests | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| @hapi/crumb | 9.1.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Inside the 7-day npm cooldown: 9.1.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @hapi/hapi | 21.4.15 | 7 repos | Inside the 7-day npm cooldown: 21.4.15 is installable from 28 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @hapi/wreck | 18.1.4 | animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 18.1.4 is installable from 28 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @lhci/cli | 0.18.0 | animals-frontend, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 0.18.0 is installable from 24 December 2026. It is then for the changelog-driven job. |
| @ministryofjustice/frontend | 13.0.1 | ins-frontend, plants-frontend | Pull request open: ins-frontend #163, plants-frontend #222 |
| @ministryofjustice/frontend | 13.1.0 | animals-frontend | Inside the 7-day npm cooldown: 13.1.0 is installable from 24 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @playwright/cli | 0.1.27 | ins-tests | Inside the 7-day npm cooldown: 0.1.27 is installable from 24 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once. |
| @playwright/test | 1.66.1 | tim, animals-frontend, ins-frontend, ins-tests, plants-frontend | Inside the 7-day npm cooldown: 1.66.1 is installable from 24 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once. |
| audit-ci | 8.1.0 | 11 repos | Inside the 7-day npm cooldown: 8.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| browserstack-node-sdk | 1.81.8 | ins-tests | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| cssnano | 10.1.1 | ins-frontend, plants-frontend | Pull request open: ins-frontend #163, plants-frontend #222 |
| cssnano | 10.2.0 | animals-frontend, defra-id-stub, ins-administration, routing-proxy | Inside the 7-day npm cooldown: 10.2.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| eslint | 10.17.0 | animals-frontend, ins-administration, ins-frontend, routing-proxy | Pull request open: animals-frontend #572, ins-administration #27, ins-frontend #160, routing-proxy #36 |
| global-agent | 4.1.10 | animals-frontend, defra-id-stub, ins-administration, plants-frontend | Pull request open: animals-frontend #578, defra-id-stub #53, ins-administration #29, plants-frontend #222 |
| ioredis | 6.2.0 | animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend | Pull request open: animals-frontend #578, defra-id-stub #53, ins-administration #29, ins-frontend #163, plants-frontend #222 |
| ioredis | 6.2.0 | idm-stub | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| js-yaml | 5.6.1 | tim | Inside the 7-day npm cooldown: 5.6.1 is installable from 26 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| jscpd | 5.4.4 | tim | Inside the 7-day npm cooldown: 5.4.4 is installable from 24 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| jsdom | 31.3.0 | animals-frontend, plants-frontend | Pull request open: animals-frontend #578, plants-frontend #222 |
| lint-staged | 17.7.1 | animals-frontend, ins-tests | Inside the 7-day npm cooldown: 17.7.1 is installable from 27 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| mongodb | 8.0.0 | animals-frontend, ins-tests | Inside the 7-day npm cooldown: 7.10.1 is installable from 23 December 2026. It is then for the changelog-driven job. |
| npm | 12.2.3 | animals-frontend, ins-frontend, performance-tests, plants-frontend | It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it. |
| oidc-provider | 9.16.2 | idm-stub | Inside the 7-day npm cooldown: 9.16.2 is installable from 26 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| playwright | 1.66.1 | tim | Inside the 7-day npm cooldown: 1.66.1 is installable from 24 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once. |
| prettier | 3.10.3 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Pull request open: animals-frontend #578, ins-administration #29, ins-frontend #163, plants-frontend #222, routing-proxy #37 |
| puppeteer | 26.1.0 | ins-frontend, plants-frontend | Pull request open: ins-frontend #163, plants-frontend #222 |
| puppeteer | 26.3.0 | animals-frontend | Inside the 7-day npm cooldown: 26.2.0 is installable from 22 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| sass | 2.3.0 | animals-frontend, defra-id-stub, idm-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 2.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| sass-embedded | 2.3.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Inside the 7-day npm cooldown: 2.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| sass-loader | 17.2.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 17.2.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| stylelint | 18.2.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Held at 18.x since 19 November 2026, as it clashes with stylelint-config-gds. |
| testcontainers | 12.2.3 | animals-frontend, defra-id-stub, plants-frontend | Pull request open: animals-frontend #578, defra-id-stub #53, plants-frontend #222 |
| testcontainers | 12.2.3 | idm-stub | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| typescript | 7.1.2 | ins-tests | Held at 7.x since 19 November 2026, as it clashes with typescript-eslint. |
| typescript-eslint | 8.76.0 | ins-tests | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| vite | 8.4.3 | ins-administration, routing-proxy | Pull request open: ins-administration #29, routing-proxy #37 |
| webpack | 5.114.2 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 5.114.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack-assets-manifest | 6.5.7 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 6.5.7 is installable from 23 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |

### Worth flagging

Nothing.

Behind in 11 repos: 33 major, 43 minor, 44 patch.

### Node

- Every repo and tim: Node 26.15.1, image 3.2.13 where a repo has one, npm 11.21.3 where `packageManager` names it. Up to date.
- Target: 3.2.12-node26.14.0 (Node 26.14.0, npm 11.21.3). Every repo already runs newer, so none moves to it.
- Security release: none. Major: none.

## Job runs (21)

<details>
<summary>deps-fix, Mon 22:27</summary>

- The work-job crons had dropped out of the session and were registered again at 22:06, so no job ran between 21:00 and 22:27.
- Merged idm-stub #7, ins-tests #224, performance-tests #73, workspace #484 and #483 (see Merged).
- ins-tests #218: security update, waiting: the release it moves to is inside the 7-day npm cooldown until 25 December.
- auth #8: mockserver-client-java 6.1.0 to 9.4.1, a major, left for changelog-driven.
- Waiting, green, for the next firing (one merge at a time in the repos that deploy): animals-frontend #574 and #572, animals-backend #170, reference-data #61, defra-id-stub #52 and #51, idm-stub #6, dynamics-gateway #54, address-book #47, ins-frontend #163 and #160, routing-proxy #37 and #36, ins-backend #54, ins-administration #29 and #27, plants-frontend #220 and #217, plants-backend #38.
- Allowlist entries: one, in routing-proxy, expires 25 January 2027. Nothing to take or renew. tim's allowlist is empty.
- Alerts with no pull request: no lockfile refresh. A person parked these on 21 December.
- Hold re-checks: nothing new to try. stylelint is still 18.2.0 and stylelint-config-gds 3.0.0. typescript 7.1.2 opens from the cooldown on 24 December. typescript-eslint 8.77.0 came out today. The Spring holds wait on EUDPA-852.
- No fixers were needed: every queued pull request was green. No checkout was switched.

</details>

<details>
<summary>changelog-driven, Mon 23:02</summary>

- auth #9: mockserver-client-java 6.1.0 to 7.6.0, still a draft. A person decides the evidence row on `verify(never())` and `once()` after MockServer's event log evicts entries.
- auth #8: Dependabot's mockserver-client-java 9.4.1, left open: #9's run covers the package in auth.
- No upgrade started. govuk-frontend is not behind. audit-ci 8, sass 2, sass-embedded 2 and @lhci/cli 0.18 have no release past the 7-day cooldown yet. Every other Maven major is inside a hold that waits on EUDPA-852.

</details>

<details>
<summary>cross-repo-sets, Mon 23:03</summary>

- Node set, `line` move: npm 11.19.0 to 11.21.3 in animals-frontend, ins-frontend, plants-frontend and performance-tests, on chore/EUDPA-802-npm-11.21.3. Each repo kept its own Node 26.15.1 and image 3.2.13, as its `to` gave. Nothing moved down to the stale set target 3.2.12-node26.14.0. Only `packageManager` changed, and the lockfiles came out unchanged.
- Move merged in all four, every pull request green at once: performance-tests #74, ins-frontend #164, animals-frontend #577, plants-frontend #221 (see Merged).
- A new high advisory, GHSA-wp8c-jm64-5g84 (parse5), turned the Security audit red on main in ins-frontend, routing-proxy and ins-administration. Their CI audit passed at 17:53 on 21 December. cheerio 1.2.0, the newest release, pins parse5 ^7.3.0, so no repo can take the fix. Each got a 7-day allowlist entry, owned by Sam Farrington, expiring 28 December: ins-frontend #165, routing-proxy #38, ins-administration #30 (see Merged). deps-fix renews these while cheerio still pins parse5 7.
- Playwright: 1.66.1 and @playwright/cli 0.1.27 are inside the 7-day cooldown. No move.
- The skill's lockfile command (`tim npm exec --repo <repo> -- exec --yes --package npm@<npm> -- npm install`) runs the inner npm in the workspace root and fails with ENOENT on package.json. I ran it with `npm --prefix repos/<repo> install` as the inner command instead. The skill or `tim npm exec` needs fixing.
- This Mac runs Node 24.22.1, below every repo's `engines.node` of 26.15.1 or later. Installs only warn, but the session isn't running the Node the repos ask for.
- Checkouts put back: the three frontends on chore/EUDPA-802-frontend-overrides, and performance-tests, routing-proxy and ins-administration on main. The run's local branches are deleted.

</details>

<details>
<summary>deps-fix, Tue 01:44</summary>

- Merged idm-stub #6 (see Merged).
- plants-frontend #222: Dependabot's new patch-and-minor group, replacing #220. Red: `npm ci` hit a network reset (ECONNRESET) on the runner, with no code to fix, so the failed job was rerun once. Waiting.
- animals-frontend #578: Dependabot's new patch-and-minor group, replacing #574, green. Waiting.
- ins-tests #218: security update, still inside the cooldown until 25 December. auth #8: left for changelog-driven.
- Allowlists, alerts and holds: no change since the 22:27 run.

</details>

<details>
<summary>changelog-driven, Tue 01:49</summary>

- No change since the 23:02 run. auth #9 is still a draft for a person. No upgrade started: no candidate major has cleared the cooldown, and govuk-frontend is not behind.

</details>

<details>
<summary>cross-repo-sets, Tue 01:49</summary>

- Node set: no repo behind after the npm 11.21.3 move, and no Node security release waiting. Playwright 1.66.1 is still inside the cooldown. No move.

</details>

<details>
<summary>deps-fix, Tue 02:27</summary>

- Merged reference-data #61 (see Merged), settled.
- plants-frontend #222: green after the rerun. Waiting.
- ins-tests #218 is still in the cooldown, and auth #8 is left for changelog-driven. Allowlists, alerts and holds: no change.

</details>

<details>
<summary>changelog-driven, Tue 02:57</summary>

- No change: auth #9 is still a draft for a person, no new Dependabot pull request has come in, and no candidate major has cleared the cooldown.

</details>

<details>
<summary>cross-repo-sets, Tue 02:57</summary>

- No move: no repo is behind on the Node set, and Playwright 1.66.1 and @playwright/cli 0.1.27 are still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 03:27</summary>

- Merged plants-backend #38 (see Merged), settled.
- No new pull requests. ins-tests #218 is still in the cooldown, and auth #8 is left for changelog-driven.

</details>

<details>
<summary>changelog-driven, Tue 03:57</summary>

- No change: auth #9 is still a draft for a person, no new Dependabot pull request has come in, and no candidate major has cleared the cooldown.

</details>

<details>
<summary>cross-repo-sets, Tue 03:57</summary>

- No move: no repo is behind on the Node set, and Playwright is still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 04:27</summary>

- Merged plants-frontend #217 (see Merged), settled.
- No new pull requests. ins-tests #218 is still in the cooldown, and auth #8 is left for changelog-driven.

</details>

<details>
<summary>changelog-driven, Tue 04:56</summary>

- No change: auth #9 is still a draft for a person, no new Dependabot pull request has come in, and no candidate major has cleared the cooldown.

</details>

<details>
<summary>cross-repo-sets, Tue 04:56</summary>

- No move: no repo is behind on the Node set, and Playwright is still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 05:27</summary>

- Merged defra-id-stub #51 (see Merged), settled.
- This is the window's last merge in the repos that deploy: after it, less than 80 minutes are left before 07:00. 14 green pull requests wait for tonight's window.
- No new pull requests. ins-tests #218 is still in the cooldown, and auth #8 is left for changelog-driven.

</details>

<details>
<summary>changelog-driven, Tue 05:56</summary>

- No change: auth #9 is still a draft for a person, and no candidate major has cleared the cooldown. Dependabot's new defra-id-stub #53 is a patch-and-minor group, so it is deps-fix's.

</details>

<details>
<summary>cross-repo-sets, Tue 05:56</summary>

- No move: no repo is behind on the Node set, and Playwright is still inside the cooldown.

</details>

<details>
<summary>deps-fix, Tue 06:27</summary>

- No merge: 32 minutes were left, short of the 80-minute margin a merge in a repo that deploys needs. The only pull request in a repo that does not deploy, ins-tests #218, is still in the cooldown until 25 December.
- Waiting for tonight's window: the 14 green pull requests the 05:27 run lists, and Dependabot's new defra-id-stub #53 (patch-and-minor group), whose checks this run did not read.

</details>

<details>
<summary>changelog-driven, Tue 06:42</summary>

- No change: auth #9 is still a draft for a person, and no candidate major has cleared the cooldown. 17 minutes were left, too few to start an upgrade.

</details>

<details>
<summary>cross-repo-sets, Tue 06:51</summary>

- No move: 8 minutes were left, too few to start one. The 05:56 run found no repo behind on the Node set and Playwright still inside the cooldown.

</details>

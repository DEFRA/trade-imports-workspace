# Nightly digest, 23 December 2026

Window: Tuesday 21:00 to Wednesday 07:00. Ran late, at 08:19 and published in the evening: the 07:13 firing was missed, because the digest's cron had dropped out of the session. /nightly-start registered it again at 08:17.

## Needs you (11)

- tim: audit-ci 8 is parked in 10 repos. Its CLI takes settings only from the config file, and tim's audit baseline (`runAuditCi` in tim/src/npm-upgrade/audit.js) passes `--report-type full --output-format json`, which 8 refuses. Decide: change tim to pass those settings through a config file, then remove the audit-ci entry from `parked` in the changelog-driven state so the next run takes it.
- prototype: audit-ci cannot be adopted with a green audit, because of findings bundled inside govuk-prototype-kit's newest release that no bump reaches. Until audit-ci is in, the changelog-driven job cannot upgrade anything there (elkjs is parked, and #12, #11, #9, #7 and #6 wait). The adoption is saved as a patch. Decide: allowlist those findings for 7 days at a time until a kit release fixes them, or wait for one.
- ins-tests `main`: Publish failed at 21:30 on the merge of #225, because #226 merged 49 seconds before it and took the same image tag. Fixed by the next merge (#229, Wednesday 21:34). Decide: have the deps-fix job wait for ins-tests' Publish run between merges there. https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/51174852121
- ins-tests `main`: Scheduled Security Scans red, job "ZAP" (parked by you on 21 December). https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/51214155850
- Dependabot Updates red on `main` in ins-frontend, ins-administration and routing-proxy: a security update Dependabot cannot make, because an upstream package pins the old range. An audit allowlist entry covers it until 29 December. https://github.com/DEFRA/trade-imports-ins-frontend/actions/runs/51237936545 https://github.com/DEFRA/trade-imports-ins-administration/actions/runs/51247284057 https://github.com/DEFRA/trade-imports-routing-proxy/actions/runs/51256512006
- Alerts with a fix, open more than 7 days, with no pull request (parked by you on 21 December). Take the fix by hand, or say why not.
  - animals-frontend: https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55 /61
  - defra-id-stub: https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155 /159
  - ins-administration: https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20 /23 /29
  - ins-frontend: https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66 /71 /79
  - plants-frontend: https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38 /44
  - plants-prototype: https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37 /41 /47
  - routing-proxy: https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20 /23 /29
  - prototype: 10 alerts, with Dependabot security updates off there. https://github.com/DEFRA/trade-imports-prototype/security/dependabot
- auth #9: mockserver-client-java 7.6.0, a draft (parked by you on 21 December). https://github.com/DEFRA/trade-imports-auth/pull/9
- workspace #491 (the pre-push Sonar gate fix): green, waiting for your go to merge. https://github.com/DEFRA/trade-imports-workspace/pull/491
- The cross-repo-sets skill's lockfile command (`tim npm exec --repo <repo> -- exec --yes --package npm@<npm> -- npm install`) still runs the inner npm in the workspace root and fails. Decide who fixes the skill or `tim npm exec`.
- The always-on Mac had no Node 26.15.1, the version .nvmrc pins. Installed since, on Wednesday.
- Run `/nightly-start` again before 30 December 2026, when the crons expire.

## Merged (14)

- ins-tests #226: @aws-sdk/client-sqs 3.1190.0, browserstack-node-sdk 1.81.8, ci-is-enough, merged 21:29 (does not deploy). https://github.com/DEFRA/trade-imports-ins-tests/pull/226
- ins-tests #225: typescript-eslint 8.76.0, ci-is-enough, merged 21:30; its Publish run failed (see Needs you). https://github.com/DEFRA/trade-imports-ins-tests/pull/225
- routing-proxy #36: eslint 10.17.0, ci-is-enough, merged 21:30, deployed to dev as 0.34.0. https://github.com/DEFRA/trade-imports-routing-proxy/pull/36
- prototype #10: multer 2.5.0, ci-is-enough, merged 21:41 (does not deploy). https://github.com/DEFRA/trade-imports-prototype/pull/10
- prototype #1: prettier 3.10.2, ci-is-enough, merged 21:50 (does not deploy). https://github.com/DEFRA/trade-imports-prototype/pull/1
- prototype #2: govuk-prototype-kit 14.0.6, ci-is-enough, lockfile fixed, merged 22:00 (does not deploy). https://github.com/DEFRA/trade-imports-prototype/pull/2
- routing-proxy #40: audit allowlist entries, merged 22:40, deployed to dev as 0.35.0. https://github.com/DEFRA/trade-imports-routing-proxy/pull/40
- ins-frontend #167: audit allowlist entries, merged 23:28, deployed to dev as 0.119.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/167
- ins-administration #31: audit allowlist entries, merged 00:28, deployed to dev as 0.24.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/31
- plants-prototype #47: audit allowlist entries, merged 01:28, deployed to dev as 0.32.0. https://github.com/DEFRA/trade-imports-plants-prototype/pull/47
- animals-frontend #572: eslint 10.17.0, ci-is-enough, merged 02:28, deployed to dev as 0.413.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/572
- ins-frontend #160: eslint 10.17.0, ci-is-enough, merged 03:28, deployed to dev as 0.120.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/160
- ins-administration #27: eslint 10.17.0, ci-is-enough, merged 04:28, deployed to dev as 0.25.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/27
- routing-proxy #37: patch-and-minor group, ci-is-enough, merged 05:28, deployed to dev as 0.36.0. https://github.com/DEFRA/trade-imports-routing-proxy/pull/37

## Waiting

- Green, ready for the deps-fix job, one merge at a time in the repos that deploy: animals-frontend #578, animals-backend #172, defra-id-stub #53, idm-stub #10, dynamics-gateway #55, address-book #47, ins-frontend #163, routing-proxy #39, ins-backend #54, ins-administration #29, plants-frontend #222.
- ins-tests #218: security update, inside the cooldown until 25 December. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- auth #8: mockserver-client-java 9.4.1, red, changelog-driven; it waits on #9. https://github.com/DEFRA/trade-imports-auth/pull/8
- prototype #12 js-yaml 5, #11 archiver 8, #9 markdown-it 15, #7 http-proxy-middleware 4 and #6 elkjs 0.12: changelog-driven, waiting on the audit-ci decision. #8 @playwright/test 1.66.0 is a Playwright set member, left for the cross-repo-sets job.
- Playwright: every repo is on 1.66.0. 1.66.1 installs on 24 December at 23:42 UTC, for the cross-repo-sets job.
- plants-prototype npm 11.19.0 to 11.21.3: comes with its next upstream sync.
- Holds: stylelint 18.x in animals-frontend, ins-administration, ins-frontend, plants-frontend and routing-proxy (clashes with stylelint-config-gds); typescript 7.x in ins-tests (clashes with typescript-eslint); spring-boot-starter-parent 4.x in the 8 Java services; springdoc-openapi-starter-webmvc-ui 3.x in the 8 Java services, spring-cloud-starter-openfeign 5.x in 5 of them, spring-cloud-dependencies 2025.1+ in animals-backend, spring-cloud-aws-dependencies 4.x in ins-backend and spring-cloud-aws-starter-sqs 4.x in dynamics-gateway, all clashing with spring-boot-starter-parent.
- Audit allowlist entries, owner Sam Farrington, each blocked by an upstream package's pinned range and renewed 7 days at a time while it is: ins-administration, ins-frontend and routing-proxy until 28 and 29 December; plants-prototype until 29 December; routing-proxy also until 25 January 2027.
- stub and reference-data: their alerts are all closed, but Dependabot Updates has not run on `main` since, so it still shows the red runs from 19 and 22 December.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| prototype | 0 | 11 | 7 | 0 | 12 days |
| routing-proxy | 0 | 3 | 6 | 1 | 41 days |
| ins-frontend | 0 | 1 | 5 | 0 | 47 days |
| ins-administration | 0 | 1 | 5 | 0 | 22 days |
| plants-prototype | 0 | 0 | 3 | 0 | 35 days |
| idm-stub | 0 | 0 | 2 | 1 | 7 days |
| ins-tests | 0 | 0 | 2 | 1 | 43 days |
| animals-frontend | 0 | 0 | 2 | 0 | 47 days |
| defra-id-stub | 0 | 0 | 2 | 0 | 35 days |
| plants-frontend | 0 | 0 | 2 | 0 | 49 days |

No open alerts: address-book, animals-backend, auth, dynamics-gateway, ins-backend, performance-tests, plants-backend, reference-data, schemas, stub and the workspace.

## Drift

Behind in 11 repos: 33 major, 39 minor, 43 patch. Worth flagging: nothing. Every minor and patch past the cooldown is in an open patch-and-minor pull request, or due to Dependabot within its 3-day allowance. The rest are inside the 7-day npm cooldown, held (stylelint 18, typescript 7) or parked (audit-ci 8).

Node: every repo is on Node 26.15.1 with base image 3.2.13. Only plants-prototype is behind, on npm, and takes it from its next upstream sync. No security release, no new major.

## Job runs (30)

<details>
<summary>deps-fix, Tue 21:27 to Wed 06:27 (10 runs)</summary>

- Merged one pull request in a repo that deploys each run, with Publish, deployment and settle waits, plus the repos that do not deploy as they went green. See Merged.
- prototype #2 was red because Dependabot's lockfile left out optional platform packages; a fixer regenerated the lockfile only.
- A new upstream advisory turned the Security audit red in four repos; each got 7-day allowlist entries, merged one at a time.
- 06:27: no merge, with 32 minutes left, under the 80-minute margin.

</details>

<details>
<summary>changelog-driven, Tue 22:00 to Wed 06:43 (10 runs)</summary>

- prototype: five majors blocked on adopting audit-ci; elkjs parked.
- 01:42: audit-ci 8 parked in 10 repos after the routing-proxy canary (tim's audit baseline).
- No other major past the cooldown. auth #9 still a draft.

</details>

<details>
<summary>cross-repo-sets, Tue 22:00 to Wed 06:51 (10 runs)</summary>

- Playwright: every repo on 1.66.0; 1.66.1 still in the cooldown.
- Node: only plants-prototype's npm behind, from its upstream sync. No move started.

</details>

# Nightly digest, 24 December 2026

Window: Wednesday 21:00 to Thursday 07:00. Ran at 07:43: the 07:13 firing waited for the work jobs' runs to end.

## Needs you (13)

- animals-backend, stub, reference-data: a new alert with no fixed release, opened 23 December, so no job can take it. Decide whether the services are affected, or wait for a release. https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/2 https://github.com/DEFRA/trade-imports-stub/security/dependabot/7 https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/7
- Parked tonight: sass 2.0.0 in animals-frontend, defra-id-stub, idm-stub, ins-frontend and plants-frontend. sass-loader 17.1.1 accepts only sass 1; sass-loader 17.2.0 accepts 2 and installs from 25 December. Decide: unpark it then, taking sass-loader with it.
- Parked tonight: sass-embedded 2.0.0 in animals-frontend, ins-administration, ins-frontend, plants-frontend and routing-proxy. vite accepts only sass-embedded 1, so `npm install` refuses 2.0.0. On the canary the tests passed and the compiled CSS was byte-identical. Decide: unpark it when a vite release accepts sass-embedded 2.
- defra-id-stub #54 and routing-proxy #41: SonarSource/sonarqube-scan-action 9.0.0, a GitHub Actions major with no evidence procedure, so a person reviews and merges it. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/54 https://github.com/DEFRA/trade-imports-routing-proxy/pull/41
- tim: audit-ci 8 is parked in 10 repos until `runAuditCi` in tim/src/npm-upgrade/audit.js stops passing `--report-type` and `--output-format`, which 8 refuses. Dependabot's audit-ci 8 pull requests wait: routing-proxy #42, ins-tests #230, performance-tests #75, schemas #94, workspace #496. Decide: change tim, then unpark.
- prototype: audit-ci cannot be adopted with a green audit, because of findings bundled inside govuk-prototype-kit 14.0.6. Its majors #12, #11, #9, #7 and #6 wait on it. Decide: allowlist them 7 days at a time, or wait for a kit release.
- Dependabot Updates red on `main`: a security update Dependabot cannot make, because an upstream package pins the old range.
  - defra-id-stub (new, 23 December 21:35). https://github.com/DEFRA/trade-imports-defra-id-stub/actions/runs/51443579799
  - ins-frontend (24 December 03:33), covered by an allowlist entry until 29 December. https://github.com/DEFRA/trade-imports-ins-frontend/actions/runs/51501463358
  - stub and reference-data: still the runs from 19 and 22 December. https://github.com/DEFRA/trade-imports-stub/actions/runs/50481974878 https://github.com/DEFRA/trade-imports-reference-data/actions/runs/50954290967
- ins-tests `main`: Scheduled Security Scans red, job "ZAP" (parked by you on 21 December). https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/51478518549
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
- workspace #491 (the pre-push Sonar gate fix): green, waiting for your go. https://github.com/DEFRA/trade-imports-workspace/pull/491
- The cross-repo-sets skill's lockfile command (`tim npm exec ... -- npm install`) runs the inner npm in the workspace root. It matters from tonight, when the Playwright 1.66.1 move starts. Decide who fixes the skill or `tim npm exec`.
- Run `/nightly-start` again before 30 December 2026, when the crons expire.

## Merged (10)

- ins-tests #229: @aws-sdk/client-sqs 3.1191.0, ci-is-enough, merged 21:34 (does not deploy). Its Publish passed, so the test image also carries #225's typescript-eslint bump. https://github.com/DEFRA/trade-imports-ins-tests/pull/229
- defra-id-stub #53: patch-and-minor group, ci-is-enough, merged 21:34, deployed to dev as 0.41.0. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/53
- idm-stub #10: patch-and-minor group, ci-is-enough, merged 22:34, deployed to dev as 0.8.0. https://github.com/DEFRA/trade-imports-idm-stub/pull/10
- animals-backend #172: patch-and-minor group, ci-is-enough, merged 00:00, deployed to dev as 0.148.0. https://github.com/DEFRA/trade-imports-animals-backend/pull/172
- dynamics-gateway #55: patch-and-minor group, ci-is-enough, merged 00:33, deployed to dev as 0.45.0. https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/55
- address-book #47: patch-and-minor group, ci-is-enough, merged 01:33, deployed to dev as 0.37.0. https://github.com/DEFRA/trade-imports-address-book/pull/47
- ins-backend #54: software.amazon.awssdk:bom 2.61.3, ci-is-enough, merged 02:33, deployed to dev as 0.43.0. https://github.com/DEFRA/trade-imports-ins-backend/pull/54
- ins-frontend #163: patch-and-minor group, ci-is-enough, merged 03:33, deployed to dev as 0.121.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/163
- plants-frontend #222: patch-and-minor group, ci-is-enough, merged 04:33, deployed to dev as 0.151.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/222
- routing-proxy #39: postcss-selector-parser 7.2.1, ci-is-enough, merged 05:33, deployed to dev as 0.37.0. https://github.com/DEFRA/trade-imports-routing-proxy/pull/39

Also merged: workspace #498, the 23 December report. https://github.com/DEFRA/trade-imports-workspace/pull/498

## Waiting

- Green, for tonight's deps-fix: animals-frontend #580 and ins-administration #29. https://github.com/DEFRA/trade-imports-animals-frontend/pull/580 https://github.com/DEFRA/trade-imports-ins-administration/pull/29
- ins-tests #218: security update, inside the cooldown until 25 December. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- auth #8: mockserver-client-java 9.4.1, changelog-driven; it waits on #9.
- prototype #8 @playwright/test: a Playwright set member, for the cross-repo-sets job.
- Playwright 1.66.1 and @playwright/cli 0.1.27 install from 24 December 23:42 UTC, inside tonight's window, for the cross-repo-sets job.
- mongodb 8 and @lhci/cli 0.18: inside the cooldown, for the changelog-driven job.
- plants-prototype: npm 11.19.0 to 11.21.3 comes with its next upstream sync. It has new alerts from yesterday; if they turn its Security audit red, tonight's deps-fix writes allowlist entries for them as it did before.
- Holds: stylelint 18.x (5 repos, stylelint-config-gds); typescript 7.x (ins-tests, typescript-eslint); spring-boot-starter-parent 4.x (8 Java services); springdoc-openapi-starter-webmvc-ui 3.x (8), spring-cloud-starter-openfeign 5.x (5), spring-cloud-dependencies 2025.1+ (1), spring-cloud-aws-dependencies 4.x (1) and spring-cloud-aws-starter-sqs 4.x (1), all clashing with spring-boot-starter-parent.
- Audit allowlist entries, owner Sam Farrington, each blocked by an upstream package's pinned range and renewed 7 days at a time while it is: ins-administration, ins-frontend and routing-proxy until 28 and 29 December; plants-prototype until 29 December; routing-proxy also until 25 January 2027.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| prototype | 0 | 11 | 7 | 0 | 13 days |
| routing-proxy | 0 | 3 | 5 | 1 | 42 days |
| plants-prototype | 0 | 1 | 5 | 0 | 36 days |
| ins-frontend | 0 | 1 | 5 | 0 | 48 days |
| ins-administration | 0 | 1 | 5 | 0 | 23 days |
| animals-backend | 0 | 1 | 0 | 0 | under 1 day |
| stub | 0 | 1 | 0 | 0 | under 1 day |
| reference-data | 0 | 1 | 0 | 0 | under 1 day |
| ins-tests | 0 | 0 | 2 | 1 | 44 days |
| animals-frontend | 0 | 0 | 2 | 0 | 48 days |
| defra-id-stub | 0 | 0 | 2 | 0 | 36 days |
| plants-frontend | 0 | 0 | 2 | 0 | 50 days |
| idm-stub | 0 | 0 | 0 | 1 | 2 days |

No open alerts: address-book, auth, dynamics-gateway, ins-backend, performance-tests, plants-backend, schemas and the workspace.

## Drift

Behind: 33 major, 34 minor, 38 patch.

| Repo | Major | Minor | Patch |
|---|---|---|---|
| animals-frontend | 6 | 9 | 8 |
| ins-frontend | 5 | 7 | 4 |
| plants-frontend | 5 | 7 | 5 |
| ins-administration | 3 | 3 | 5 |
| ins-tests | 3 | 2 | 4 |
| routing-proxy | 3 | 2 | 2 |
| defra-id-stub | 2 | 4 | 4 |
| idm-stub | 2 | 0 | 2 |
| performance-tests | 2 | 0 | 0 |
| tim | 1 | 0 | 4 |
| schemas | 1 | 0 | 0 |

The majors are audit-ci 8 (parked), sass and sass-embedded 2 (parked), mongodb 8 and @lhci/cli 0.18 (cooldown), stylelint 18 and typescript 7 (held), and the prototype's five.

Node: every repo is on Node 26.15.1 with base image 3.2.13. Only plants-prototype is behind, on npm, from its upstream sync. No security release, no new major.

## Job runs (30)

<details>
<summary>deps-fix, Wed 21:33 to Thu 06:33 (10 runs)</summary>

- One merge in a repo that deploys each run, with Publish, deployment and settle waits: the 10 under Merged.
- 21:33: the four behind Java pull requests updated with main.
- 06:33: no merge, with 26 minutes left, under the 80-minute margin.

</details>

<details>
<summary>changelog-driven, Wed 21:31 to Thu 06:31 (10 runs)</summary>

- 22:31: sonarqube-scan-action 9.0.0 left for a person.
- 23:30: sass 2.0.0 and sass-embedded 2.0.0 tried on animals-frontend and parked in every repo (see Needs you). Nothing pushed.
- Every other run: nothing past the cooldown.

</details>

<details>
<summary>cross-repo-sets, Wed 21:57 to Thu 06:41 (10 runs)</summary>

- Playwright: every repo on 1.66.0; 1.66.1 installs at 23:42 UTC on 24 December.
- Node: only plants-prototype's npm behind. No move started.

</details>

# The animals Heroku prototype as it is now

Written 1 December 2026. Source: read-only clone of `defra-design/GB-notification-service` at HEAD `f256564` (27 Nov 2026, "Merge pull request #21 from nmcw-ee/prototype-updates-nov-18"), plus `gh` reads of its pull requests, Actions runs and GitHub deployment records, and the `govuk-prototype-kit@13.20.2` npm tarball. The earlier study ([../../designer-prototyping/analysis.md](../../designer-prototyping/analysis.md)) stopped at `fcf7d7f` (24 Sep 2026). This note covers what changed since and what a replacement needs. It does not repeat the earlier findings.

**Verified** means I read the file, the git history or a `gh`/npm result. **Inferred** is marked as such.

## 1. Headline

- 76 commits since `fcf7d7f` (35 on main's first-parent line). 52 are non-merge: 15 + 1 Sam's, 14 MrMister-88, 13 nmcw-ee, 9 theboypayne. The one-designer era is over: three designers now commit, and from 5 Nov most work arrives by pull request.
- The last 6 weeks (since 20 Oct) were about **two research builds** (Round 1 Germinals at `/testing4`, Round 2 Live animals at `/testing3`), **carrying their changes into Design release 2** (`/design-release-2.1`), and, on 27 Nov, a **new "Sign-in to dashboard" version at `/entry`**.
- It grew. `app/routes.js` is 15,522 lines (13,001 at `fcf7d7f`), `application.scss` 10,119 (9,666), view templates 346 `.html` (166), 592 top-level functions. Version-flag references (`is(DesignRelease2|DesignRelease21|Testing|Testing3|Testing4|Entry)(Version|SessionData)`) rose from 95 to 144 by the same regex.
- Heroku deployed every push to `main` through the GitHub integration: 95 deployment records since 3 Jun 2026, the last a success for `f256564` at 15:39:44 on 27 Nov.

## 2. Every version that exists today

Six mounts in `app/routes.js` lines 15511 to 15522, plus root, plus an unlinked concept folder. Each mount is a `createVersionMount` call (`app/lib/version-mount.js`, 376 lines) with its own URL prefix, view folder and session key.

| Index card (as named on `/index`) | URL | Views | Lib file | Tag on the card | Last changed | Status (inferred from card and history) |
|---|---|---|---|---|---|---|
| Design release 1 | `/` (start `/create-notification`) | root `app/views/*.html` | none (root router) | In design | Only index and cross-cutting edits since Sep | Frozen reference, signed-off definition the frontend builds against |
| Design release 2 | `/design-release-2.1` | `design-release-2.1/` (39) | `design-release-2.1-version.js` (42 lines) | In design | 26 Nov (`2e00b91`) | **The design mainline.** Every Testing 3 change is carried into it (`a1bad20`) |
| Sign-in to dashboard | `/entry` (start `/entry/start`) | `entry/` (45) | `entry-version.js` (52 lines) | In design | 27 Nov (`b6783d4`, 68 files, +6,286) | **Newest.** Copy of DR2 with start page, sign-in, a choose-a-type page and per-type dashboards. `shareSessionKeys: false`: shares nothing, not even the address book |
| Round 1 (Live animals) | `/testing` | `testing/` (24) | `testing-version.js` (49 lines) | Tested (green) | Only sweeps | Done. CHEDA references, IPAFFS-style dashboard |
| Round 1 (Germinals) | `/testing4` | `testing4/` (39) | `testing4-version.js` (49 lines) | Testing (yellow) | 26 Nov | **In research.** Born `testing2` on 23 Oct (`fe772a8`), renamed `testing4` on 12 Nov (`646f958`, 24 renames). Germinal dashboard and templates |
| Round 2 (Live animals) | `/testing3` | `testing3/` (39) | `testing3-version.js` (49 lines) | Testing (yellow) | 26 Nov | **In research.** Copy of DR2.1 from 3 Nov (`879b685`); live-animals dashboard is home, "What are you importing?" first, cancel-amend as a page not a modal |
| (no card) concept work | `/intro/...` | `intro/` (42 static pages) | none; `app/views/intro/routes.js` (494 lines) is never required | n/a | 5 Oct | GOV.UK "import goods" guidance pages, IPAFFS lookalikes, a checker, dashboard sketches dated 22 Jul to 7 Aug. Served by Kit auto-routing. Only `POST /intro/sign-in` is wired (redirects to `/design-release-2.1`) |

Removed since September: **Design release 2** (`/design-release-2`, views and lib deleted 6 Nov in `c229911`, -4,370 lines); its card now points at `/design-release-2.1`, so "Design release 2" on the index *is* the 2.1 code. `testing2` became `testing4`. Index blurb says "They all share one address book" (`SHARED_SESSION_KEYS` = `addressBookAddedAddresses`, `submittedNotifications`), true for every mount except `/entry`.

All state is per browser session (Kit file store under `.tmp/sessions`, 4-hour cookie). There is no server-wide data, so research participants on separate browsers cannot see each other's work.

## 3. What the last six weeks focused on

Per-commit folder counts (non-merge designer commits since 1 Oct):

| Date | Who | Commit | What | Versions touched |
|---|---|---|---|---|
| 2 Oct | theboypayne | `597c9ca` | concept work folder | intro (42) |
| 9 to 13 Oct | MrMister-88 | `085d885`, `c3ca339`, `6f992cd` | germinal changes, search box, content | DR2, DR2.1, root |
| 23 Oct | theboypayne | `fe772a8` | "testing folder for germinals user testing" | new testing2 (39 views) |
| 28 Oct | theboypayne | `ca5cf96` | germinal reference numbers | testing2 (21) |
| 3 Nov | MrMister-88 | `879b685` | Add Testing 3 (Claude Opus co-authored) | new testing3 (39) |
| 5 Nov | both | `5a64290`, `fbaf7b6`, `c6d1562`, `53415d7` | content, doc upload fix, contact address removed, file-remove confirmation page | testing2, testing3, DR2.1 |
| 6 Nov | MrMister-88 | `c229911` | dashboard changes, **DR2 deleted** | DR2, testing3 |
| 9 Nov | theboypayne | `7a85a03` | **"Urgent content updates for user testing sessions"** (transporter, upload, what-are-you-importing) | DR2.1, testing2, testing3 |
| 11 to 12 Nov | MrMister-88 | `b7880dc`, `89c26dd`, `646f958` | changes, merge repair, testing2 → testing4 | all |
| 16 to 18 Nov | Sam | PRs #8, #11, #12 | full commodity list, common-name search, shellfish and lizards (generated JSON, Playwright checks) | shared data |
| 17 to 27 Nov | nmcw-ee | PRs #9, #10, #14 to #17, #19 to #21 | identification fields per commodity (data dictionary), templates, Latin + common names, dashboard filters and status labels, simplified DR2 home, postcode lookup replacing type-ahead, germinal Number of packages, `/entry` | DR2.1, testing3, testing4, entry |
| 25 Nov | Sam | PR #18 | postcode lookup from Companies House data (`app/data/generated/postcode-addresses/`, 3,468 files, 122 MB) | shared data |

Themes, in order of weight:

1. **Live animals and germinals research rounds.** Two research builds stood up in October and November and tuned up to 26 Nov. The 9 Nov "urgent" commit says sessions were running that week (inferred: Round 2 live animals and Round 1 germinals both carry the yellow "Testing" tag, so research on them is current or next).
2. **Identification details by commodity** (`77487f3`, +1,395): fields from the Live Animals and Germinals Data Dictionary, "at least one identifier", flocks and batches. Sam's open PR #13 ("Ask for the animal identifiers each commodity needs", +456/-210, open since 18 Nov) covers the same ground and looks superseded.
3. **Commodity search** with the full list, common names and Latin names (Sam, nmcw-ee).
4. **Addresses**: GOV.UK postcode-lookup pattern for consignee, importer, destination, transporters and address book (`62fde36`, +880), backed by real Companies House postcode data.
5. **Dashboards and templates**: status filter (Draft, Amend, Submitted, Past), "needs action" filter, dates computed from today so tabs stay valid, Amend examples, five example templates, "Help with templates".
6. **Entry and navigation**: `/entry` sign-in → choose type → per-type dashboard, with wild marine fish and high-risk plants as placeholders. Added 27 Nov, the last commit. The card says "In design" (inferred: candidate for the next research round).

## 4. Who commits and how

| Login | Commits since Sep | How |
|---|---|---|
| nmcw-ee (Equal Experts) | 13 | Fork `nmcw-ee/GB-notification-service`, one branch per session (`prototype-updates-nov-NN`), PR to `defra-design/main`, **self-merged within 15 to 60 seconds**. Commit messages are full summaries with bodies, co-authored by Claude Fable 5.2 (Claude Code). Also has push rights: `b6783d4` was pushed straight to `main` (deployed 15:36:53) before PR #21 was raised at 15:38 |
| MrMister-88 (Equal Experts) | 14 | Branch `testing3-updates` in `defra-design`, PRs #2 to #7 self-merged in seconds. Terse messages ("changes", "dashbaord changes"). `879b685` co-authored by Claude Opus 5.5. Merged nmcw-ee's PR #14 |
| theboypayne | 9 | Straight to `main`, GitHub web editor or local, one-line messages |
| samfarrington / Sam Farrington | 16 | Feature branches in `defra-design`, conventional commits, Playwright tests, self-merged PRs |

No review happens: every PR is merged by its author or a co-designer within a minute. The only CI is `.github/workflows/journey-demo.yml` (Playwright walk-throughs on push to `main`, Node 24). It is advisory and red on 4 of the last 8 runs (latest `f256564`: failure). Designers use Claude Code and Cursor (`.claude/launch.json` runs `npm run dev` on port 3000; `.cursor/` gitignored).

## 5. How it was deployed

| Item | Value | Source |
|---|---|---|
| Host | Heroku app `gb-notification-service`, `https://gb-notification-service-ca0bf4d22c75.herokuapp.com/` | GitHub deployment `8113693536` payload `web_url`, status log URL `dashboard.heroku.com/apps/gb-notification-service/...` |
| Trigger | Heroku GitHub integration, auto-deploy on every push to `main`; deployment records created by the Heroku-linked GitHub user `matthewsolle` | `gh api .../deployments` (95 records, 3 Jun to 27 Nov) |
| Procfile / app.json | none | repo root |
| Start command | `npm start` = `govuk-prototype-kit start` → `runServe()`: sets `NODE_ENV=production` if unset, builds Sass, listens on `PORT` (default 3000) | `package.json`, Kit `bin/cli` lines 404 to 409 |
| `engines` | none in `package.json`, so Heroku picks its default Node. Kit 13.20.2 needs `^16 \|\| ^18 \|\| >=20`; CI uses 24 | `npm view govuk-prototype-kit@13.20.2 engines` |
| Kit and frontend | `govuk-prototype-kit` 13.20.2, `govuk-frontend` 6.3.0 (`rebrand: true`), `@ministryofjustice/frontend` ^9, `common-templates` 3.0.0, `moment` | `package.json`, `app/config.json` |
| Password | Kit env `PASSWORD` (or `PASSWORD_KEYS` naming several env vars). With `NODE_ENV=production` and `USE_AUTH` not `false`, every page redirects to `/manage-prototype/password`; with no password set it shows "Password not set". The app itself reads no env var | Kit `lib/config.js` 88 to 113, `lib/authentication.js` 46 to 60; `grep process.env app/` finds nothing |
| HTTPS | `USE_HTTPS` default true in production: `forceHttps` plus `trust proxy`, which suits Heroku's router | Kit `server.js` 37 to 41 |
| Sessions | `express-session` with a file store in `.tmp/sessions`, 4 hours. Secret is `govuk-prototype-kit-<hex of the working directory>`, so it is predictable | Kit `lib/session.js` 124 to 155 |
| Size | 122 MB of postcode JSON committed (since 25 Nov) plus 236 KB commodity JSON. Fine for a Heroku slug (500 MB) or an image | `du -sh app/data/generated/*` |

Not verified: that Heroku is offline now (I did not hit the URL), the values of `PASSWORD`/`USE_AUTH` set on Heroku, and the Heroku Node version.

## 6. Can the Kit simply be run elsewhere?

Yes, it is an ordinary Node app with no back end. I tried to install and run a scratch copy to prove it; that command was refused by the permission system, so the following is read from the Kit source and `package.json`, not run.

- **Locally:** `npm ci` then `npm run dev` (port 3000, no password, auto-reload). A designer or a researcher's laptop can run any version this way today. Screen-share research works with nothing else.
- **Another host:** needs `npm ci`, `npm start`, env `NODE_ENV=production`, `PASSWORD=<shared>` (never `USE_AUTH=false` on the internet), `PORT` from the host, a writable working directory (`.tmp/` for built assets and sessions), **one instance** (the file session store is not shared), and TLS termination that sets `X-Forwarded-Proto` (or `USE_HTTPS=false` if the platform terminates TLS and does not). Any Node PaaS or a plain container does this: the Kit's own publishing guide names several, and a 10-line Dockerfile (`node:24`, `npm ci`, `npm start`) covers container hosts.
- **On CDP:** possible but it is a new service: registration in `cdp-tf-svc-infra`, app config, a Dockerfile, a `/health` route (the Kit has none) and port 8085. The plants prototype proves a prototype can run there: `trade-imports-plants-prototype` 0.25.0 was auto-deployed to dev (public zone) on 27 Nov (`cdp-app-deployments` commit `e667787`). But that is the new-repo, new-service job the user wants to avoid.
- **Risk for any re-host (inferred):** whatever made Heroku unacceptable (an account or platform security issue, not a code one, as far as the repo shows) has to be answered by the new host. The Kit's predictable session secret and a single shared password are the Kit's own weak points; content is fictional, so impact is low, but security should be told.

## 7. What a replacement must reproduce for research to go ahead

Priority is for the next research round. P1 is a must, P2 is likely needed, P3 can wait.

| Priority | Version and URL | Pages and flows |
|---|---|---|
| P1 | Chooser `/index` | One card per version, the GOV.UK logo links back to it, so a researcher can hand out one link |
| P1 | Round 2 (Live animals) `/testing3` | Live-animals dashboard as home (tabs Submitted, Draft and Amend, Past; status and "needs action" filters; dates relative to today); Create new → What are you importing → Origin → Reason → Commodity search (full list, common + Latin names, chips) → Consignment details and gross weight → Identification details per commodity (data-dictionary fields, at least one identifier, flocks and batches) → Additional details → Arrival → Transit countries → Transporter (commercial 4-step and private, postcode lookup, summary with Change/Remove) → Upload documents (virus-check step, delete confirmation page) → Consignment addresses (postcode lookup, Remove) → CPH number → Permanent address per animal → Overview (hub) → Review → Declaration → Submitted. Also amend, cancel-amend page, copy as new, delete, make template; Templates (create, review, edit, use, delete, "Help with templates", starts empty); Address book (add by postcode, usage, edit, delete). Error states are on. Per-participant session isolation |
| P1 | Round 1 (Germinals) `/testing4` | The same journey with the germinal dashboard and templates, germinal reference numbers, Number of packages under Quantity, Overview totals in units and packages, "Create new" skipping the type question |
| P2 | Sign-in to dashboard `/entry` | Start page → Sign in (Government Gateway or One Login explainer) → choose a type (live animals, germinal products, wild marine fish, high-risk plants, Manage account) → per-type dashboard with "Change import type" and "Sign out"; placeholder dashboards for fish and plants; own address book and templates filtered by type. Newest work, so the likeliest next research subject after rounds 1 and 2 |
| P2 | Design release 2 `/design-release-2.1` | The mainline, for stakeholders and developers; same feature set as Round 2 plus the simplified category home page |
| P3 | Design release 1 `/`, Round 1 (Live animals) `/testing` | Frozen and tested; keep reachable for reference only |
| P3 | Concept pages `/intro/...` | 42 static pages; only if a session uses the GOV.UK guidance or IPAFFS-closed screens |

Shared assets any replacement needs: `app/data/*.js` example data (dashboard rows, templates, transporters, address book), `app/data/generated/commodities-*.json` and the commodity search utility, the Companies House postcode data (122 MB) and lookup, and the bespoke `application.scss` (10,119 lines, mostly `.app-*`) wherever a page's look matters to research.

Inferred implication: the cheapest route that keeps research on its dates is to run this exact Kit code somewhere approved, with a password, rather than rebuild P1 in another codebase. Rebuilding `/testing3` and `/testing4` in plants-style architecture means porting about 40 pages each, with identification, templates, address book and transporters that the plants prototype has only as fakes.

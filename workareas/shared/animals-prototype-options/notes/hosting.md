# Hosting an animals prototype now that Heroku is offline

Written 1 December 2026. Read-only investigation: nothing was pushed, committed,
deployed or written to any CDP repo. "Verified" means I read it or ran it;
"inferred" means I did not.

## The short answer

**The fastest safe route is CDP's own "Prototype" service type**, which exists
for exactly this. It wraps the GOV.UK Prototype Kit, is created from the CDP
Portal in about 10 minutes, deploys to `dev` and `ext-test`, has the Kit's
password on by default, and can get a public
`<name>.ext-test.cdp.defra.gov.uk` address on request in #cdp-support. The
existing animals Kit app (`GB-notification-service`) drops into it nearly
unchanged: same framework, same `app/` layout, every design release comes
along in one deploy. Other Defra teams already run Kit prototypes this way.

A second set inside the plants prototype (option a) costs nothing to host but
is the slowest way to get the animals designs in front of people, because the
animals pages are Kit pages, not plants-engine pages. A brand-new hapi
service like the plants prototype (option b) is slower still. Running the Kit
on a designer's laptop over a screen share (option c2) works today for
moderated sessions and needs nothing from anyone.

## What I checked

### The plants prototype is live on CDP (verified)

`gh api` on `DEFRA/cdp-app-deployments` (read only) finds it in three
environments, all in the public zone:

| File | Version | Commit | Resources |
|---|---|---|---|
| `environments/dev/public/trade-imports-plants-prototype.json` | 0.25.0 | `8c4e93b4` | 1 instance, 512 CPU, 1024 MB |
| `environments/test/public/trade-imports-plants-prototype.json` | 0.25.0 | `8c4e93b4` | same |
| `environments/ext-test/public/trade-imports-plants-prototype.json` | 0.25.0 | `8c4e93b4` | same |

All three are "Auto deployment", so a merge to the prototype's `main`
redeploys everywhere. Service code `IPF`.

Timeline, from commit history:

- 2026-09-21 10:19: `DEFRA/trade-imports-plants-prototype` created, and the
  CDP bot created its `cdp-app-config` folder 14 seconds later (`af223d24`).
  So it was made through the portal's create flow.
- 2026-09-28 11:28: first dev deploy, 0.3.0 (`f3d52808`).
- 2026-09-28 16:54: Sam added `STUB_MODE=true` and
  `SESSION_CACHE_ENGINE=memory` to `cdp-app-config` (`62041005`).
- 2026-09-29 15:39: first ext-test deploy, 0.7.0 (`a515b3dd`).
- 2026-09-29: the password gate merged (`acafd6e`,
  `src/server/prototype-password/`).
- Since then, 13 ext-test deploys, latest 0.25.0 on 2026-11-27 (`637f1c3b`).

**So plants took 8 days from repo to ext-test**, but nearly all of that was
building the stub-only runtime (`PLAN.md` increments 1 to 6), not CDP
onboarding. The CDP part was a portal create, one config PR, one secret and
a deploy.

The live config (`cdp-app-config/services/trade-imports-plants-prototype/{dev,ext-test}/…env`)
is just `SESSION_CACHE_ENGINE=memory` and `STUB_MODE=true`. The 28 September
draft in `workareas/shared/plants-prototype/cdp-app-config-draft/` matches it.

**No public address yet (verified, from this machine).** `dig +short
trade-imports-plants-prototype.ext-test.cdp.defra.gov.uk` returns nothing,
while another team's prototype, `imports-iuu-prototype.ext-test.cdp.defra.gov.uk`,
resolves to three AWS addresses. The default `*.cdp-int.defra.cloud` name is
internal only (CDP's `how-to/vanity-urls.md`). So today a research participant
outside Defra cannot reach the plants prototype either, until someone asks
#cdp-support for its vanity URL. `scripts/designer/prototype.json` still has
`"deployedUrl": null`, which agrees.

**The team already has ext-test access (verified).** Only teams with the
restricted ext-test feature can deploy there (`cdp-documentation`
`faq/ext-test.md`). The plants prototype and `trade-imports-fish-importer-fe`
are both in `environments/ext-test/public/`.

### How the plants prototype protects itself (verified)

- `src/server/prototype-password/` is the prototype's own copy of the Kit's
  password page. It is on only when the CDP secret `PROTOTYPE_PASSWORD` is
  set. It runs at `onRequest`, before routing and sign-in, so every page but
  `/health`, the password page, the favicon and the built assets is stopped.
  The cookie is an HMAC over the password id and expiry, keyed on
  `SESSION_COOKIE_PASSWORD` and the password, compared in constant time, 30
  days. That is stronger than the Kit's own (unsalted SHA-256 of the
  password, plain `===`, see `designer-prototyping/password/kit-auth.md`).
- Behind the password, sign-in is stub sign-in (`STUB_MODE=true`): anyone
  past the password is signed in.
- **Not verifiable from here:** whether `PROTOTYPE_PASSWORD` and
  `SESSION_COOKIE_PASSWORD` are actually set in dev and ext-test. Secrets live
  only in the portal. The start-up log says which ("Prototype password: on"
  versus "…is not set, so the prototype is open"). Sam's steps are in
  `designer-prototyping/password/cdp.md`. **Check this before any research
  link goes out.**
- `Dockerfile`: three stages on `defradigital/node[-development]:3.2.8-node26.13.1`,
  `curl` added for the CDP health check, port 3103 (CDP overrides to 8085).

### CDP has a prototype service type (verified)

`DEFRA/cdp-documentation` `how-to/protoypes.md` (sic) and the template
`DEFRA/cdp-node-prototype-template` (public, last pushed 2026-11-27):

- Portal: Create, then "Prototype". It makes a new `DEFRA/<name>` repo from
  the template and the CDP resources. "This will take around 10 minutes."
- Push to `main` runs `publish.yml` (`DEFRA/cdp-build-action/build@main`), then
  you deploy the version from the portal. Recommended 1 instance, 0.5 CPU,
  1 GB.
- Environments: `dev`, and `ext-test` "for testing prototypes with users
  outside Defra". A public `<name>.ext-test.cdp.defra.gov.uk` URL is a
  request in #cdp-support; CDP owns that DNS zone, so no ServiceNow ticket.
- Password: "Basic authentication is on by default in CDP environments for
  prototypes." Add a `PASSWORD` secret in the portal and redeploy.
  `PASSWORD_KEYS` gives several passwords. `USE_AUTH=false` turns it off
  (don't).
- Template: Kit `14.0.3`, `govuk-frontend` `6.6.0`, Node 24.22.3 parent image,
  `ENV USE_HTTPS=false` and `NODE_ENV=production` in the Dockerfile,
  `CMD npm start`.
- Other Defra teams' Kit prototypes already in `ext-test/public`:
  `imports-iuu-prototype`, `cattle-vaccination-ucd-prototype`,
  `bng-metric-digital-prototype`, `cff-chart-prototype`,
  `pesticides-ocr-prototype`, `nrf-prototypes`.

### The animals Kit app (verified)

`defra-design/GB-notification-service`, private, created 2026-06-02, last
pushed 2026-11-27. 150 commits on `main`. Latest work is a designer
(`nmcw-ee`) merging fork PRs most days: #16 to #21 between 20 and 27
November, the last adding a "Sign-in to dashboard" version at `/entry`
(`b6783d4`). That is the movement research will want to test.

- Kit `13.20.2`, `govuk-frontend 6.3.0`, `@ministryofjustice/frontend ^9`,
  `moment`. `npm start` is `govuk-prototype-kit start`.
- `app/routes.js` is 15,522 lines. Versions live as view folders
  (`design-release-2.1/`, `entry/`, `testing/`, `testing3/`, `testing4/`)
  mounted by `app/lib/version-mount.js`. **Every version ships in one deploy**,
  as it did on Heroku.
- `app/data/generated/` is 123 MB, mostly Companies House registered-office
  addresses split by outward postcode, read at request time by
  `app/utils/postcode-lookup-addresses.js`. Committed on purpose so no build
  step runs on deploy (`scripts/build-postcode-addresses/README.md`). `.git`
  is 38 MB.
- No Procfile, `app.json` or Dockerfile. Nothing in the repo names Heroku
  (grep, and `designer-prototyping/notes/usage.md` line 108). Password was a
  Heroku config var, never committed.
- Kit 13.20.2 reads `USE_HTTPS`, `USE_AUTH`, `PORT`, `PASSWORD` and
  `PASSWORD_KEYS` (`lib/config.js` lines 88 to 112 at tag `v13.20.2`,
  read with `gh api`), so the CDP template's Dockerfile settings work on 13.x
  too.

## The options

### (a) A second set inside the plants prototype

**Hosting effort: none new.** One service, already in dev, test and
ext-test, already password-capable, one redeploy per merge.

**But the animals content does not fit it.** The plants prototype is a hapi
app on the plants-frontend journey engine. A set there is built from that
engine's pages, recipes and stubs (`src/server/prototype-sets/index.js`
mounts `sample-journey`, `plants-working` and `routing`). The animals designs
are 15,522 lines of Express Kit routes and Nunjucks views. Two ways in, both
slow:

1. **Port the pages to the plants engine.** Weeks, not days. This is the
   long-term "one prototype repo" idea, covered in the other notes, and is
   not a fix for research already booked.
2. **Run the Kit as a second process inside the same container and proxy a
   path to it.** It breaks on URLs: the views have 236 absolute `href` or
   `action` values (`/notification-hub`, `/transporter`…) and `routes.js` has
   116 `redirect('/…')` calls. Both apps also want `/public` (the plants
   `assetPath` default in `src/config/config.js` line 79), `/` and `/health`.
   Rewriting every link is brittle, and every designer edit adds new ones.
   It also patches files the weekly sync from plants-frontend has to carry,
   and one Kit crash takes plants research down too.

**Not recommended for this research round.** Hosting is free; the content is
the cost. Worth keeping for later, if animals ever moves to the
animals-frontend engine the way plants did.

### (b) A new CDP service like the plants prototype

A hapi service built from `trade-imports-animals-frontend` with a stub-only
runtime, sync from upstream, a set chooser and a password gate, the way plants
was.

- **Onboarding** (portal create, a `cdp-app-config` PR for `STUB_MODE` and
  `SESSION_CACHE_ENGINE`, the two secrets, a deploy, a vanity URL request) is
  a day or two of Sam's time. Plants shows the platform side is quick.
- **The build is the slow part.** Plants took 8 days to reach ext-test, and
  that was with the engine already shared (EUDPA-619). It also shows the
  real animals-frontend journey, not the newer designs in the Kit. The
  designs research wants would still need porting.

**Right long-term shape, wrong tool for next week.**

### (c) Run the existing Kit somewhere else

#### c1. CDP Prototype service with the Kit app inside: recommended

1. Sam (or someone with portal access) creates a CDP Prototype, for example
   `trade-imports-animals-prototype`. Its vanity URL
   `trade-imports-animals-prototype.ext-test.cdp.defra.gov.uk` is 57
   characters, under CDP's 63 limit.
2. Bring the Kit app into the new `DEFRA/` repo: copy `app/`, `package.json`,
   `package-lock.json` and `scripts/` from `GB-notification-service` over the
   template, keeping the template's `Dockerfile`, `.github/workflows/` and
   `.dockerignore`. Keep Kit 13.20.2 for now. Moving to 14.0.3 is a separate
   change, made after the research.
3. Push to `main`. `publish.yml` builds the image.
4. Add the `PASSWORD` secret in `dev` and `ext-test`, then deploy (1 instance,
   0.5 CPU, 1 GB to start).
5. Ask #cdp-support for the ext-test vanity URL.
6. Check: the password page appears, each version's start page opens, and
   the postcode lookup works (it reads the 123 MB of JSON from disk).

**Effort, inferred:** half a day of hands-on work, plus however long the
portal create (around 10 minutes, per the docs) and the #cdp-support request
take. The vanity URL wait is the one unknown. Without it, people on the
Defra network can still reach the `cdp-int` address.

**What it needs:**

- Portal access to create a service under the trade-imports team, and a
  person to do it, since AI does not write to CDP.
- A decision on where designers commit. Today they PR into the private
  `defra-design` repo from forks. CDP builds only from its own `DEFRA/` repo.
  Choices, simplest first: (i) the designer's PRs go to the new `DEFRA/` repo
  from now on (needs DEFRA org access for `nmcw-ee`, not checked); (ii) a
  person pushes `defra-design` `main` to the `DEFRA` repo as a second remote
  before each research round; (iii) a GitHub Action in `defra-design` mirrors
  `main` (needs a token with write access, stored as a secret there).
- **Repo visibility.** `DEFRA/trade-imports-plants-prototype` is public. If
  the CDP-made repo is public too, the animals designs become public, where
  today they are private. A quick pattern scan of the full history found no
  committed secrets (only `secrets.GITHUB_TOKEN` in a workflow and address-
  matching code), but that is not a full secret scan. Run one first, or ask
  CDP for a private repo.
- One instance only: the Kit keeps session data in memory.

**Health check, inferred:** the Kit has no `/health` route, so with the
password on, `/health` answers with a redirect. The CDP template ships with
no health route either and other teams run it, so CDP evidently accepts this.
Check it on the first deploy.

#### c2. A designer's laptop over a screen share: for moderated sessions now

`npm ci` then `npm run dev` in `GB-notification-service` serves every version
on `localhost:3000` (`.claude/launch.json`). The researcher shares the screen
in Teams and hands control to the participant if needed.

- Works today with nothing from CDP or Sam.
- Moderated sessions only. No unmoderated tasks, no link to send.
- The Kit asks for no password in development (`shouldUseAuth()` is
  production-only), which is fine on localhost.
- Fragile: one laptop, its network, and a restart loses session data.

**The fallback if c1 is not live before the first session.**

#### c3. Another public host (Render, Fly.io, Vercel, a tunnel such as ngrok): don't

Not verified as approved anywhere, and it is the same kind of hosting as
Heroku: a third-party account outside Defra's control, often a personal one,
with no Defra sign-in or audit. That is the likely reason Heroku was pulled
(inferred: I found no written reason). Some may also remember Heroku's 2022
GitHub OAuth token theft. A tunnel to a laptop is worse: it puts a dev server
with no password on the public internet. GitHub Pages cannot run it: the Kit
needs a server for its 15,522 lines of routes.

## Security points

1. **Password.** Turn it on before sharing any URL. On c1, set `PASSWORD`
   and do not set `USE_AUTH=false`. On the plants prototype, confirm
   `PROTOTYPE_PASSWORD` is set (check the start-up log). Use a long,
   speakable phrase; send the link and the password separately; never commit
   it or put it in a ticket. Change it after each research round: a changed
   password signs everyone out under both gates.
2. **Kit gate weaknesses.** No rate limit, no lockout, `===` compare, and an
   unsalted SHA-256 cookie that is the same for everyone
   (`password/kit-auth.md`). Acceptable for a prototype on ext-test with a
   long password changed each round. Not acceptable for anything holding real
   data.
3. **Why Heroku went.** No written reason found. Moving to CDP fixes the
   likely causes: Defra-owned accounts, Defra sign-in for the portal, the
   platform's own logs and metrics, and its rule that secrets live in the
   portal, not in git or a personal account.
4. **Data in the prototype.**
   - Example parties use invented company names and email addresses (for
     example `imports@northernlivestock.co.uk`, `liverpool.branch@example.gov.uk`).
     No personal data seen.
   - The postcode lookup holds Companies House registered-office addresses
     from the 1 November 2026 snapshot. That is open data under the Open
     Government Licence, but some sole-trader offices are home addresses. It
     is already shown to anyone with the password; making the repo public
     puts it in GitHub too. Worth a word with the data protection lead, or
     keep the repo private.
   - **What participants type** sits in server memory (Kit session, or the
     plants stub store) until the next restart. Tell participants to use
     made-up details, as the Kit's password page already says. Nothing is
     stored on disk or sent anywhere else.
5. **Stub sign-in on plants.** Anyone past the password is signed in. Fine for
   a prototype. The password is the only control, which is why point 1
   matters.
6. **Public repo.** See c1. The plants prototype repo is already public.

## Recommendation

1. **This week:** stand up c1 (CDP Prototype with the Kit app) in dev, then
   ext-test with a password and a vanity URL request. Keep c2 ready as the
   fallback for any session before it is live.
2. **Same request to #cdp-support:** ask for the plants prototype's ext-test
   vanity URL too, and confirm both prototypes' password secrets are set.
3. **Later:** fold animals into a shared prototype on the real engine (option a
   or b) once the long-term repo shape is chosen. c1 then retires.

## Open questions

- Can the CDP Prototype create flow adopt an existing repo, or only make a new
  one from the template? The docs only describe a new one.
- Can the CDP-made repo be private?
- Does `nmcw-ee` have, or can they get, write access in the `DEFRA` org?
- How long does a #cdp-support ext-test vanity URL request take today?
- Are `PROTOTYPE_PASSWORD` and `SESSION_COOKIE_PASSWORD` set on the plants
  prototype in ext-test? Only the portal or the start-up log can say.
- What was the stated reason Heroku was taken offline? It decides whether
  Companies House data and a public repo are acceptable.

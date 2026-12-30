# The design prototype: a one-page introduction

`repos/trade-imports-prototype`, on branch `feat/NO_JIRA-design-prototype`.

## What it is

The prototype designers work in for the trade imports services.

The GOV.UK Prototype Kit on the CDP prototype template, with a content engine from `DEFRA/content-driven-prototype`.

No real services, no real data, and not part of the Docker stack.

## The journeys

| Group | Journeys | Where they come from |
|---|---|---|
| Snapshots of the real frontends | Live animals, Germinal products, High-risk plants | Taken from the real frontends at pinned commits (`app/config/real-frontends.json`), recorded under `snapshots/` |
| Converted Heroku versions | Import notification (Design release 2), Design release 1 as designed and as built, Round 1 live animals, Round 1 germinals, Round 2 live animals, sign-in to dashboard, cross-journey dashboard, Heroku intro and index | Heroku's prototype at commit `da530d6`, rebuilt as content journeys on the `converted-heroku` layout |
| Examples | Trade imports example, page type examples, three juggling licence journeys (one for staff) | The engine's own examples |

## Features

| Feature | What it does |
|---|---|
| Content-driven pages | Each journey is a folder: `journey.yaml` holds the flow, and one Markdown file per page holds the words. Edits show on refresh |
| Page types | Questions, dates, reveals, task lists and add-another lists. Anything else is a custom template with hooks |
| Journey wall | `/tools/journeys/<journey>` shows the flow diagram and every screen with sample data. Flow downloads as `flow.json` and `flow.mmd` |
| Screen export | One screen as JPG or all as a zip. Local only: it drives a headless browser |
| Compare side by side | A page's default copy next to its copy variants (`<page>~<name>.md`, or `?copy=<name>`), with its error state |
| Trying things out | `?preview=1` fills any page with sample answers. Turn errors off (footer) lets participants click through. `?participant` opens the participant box |
| Snapshots and moves | `tim prototype snapshot`, or the Take a snapshot page, copies a real journey in. `real-changes` reports engineering's changes since. `move` takes a newer commit, keeps the designer's words and lists clashes. Each snapshot journey also has a Not built yet list |
| Handoffs | Mark ready for development on the wall, or `handoff: <date>` in `journey.yaml`. Tag `handoff/<journey>/<date>` freezes it at `/handoffs/<journey>/<date>/<page>` or `/latest/` |
| Walkthroughs | `npm run walkthrough` walks every journey into a demo page at `/walkthroughs` |
| Designer branches | Designers change content on a daily branch and merge on a green check. Engine changes follow workspace rules |
| Password and publishing | Hosted on CDP behind basic auth, password from the `PASSWORD` Portal secret. `USE_AUTH=false` turns it off |

## Run it

```bash
npm --prefix repos/trade-imports-prototype install
npm --prefix repos/trade-imports-prototype run dev
```

It runs on <http://localhost:3000>.

## Try this first

| Path | What you see |
|---|---|
| `/` | Every journey, grouped by family |
| `/tools/journeys` | Journeys and their tools |
| `/tools/journeys/live-animals` | A snapshot's wall, with its Not built yet list |
| `/tools/journeys/apply-juggling-licence/compare/how-many-balls` | Compare: default, variant `b` and error state |
| `/live-animals/dashboard?preview=1` | Live animals with sample answers |
| `/heroku-pages/index` | Heroku's index of versions |
| `/import-notification/home` | Design release 2, the newest converted version |
| `/page-type-examples/start` | Every page type |
| `/handoffs/trade-imports-example/latest/start` | A frozen handoff copy |
| `/tools/snapshot` | Take a snapshot (local only) |

`/walkthroughs` shows a "none yet" page until you run `npm run walkthrough` or `npm run walkthroughs:prepare`.

## Where to read more

- `DESIGNERS.md`: the designer guide
- `docs/repos/trade-imports-prototype.md` in the workspace

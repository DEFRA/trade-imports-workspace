# Judgements

What this is: the record of how a UCD lead and an engineering lead judged each fresh-from-main option.

Written 10 December 2026.

## The single-option critiques were not saved

- The judges' full critiques of the five single options went back to the workflow that ran them. None was written to disk.
- `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/critic-lite/` is empty.
- So the single-option scores and corrections below are a reconstruction. They keep every score and correction `options.md` cites, and say which were checked against source afterwards.
- The combination critiques are saved, in the judges' own words: [`combination-ucd.md`](combination-ucd.md) and [`combination-engineering.md`](combination-engineering.md).

## Scores

| Option | UCD | Engineering |
|---|---|---|
| Static export | 3 of 10 | 4 of 10 |
| Trace crawl | 5 of 10 | 5 of 10 |
| Proxy overlay | 5 of 10 | 7 of 10 |
| Shared definitions | 4.5 of 10 | 5 of 10 |
| Plants prototype lite | 6 of 10 | 6.5 of 10 |
| Recommended combination | 6.5 of 10 ([`combination-ucd.md`](combination-ucd.md)) | 6.5 of 10, about 7.5 if the spike passes with the added checks ([`combination-engineering.md`](combination-engineering.md)) |

When they scored the combination, the judges also scored plants prototype lite again, as an alternative to it: UCD 4 of 10, engineering 5.5 of 10. They scored the plan's earlier bridge, the as-built export, at 5 of 10 each. The single-option scores above are from the first round.

## Corrections the judges raised

"Checked" means checked against source on 10 December 2026, after review.

| Option | Correction | Checked |
|---|---|---|
| Static export | "Exact words" was wrong: the declaration page lost "Date of declaration" and the "Save and return to overview" controls | Not re-checked. Cited at `trade-imports-plants-frontend/src/server/app/shared/save-actions.njk` |
| Static export | The merge evidence is really evidence for the plants prototype's existing `sync:upstream` | A judgement, not a fact to check |
| Trace crawl | 40 screens reached, not 37: 44 less 2 not reached and 2 with no screen | Yes, from its own fidelity table |
| Trace crawl | The spider found 4 plants screens, not 6 | Yes, from its own plants table: delete, amend, hub, party-edit |
| Trace crawl | All 6 false findings came from seed data: 5 on the dashboard, and cancel-amend reached through a seeded example | Yes, from its own re-crawl table |
| Proxy overlay | No live proxy ran | Yes: the option file says so |
| Proxy overlay | `NODE_ENV=development` turns on Nunjucks watch, which needs chokidar, a dev dependency | Yes: `trade-imports-plants-frontend/src/config/config.js` line 318, `default: isDevelopment` |
| Proxy overlay | Participants need not share `stub-org-1` | Yes: `trade-imports-plants-frontend/src/server/auth/stub-sign-in.js` line 37 reads `organisationId` from the query |
| Proxy overlay | The contract does not "change rarely": 16 of 151 plants commits since 10 October touched it | Not re-checked |
| Shared definitions | Recorded view models freeze one walkthrough's answers on the pages designers change most | A judgement, agreed in `options.md` |
| Plants prototype lite | "Take" rewrites the `config.js` import that holds `TEMPLATES`, so the taken page renders the real template | Not re-checked |

## Found in review of `options.md`, not by the judges

| Finding | Checked |
|---|---|
| The proxy's recorded trace is from 20 November 2026, 14:19 UTC, not checkout `3ae5090` of 30 November | Yes: the trace's `wallTime`. Main then was at `1844256` or earlier |
| That is why its origin page has 41 options: the country fixture changed in `d5af2bc` on 30 November | Yes: `d5af2bc` is an ancestor of `3ae5090` |
| Copy is 89% plain strings in plants and 90% in germinal; 96% and 97% with template functions | Yes: the probe's `copy-counts-*.tsv` give 360, 32 and 13 for plants, and 511, 38 and 16 for germinal |
| Without write-through a taken required question loops, and a taken commodity type blocks the journey | Yes: `nextStepLanding` in `trade-imports-plants-frontend/src/server/app/flow/navigation.js`, and `entry-guard.js` |
| The real app serves `/public/{param*}` and `/auth/*` at the root | Yes: `trade-imports-plants-frontend/src/server/app/co-residency.test.js` |

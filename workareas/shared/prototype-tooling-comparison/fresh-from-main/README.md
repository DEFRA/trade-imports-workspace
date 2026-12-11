# Fresh from main

What this is: a study of how a designer starts a new prototype from the real service's current main, and how engineering reality reaches a prototype afterwards.

Part of the prototype tooling study in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/`. Written 10 December 2026.

## Start here

[`options.md`](options.md): the options paper. It leads with the recommendation, the decisions that change scope, and the exact changes the main plan needs.

In one line: run the real journey underneath the light tool, write a taken page's answers through to it, and copy only the pages a designer takes.

Both judges have scored the recommended combination: 6.5 of 10 each ([`judgements/combination-ucd.md`](judgements/combination-ucd.md), [`judgements/combination-engineering.md`](judgements/combination-engineering.md)). `plan.md` adopts it, by Sam's ruling that fresh from main is core, with every judge's condition as an acceptance criterion.

[`backlog-changes.json`](backlog-changes.json): the proposed backlog rows, as JSON in `backlog.json`'s shape. They are now folded into `../backlog.json`, changed for the spike and the judges.

[`spike.md`](spike.md): the first spike, run on plants. 8 of 9 checks passed; replay passed but dashboards are separated by the session cookie, not `organisationId`.

## Options

Each option was probed in the scratchpad and judged by a UCD lead and an engineering lead.

The judges' scores and corrections are in [`judgements/README.md`](judgements/README.md). Their full critiques were not saved, so that file is a reconstruction and says what was checked.

Each option file opens with a "Corrected after review" block. Where it and the body disagree, the block is right.

| Option | File | UCD | Engineering | Judgement |
|---|---|---|---|---|
| Static export: a tim command writes the real journey as an NRF journey | [`options/static-export.md`](options/static-export.md) | 3 of 10 | 4 of 10 | [Record](judgements/README.md#corrections-the-judges-raised) |
| Trace crawl: run the real FIT specs and turn the captured HTML into pages | [`options/trace-crawl.md`](options/trace-crawl.md) | 5 of 10 | 5 of 10 | [Record](judgements/README.md#corrections-the-judges-raised) |
| Proxy overlay: the light tool in front of the real app in stub mode | [`options/proxy-overlay.md`](options/proxy-overlay.md) | 5 of 10 | 7 of 10 | [Record](judgements/README.md#corrections-the-judges-raised) |
| Shared definitions: publish the real journey's words, flow and rules as data | [`options/shared-definitions.md`](options/shared-definitions.md) | 4.5 of 10 | 5 of 10 | [Record](judgements/README.md#corrections-the-judges-raised) |
| Plants prototype lite: sparse design releases over the real set | [`options/plants-prototype-lite.md`](options/plants-prototype-lite.md) | 6 of 10 | 6.5 of 10 | [Record](judgements/README.md#corrections-the-judges-raised) |

Probe evidence for each is in `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/<option>/`. The scratchpad is temporary; the option files hold what was found.

## Ground notes

What each option was built on, read from the code.

| File | What it covers |
|---|---|
| [`ground/real-app-shape.md`](ground/real-app-shape.md) | How a journey is defined in the real frontends, and the 44-screen inventory |
| [`ground/plants-release.md`](ground/plants-release.md) | How the plants prototype starts and keeps a design release |
| [`ground/heroku-as-built.md`](ground/heroku-as-built.md) | How Heroku shows what engineering built, and how engineering distils from it |
| [`ground/nrf-versioning.md`](ground/nrf-versioning.md) | How NRF versions, freezes and refreshes a journey |
| [`ground/trace-tooling.md`](ground/trace-tooling.md) | What traces, `tim capture` and walkthroughs can give |

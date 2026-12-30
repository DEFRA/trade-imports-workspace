# Judgement of the three plans: user-centred design (UCD) view

What this is: the UCD judge's verdict on the three candidate plans, `bridge.md`, `fork.md` and `graft.md` in this folder.

It is saved as the judge returned it, in the workflow run that wrote `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md` on 10 December 2026.

The words are the judge's own. Only the layout is new, plus one edit in square brackets: a person's name replaced by their role.

Later corrections the judge did not have:

- "6 of 13 plants pages generate cleanly" is plants only. Germinal products has its own figure (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, "Germinal products in the real animals frontend").
- The bridge plan's own Pilot A slice was later widened to the hard pages (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plan.md`, increment 5).
- "Errors off ... since theirs has none" holds for the fresh repo only. NRF has a test: `nrf-prototypes/tests/e2e/nrf-request-to-use-1-1.spec.js`, "with errors switched off", line 920.

## Scores

| Plan | Score | File |
|---|---|---|
| Bridge | 8 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/bridge.md` |
| Fork | 7 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/fork.md` |
| Graft | 4 of 10 | `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/plans/graft.md` |

## Bridge: 8 of 10

### Strengths

- Gives designers the same light tool as the fork: markdown pages, journey.yaml, screen wall, flow diagram, scenarios and handoff dates, all of which their-setup.md shows a non-developer using (141 copy-only commits by NRF's content designer).
- It builds all four missing page types (date, reveal, task list, add-another) before the first pilot, so the pilot tests the format on what our journeys need. their-setup.md 'Limits and risks' says that is the real blocker.
- Pilot A puts all three Heroku designers on a real germinal products research round, which is where our-setup.md says they work now.
- Its pass test is the right UCD test: they want the next round there, and at least one designer changed words with no agent.
- It is honest about the limits: words go both ways, flow goes one way, behaviour does not cross. The 'Is the bridge realistic?' table matches our-setup.md and feature-comparison.md (6 of 13 plants pages generate cleanly).
- All engineering bridge work sits behind Pilot A, and Pilot B lets us drop it, so designers never pay for it.
- 'Start from the as-built journey' gives designers today's real service as a base with no code. The Heroku prototype never gives them that.

### Weaknesses

- It has no increment for the work around the journey (dashboards, address book, templates, sign-in). That is most of what our designers change now (notes/ours-heroku.md, quoted in fork.md). The plan only lists them as 'custom pages' under 'The pieces'.
- It freezes Heroku straight after Pilot A, before those custom pages exist, so designers could lose a working tool for dashboard and address book work.
- The Pilot A slice is 'simple question pages', so the pilot may never touch the hard pages.
- Increment 2 holds the highest-risk engine work (add-another is the engine's first list concept) before the first gate, so the cost before anyone learns anything is bigger than the fork's.
- Increments 3 to 5 add three tim commands and a platform exporter. That is engineering load for Sam, and none of it lowers learning cost for designers.
- Its rule that designers push straight to main, as at NRF, is right for the content designer. But the plan gives no guidance on merge clashes: [NRF's content designer] made 39 git pull merges at NRF.

## Fork: 7 of 10

### Strengths

- It is the clearest designer-first plan. It uses the same light tool, the same base (content-driven-prototype on Prototype Kit 14) and the same list of NRF fixes as bridge.
- It is the only plan that names the work around the journey as its own increment (increment 5) and as the top risk, which is the honest picture of what designers change.
- Its pilot criteria are the best of the three. It asks whether the tool is faster than Heroku for the same change, done in both, and logs each time a designer needed a developer and why. It also checks that a handoff is read by a developer.
- It plans for how designers actually work: a launch config for Claude Code on the web, matching our-setup.md, where 25 of 31 recent Heroku commits are co-authored by Claude.
- It retires Heroku in stages, with clear 'what moves out first' and 'what does not move' lists.
- It keeps one live version per journey, with old versions as handoff tags. That avoids NRF's full-copy versions and Heroku's 9 copies.
- Its 'What is lost' table is candid: no Welsh, no real validation, only words carry across.

### Weaknesses

- Task list and add-another wait until increment 4, after the pilot. So the pilot runs on a slice that cannot show the journey's hub or commodities list, and may pass on easy pages.
- Its pilot uses Design release 2.1 (live animals), with one interaction designer and one content designer, not all three designers. Bridge's germinal choice follows where the work is now.
- It drops any link to the real service. Designers lose 'start from today's real journey', and engineers get only words and page order, rebuilt by hand as from Heroku today.
- Increment 3 ports the pilot slice from Heroku views by agent, so fidelity rests on an agent's port, not on a generator.
- It also freezes Heroku after increment 4, before increment 5 delivers dashboards and the address book.

## Graft: 4 of 10

### Strengths

- Strong engineering thinking. Repair comes first (the 52-commit sync, the stale demo page, the silently failing Pages publish), and every fact checks out against our-setup.md.
- Its preview layer does not overwrite the visitor's answers, which fixes a real weakness in their engine (their-setup.md, keepSampleAnswers).
- Its 'changed since handoff' check watches flow and obligations, not just one markdown file, which fixes NRF's 'changed watches one file' gap.
- Errors off becomes a session switch, not a revertable commit.
- Handoff feeds the real app's maturity and signed-off promotion.
- A word-only design release is a smart answer to the 163-file release copies that drift.
- It also proposes sharing engine-agnostic tools with NRF as one package, plus a monthly check of their repos.

### Weaknesses

- From a UCD lead's view it misses the goal. It says so itself: designers still cannot change flow or add a page without Claude and code (a page is about 9 files), and set-up still needs the workspace and Node 26.
- The pilot covers plants only. Live animals, germinal products and the cross-journey dashboard stay on Heroku, which is where all three active designers work (our-setup.md: 86 commits against 5 on plants).
- It builds on the base designers have already turned away from. It rates the adoption risk 'High' itself.
- Its one non-developer path, copy.en.md files whose front matter mirrors the JavaScript copy object's keys, has a real learning cost and a loader that refuses mismatched keys. It is far from NRF's plain-language page files.
- Its riskiest increment changes the real plants frontend's copy format. That needs the plants team's agreement and the workspace merge rule, so designer value waits on engineering.
- It needs 5 increments before the pilot, the most of any plan.

## Recommendation

I recommend bridge (`workareas/shared/prototype-tooling-comparison/plans/bridge.md`), with three changes taken from fork.

Why bridge:

- Designers get the same light, file-based tool as the fork, which NRF has proven non-developers can use.
- The pilot runs on our real journey shape: all four missing page types are built first, and the round is germinal products with all three designers.
- Every engineering bridge piece sits behind two pilots that can stop it, so the UCD team pays nothing for it unless they choose the tool.
- 'Start from today's real journey' is a designer benefit the fork gives up.

Fork scores close behind, because it handles the work around the journey and its pilot measures more honestly.

Graft keeps designers on a base that needs code and Claude for any flow or page change. It also leaves out the animals and germinal products work where the designers actually are, so it fails the low-learning-cost test.

The three changes to bridge:

1. Add fork's 'around the journey' increment (dashboards, address book, templates, sign-in as custom pages, with their words in markdown) before Heroku freezes. Do not freeze Heroku at Pilot A. Freeze it only once those pages exist.
2. Use fork's pilot criteria in Pilot A:
   - the same change done in both tools, to see which is faster
   - a log of every time a designer needed a developer, and why
   - a handoff that a developer actually reads
3. Use fork's increment 1 designer set-up: a short CLAUDE.md, plus a launch config so the tool runs in Claude Code on the web, where the Heroku designers work today.

## What to take from the other plans

From fork:

- Put the work around the journey (dashboards, address book, templates, sign-in) in its own increment, named as the top risk.
- Keep Heroku live for that work until it exists.
- Add a launch config for Claude Code on the web.
- Keep one live version per journey, with old versions kept as handoff tags and frozen copies, not copied folders.
- Use pilot measures that compare speed with Heroku on the same change and log every developer wait.
- Write a fidelity table for each page ported from Heroku.
- Take a postcode data sample for the pilot, not all 122 MB.
- Retire Heroku in stages, with explicit 'moves first' and 'does not move' lists (for example, drop journey-demo, whose tests are red).

From graft:

- Make preview session-free, so a shared preview link never overwrites the visitor's answers. Fix it in their engine and send it upstream.
- Make 'changed since handoff' watch the page's journey.yaml rules and copy variants, not only its markdown file.
- Make errors off a session switch, with a test, since theirs has none.
- Wire handoff dates into the real app's maturity and signed-off promotion, so the build loop notices later changes.
- Load the screen wall lazily and add no CDN, from the start.
- Write a one-page designer guide in the shape of their content guide, and slim down the workspace prototype skill afterwards.
- Watch their repos each month and credit copied files.
- Propose a shared package of engine-agnostic tools (wall, compare, export, research footer, handoff) as the first part of NRF's planned npm package.
- Later, words as markdown in the real frontend would make bridge's 'words back' step a file copy. Consider it only after Pilot B passes.

Both fork and bridge make Publish wait for tests, unlike NRF. Keep that.

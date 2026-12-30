# How the NRF prototype team uses AI tooling

Notes on the AI-assisted design tooling in `DEFRA/nrf-prototypes` (the live NRF project prototype, GOV.UK Prototype Kit 13), with a short comparison against `DEFRA/content-driven-prototype` (the "fresh" generic version).

Paths are repo-relative, prefixed with the repo name. "nrf" means `nrf-prototypes`; "cdp-proto" means `content-driven-prototype`.

## Summary

- The AI tooling came in **four layers, from four sets of people**. Each layer still sits in the repo, and the older layers have not been updated for the newer ones.
- **Layer 1 (Oct 2025 – Jul 2026), spec-to-code, mostly in Cursor** (one developer, Dan, also used Claude). A content designer or BA wrote one long markdown spec per journey version (`prompts/implementation/*.md`). Slash commands then fixed the spec, generated Nunjucks and Express routes from it, audited the result, and wrote changes back into the spec.
- **Layer 2 (Apr – Jun 2026), shared rules.** Ten `.cursor/rules/*.mdc` files and one tool-neutral folder, `.ai/commands/`, symlinked into both `.cursor/commands` and `.claude/commands`.
- **Layer 3 (Aug 2026), Figma to journey.** A `figma-journey` skill with five dependency-free Node scripts that read the Figma REST API, fingerprint each frame and audit the built page against the Figma text.
- **Layer 4 (Sep – Nov 2026), Claude Code guardrails.** Henry rebuilt the prototype around a content engine (`content/<id>/journey.yaml` plus markdown pages). The AI layer became a long `CLAUDE.md` and two `PreToolUse` hooks that stop Claude changing the content designer's words, or editing an old version of a journey, without a prompt.
- **What actually happens day to day now:** the content designer (Helen Dickerson) commits mostly to `content/` (194 of her 202 commits touch it), and none of her commits carries a Claude co-author line. That does not prove she uses no AI: a handful of her commits change engine code (loader, router, screen wall). Henry drives Claude Code for everything else (365 of his 411 commits carry a Claude co-author line; 410 of the repo's 906 do).
- **Layer 1's slash commands are dormant.** None of them understands the content engine. `journey-updates` and `figma-journey` still tell Claude to hand-write HTML views, and `figma-journey` contradicts `CLAUDE.md` on how to register a journey and set a service name.
- **Claude and Cursor are kept in step by symlinks, not by a generator.** Commands are shared exactly. Rules are not: `CLAUDE.md` restates the Cursor rules and says the `.mdc` files win on conflict. The hooks are Claude-only, and Cursor has no equivalent.
- **cdp-proto has the distilled version.** It has one command (`/new-journey`, which writes engine content, not HTML), one hook (the copy guard) and a 72-line `CLAUDE.md`. It has no `.cursor`, no `.ai`, no `prompts/` and no Figma skill.
- **What is worth taking for our UCD team:** the copy guard hook, the latest-version guard, the Figma fingerprint and reconcile idea, and the fidelity audit (built page against source text). The spec-to-HTML commands are not worth taking.

## Timeline: who built which layer

| When | Who | What landed | Evidence |
| --- | --- | --- | --- |
| Jul – Aug 2025 | Ali Salaman | BA "exploration" prompts and the user stories they produced | nrf `prompts/*-exploration.md`, `git log -- prompts` |
| 16 Oct 2025 | Ali Salaman | `code-review`, `journey-updates`, `phase-review` Cursor commands | nrf commit `80569cd` |
| 18 – 28 Oct 2025 | Ali Salaman | Screenshot capture, `content-review`, `sync-instructions` | nrf commits `b08b82b`, `edcab0d` |
| 31 Oct – 18 Nov 2025 | Dan | `fix-journey-prompt`; styling rules in `journey-updates`; "markdown not HTML" in specs | nrf commits `c125b0c`, `418d80d`, `5e9f2d7` |
| Oct 2025 – Jul 2026 | Ali, Dan, MrMister-88, Jonny Wyatt, Engin Gem | 27 implementation specs, numbered by release round | nrf `prompts/implementation/` |
| 18 Nov – 9 Dec 2025 | Dan (with Claude, unnamed model) | 40 commits co-authored by Claude: layer 1 was not Cursor-only | nrf `git log --grep='Co-Authored-By: Claude <'` |
| 15 – 16 Apr 2026 | Jonny Wyatt | Eight `.cursor/rules/*.mdc` files ("Apply Ali S changes"), then `read-rules-first.mdc` | nrf commits `14a2bf9`, `5573dbc` |
| 3 Jun 2026 | Jonny Wyatt (with Claude Sonnet 4.6) | Commands moved to `.ai/commands/` and symlinked from `.claude` and `.cursor` | nrf commit `60d1c9f` |
| 4 – 12 Aug 2026 | matha31 | `figma-journey` skill, scripts and docs | nrf commits `f41788d`, `e1a022a`, `263d118`, `91b13ec` |
| 8 Sep 2026 on | Henry Neves-Charge (with Claude) | Content engine, generated homepage, `CLAUDE.md` rewritten around it | nrf commits `648f939`, `234316d`, `404b99f` |
| 17 Sep 2026 | Henry | Written-copy guard hook and Cursor rule | nrf commit `7d61b58` |
| 5 Oct 2026 | Henry | Copy guard narrowed to shared copy and specs; "commit straight to main" | nrf commits `edcef0e`, `0c17f9b` |
| 4 Nov 2026 | Henry | Latest-version guard hook | nrf commit `f0b25da` |

Commit counts by author (nrf `git log --format=%an`): Henry 411, Helen Dickerson 202, Dan 177, Ali Salaman 28, Dan Voyce 23, Jonny Wyatt 15.

Claude co-author lines across the history: Opus 5.5 271, Fable 5.1 89, unnamed "Claude" 40, Sonnet variants 10.

- Fable 5.1: all Henry, 7 – 22 Sep 2026.
- Opus 5.5: from 23 Sep 2026 on.
- Unnamed "Claude": all Dan, Nov – Dec 2025.

## Inventory: what is where

| Path | What it is | Read by |
| --- | --- | --- |
| nrf `CLAUDE.md` (97 lines) | The real operating manual: architecture, conventions, the two guards, content engine, maps, handoff, research aids | Claude Code |
| nrf `.claude/settings.json` | Wires both hooks on `PreToolUse` for `Edit\|Write\|MultiEdit\|NotebookEdit\|Bash` | Claude Code |
| nrf `.claude/hooks/guard-written-copy.sh` | Asks before any write to shared copy or journey specs | Claude Code |
| nrf `.claude/hooks/guard-latest-version.sh` | Asks before any write to an older version of a journey | Claude Code |
| nrf `.claude/commands/*.md` | Per-file symlinks into `.ai/commands/`, plus a directory symlink for `figma-journey/` | Claude Code |
| nrf `.cursor/commands` | One directory symlink to `../.ai/commands` | Cursor |
| nrf `.cursor/rules/*.mdc` (10 files) | Always-on and glob-scoped project conventions | Cursor (and Claude, told to read them by `CLAUDE.md`) |
| nrf `.ai/commands/` | The canonical, tool-neutral command prompts and the Figma skill | Both, through symlinks |
| nrf `prompts/` (40 files) | BA meta-prompts, generated user stories and journey specs | People, then pasted or passed to commands |
| nrf `docs/figma-journey-skill.md` | Diagrams and tables explaining the Figma skill | People |
| nrf `scripts/sync-to-figma.js` | One-off: push text from one HTML view back into one Figma frame | Run by hand |

There is no `AGENTS.md`, no `.github/copilot-instructions.md`, and nothing AI-related in `.github/workflows/` (nrf `.github/workflows/publish.yml`, `test.yml`).

## How Claude and Cursor are kept in sync

There is no sync script. Three mechanisms do the work, and each covers a different part.

| Part | Mechanism | Effect | Gap |
| --- | --- | --- | --- |
| Slash commands | Symlinks (nrf commit `60d1c9f`) | Byte-identical prompts in both tools | Claude also sees `figma-journey/` as a folder, see below |
| Project rules | `CLAUDE.md` restates the `.mdc` files and says "defer to the rule files on conflict" (nrf `CLAUDE.md`, "Read the Cursor rules first") | Claude reads the same rules Cursor applies automatically | Hand-copied, so they drift; `CLAUDE.md` is newer and fuller |
| Guardrails | Claude Code hooks only | Hard permission prompts in Claude | Cursor gets only prose: `written-copy.mdc` |

### The symlink layout

- nrf `.ai/commands/` holds the real files.
- nrf `.cursor/commands` is a single directory symlink to `../.ai/commands`.
- nrf `.claude/commands/` holds one symlink per command file (`code-review.md -> ../../.ai/commands/code-review.md` and so on), and `figma-journey -> ../../.ai/commands/figma-journey`.
- The Figma scripts resolve their own folder from `import.meta.url`, so they work through either symlink (nrf `.ai/commands/figma-journey/scripts/figma-lib.mjs`, `SKILL_DIR`).
- The commit message says why: "Commands are now canonical in .ai/commands (tool-agnostic)" (nrf commit `60d1c9f`).

### A quirk of the Figma folder (likely, not tested)

- Claude Code turns every `.md` under `.claude/commands/` into a command, namespaced by folder. So `figma-journey/SKILL.md` and the three `references/*.md` files probably show up as commands, rather than one `/figma-journey`.
- `SKILL.md` frontmatter (`userInvocable`, `arguments`) is skill format, but the folder is not under `.claude/skills/`.
- In practice people say "use the figma-journey skill" in words, and Claude reads the file.

### Rule drift found

| Topic | Cursor rule says | `CLAUDE.md` says |
| --- | --- | --- |
| Which copy is guarded | Not drift: both say the soft rule covers all `content/**/*.md` and `prompts/**/*.md`, and the hook gates only `content/shared/**` and `prompts/**` (`written-copy.mdc`, "Enforcement") | Same split, same words |
| Testing | `testing.mdc` shows Jest/supertest examples and "if tests exist" | Playwright in `tests/e2e/`, copy read through `copyOf(id)`, a conventions spec that fails literal copy |
| Map stack | `project.mdc` says "Leaflet, GeoJSON, turf.js" | `@defra/interactive-map` production package is preferred |
| Content engine | Mentioned only in `project.mdc` and `journeys-and-routes.mdc` registration notes | Covered in depth: live reload, shared pages, copy variants, back links, handoff |
| Page title | `views-and-templates.mdc`: set `pageTitle` block | Production-style header include and per-journey `serviceName` |

The pattern: `CLAUDE.md` is maintained by the person who uses Claude daily. The Cursor rules were last updated in bulk in April 2026 and patched only where a Claude change forced it.

## The guardrail hooks

Both are bash scripts that read the hook JSON on stdin with `jq`. Each returns `permissionDecision: "ask"` with a reason. That turns the tool call into a permission prompt even in accept-edits or auto mode.

### Written-copy guard

nrf `.claude/hooks/guard-written-copy.sh`.

- **Why it exists:** "A code change once altered `content/shared/pages/start.md` as a side effect and the content designer had to catch it in review" (nrf `.cursor/rules/written-copy.mdc`, "Why").
- **What it gates:** any path matching `(^|/)(content/shared|prompts)/[^[:space:]]*\.md$`, except `README.md`.
- **Edit, Write, MultiEdit, NotebookEdit:** checks `tool_input.file_path`.
- **Bash:** only when the command looks like it writes. The pattern covers redirects, `sed -i`, `perl -i`, `mv`, `cp`, `rm`, `tee`, `truncate`, `patch`, and `git checkout|restore|revert|reset|stash|apply|cherry-pick`. It then pulls the first copy path out of the command.
- **The reason text** tells Claude to approve only if the user asked for that exact wording change.
- **History:** first version gated all of `content/**/*.md` (nrf commit `7d61b58`). It was narrowed on 5 Oct 2026 "because the prompts got in the way of changes the user had asked for" (nrf commit `edcef0e`, `written-copy.mdc`, "Enforcement").
- **The soft rule still covers everything:** `CLAUDE.md` and `written-copy.mdc` still say never edit any `content/` or `prompts/` markdown unprompted, and to name every copy file changed in the summary.

Limits:

- It does not catch `node -e` or `python` writes. The latest-version guard does include `node` and `python` in its pattern.
- It inspects only the first copy path in a Bash command.
- Cursor has no equivalent. Only the prose rule applies there.

### Latest-version guard

nrf `.claude/hooks/guard-latest-version.sh`.

- **Problem it solves:** content journeys come in versions of a family (`nrf-quote-7` and `nrf-quote-7-1`). A page called "check your answers" exists in every version, so Claude edits the wrong one (nrf `CLAUDE.md`, "Work in the latest version of a journey").
- **How it works:**
  - finds every `content/<id>/` mentioned in the file path or Bash command
  - reads `family` and `version` from the `homepage:` block of that journey's `journey.yaml`, using `awk`
  - scans every other `content/*/journey.yaml` for the same family
  - compares versions with `sort -V`
  - if a newer version exists, asks, naming both ids and telling Claude to "check the URL or screen-wall in their message"
- **Bash coverage** is wider than the copy guard's: it adds `node`, `python`, `open(` and `writeFile`.

## The commands, one by one

### Maturity at a glance

| Command | Built for | Still matches the repo? | Last real change |
| --- | --- | --- | --- |
| `/figma-journey` | Figma prototype to Kit journey | Partly: generic Kit pattern, contradicts `CLAUDE.md`, no content-engine output | Aug 2026 |
| `/fix-journey-prompt` | Lint a spec before generating | Only for hand-coded journeys; refers to `journeys.js` registry | Jun 2026 |
| `/journey-updates` | Generate or patch HTML views from a spec | Stale: says add to hand-maintained `index.html`, which is now generated | Jun 2026 |
| `/content-review` | Audit views against a spec | Only for hand-coded journeys | Oct 2025 |
| `/sync-instructions` | Write the built reality back into the spec | Only for hand-coded journeys | Nov 2025 |
| `/screenshot-prototype` | Walk a journey and capture PNGs | Superseded by `npm run screenshot:journey` and the tools page | Jun 2026 |
| `/code-review` | Generic code review | Boilerplate, mentions Python and PEP 8 | Oct 2025 |
| `/phase-review` | Review a Python refactor | Copied from another project; refers to `legacy/FullDFMScript250925.py`, which is not in the repo | Oct 2025 |

All dates from `git log` on the nrf files.

### `/figma-journey`: Figma prototype to working journey

Files: nrf `.ai/commands/figma-journey/SKILL.md` (494 lines), `references/`, `scripts/`, `journeys.json`; explainer at nrf `docs/figma-journey-skill.md`.

**What it does for a designer:** paste a Figma prototype URL, get a clickable GOV.UK Kit journey at `localhost:3000`. Re-run after changing the Figma and only the changed screens are patched.

**How it is built.** Seven steps. Steps 2, 3, 4 and 7 are scripts. Steps 5 and 6 are Claude's judgement, steered by the prompt.

| Step | Tool | Does | Writes |
| --- | --- | --- | --- |
| 0. Token gate | `curl https://api.figma.com/v1/me` | Stops if `FIGMA_TOKEN` is missing or invalid | Nothing |
| 1. Parse location | `figma-lib.mjs` `parseLocation` | Accepts `/proto/`, `/file/`, `/design/` URLs or `KEY#node`; converts `1-2` to `1:2` | Nothing |
| 2. Extract | `figma-extract.mjs` | `GET /files/:key/nodes`; screens are a canvas's `FRAME` children; walks `interactions[].actions[].destinationId` for click-flow; reads Dev Mode annotations; fingerprints each frame | `.tmp/figma-journey/<fileKey>/page.json`, `flow.json`, `flow.md` |
| 3. Reconcile | `figma-reconcile.mjs` | Looks up `fileKey` and `node` in `journeys.json`; prints `MODE: NEW`, or `MODE: UPDATE` with frames unchanged, changed, added and removed | Prints only |
| 4a. Render | `figma-images.mjs` | `GET /images/:key?ids=…&format=png&scale=1`, downloads each | `screen-<slug>.png` |
| 4b. Text inventory | `figma-text.mjs` | Every visible text string per frame, in reading order; flags chrome, services, duplicates and exploration boards | `text.json`, `text.md` |
| 5. Map to GDS | Claude, using `references/gds-mapping.md` | Each element to a stock `govuk-frontend` macro | Nothing |
| 6. Build | Claude | One view per screen, routes only where branching, record the frames | `app/views/<journey>/*.html`, `app/routes.js`, `journeys.json` |
| 7. Verify | `figma-fidelity.mjs` | Fetches each built page from the dev server (or reads the file) and checks every inventory string is present | Prints a tick or cross per view |

The clever parts, in the code:

- **Fingerprint that ignores position.** `frameFingerprint` hashes node type, name, visible `characters` and prototype destinations, in document order, with SHA-256 truncated to 12 characters. Moving a frame on the canvas is not a change. Nor is any purely visual change (colour, size, spacing), while renaming a layer is (nrf `.ai/commands/figma-journey/scripts/figma-extract.mjs`, `HASH_LEN = 12`).
- **Manifest of what was built.** `journeys.json` records `journey`, `fileKey`, `node`, `figmaUrl`, `viewsDir`, `routesFile` and, per frame, `id`, `name`, `view`, `hash`, `wide`. Several frames can map to one view, for example an empty and a filled state (nrf `.ai/commands/figma-journey/SKILL.md`, step 6.6).
- **Update means patch, never rebuild.** Changed frames get their view patched "preserving hand-written copy". Removed frames are flagged and never auto-deleted (nrf `SKILL.md`, "Updating an existing journey").
- **Two sources, reconciled.** The text inventory gives the words and their order. The PNG gives the component type. "The inventory proposes, the image disposes": a string in the inventory that is not visible on the PNG is dropped (nrf `SKILL.md`, step 4).
- **Text inventory hygiene** (nrf `.ai/commands/figma-journey/scripts/figma-text.mjs`):
  - prunes `visible: false` and `opacity: 0` subtrees
  - drops text outside the frame's bounding box
  - drops 30-odd placeholder labels ("Label", "Hint text", "Lorem…")
  - sorts top-to-bottom, with a 6px tolerance for same-line items
- **Chrome detection.** A string on at least 60% of frames (when there are 4 or more) is header or footer chrome and is hidden from the per-frame list.
- **Board checks.**
  - Zero on-page links means an exploration board: do not invent a flow.
  - More than one service name guessed from the header band means a mixed board: ask whether to split it.
  - Identical content lists mean duplicate frames: map them to one view.
- **Layout from annotations.** A Dev Mode annotation containing the word "wide" (any case) sets `wide: true`. The page then uses `govuk-grid-column-full`.
  - `SKILL.md` ("Wide screens") offers a plain text layer reading `WIDE` as a fallback, but the extractor reads only `annotations[]`, never a text layer's `characters`. The fallback does not work (nrf `.ai/commands/figma-journey/scripts/figma-extract.mjs`, `nodeAnnotationLabels`).
- **Fidelity audit** (nrf `.ai/commands/figma-journey/scripts/figma-fidelity.mjs`):
  - normalises entities, dashes and quotes on both sides
  - matches case-insensitively
  - treats a string over 80 characters as present if every sentence of it is present, which handles Figma bundling two paragraphs in one text node
- **No dependencies.** Node 22 global `fetch`, never prints the token. Setup tells people to put `FIGMA_TOKEN` in `~/.zshenv` because agent shells are non-interactive (nrf `references/setup.md`).
- **Anti-hallucination prompt rules.**
  - "Never invent a component or container to 'use' an ambiguous string."
  - "Transcribe from the Figma screen, not from a 'similar' existing page."
  - When `Read` hands an image to a CDN, use a vision tool with an exhaustive, never "concise", prompt and re-query if it looks truncated (nrf `SKILL.md`, steps 4 and 5).

Maturity: **partial**.

- The scripts are solid and well commented.
- The only recorded journey, `request-nature-restoration-levy`, has no views in this repo: `app/views/request-nature-restoration-levy/` does not exist, and no commit in the history ever added it. It was built elsewhere, or never committed.
- The live `SKILL.md` was rewritten on 7 Aug 2026 to "build with the Prototype Kit, not around it". It forbids a journey registry and route-constants modules, and says to use `{% set serviceName %}`.
- `CLAUDE.md` says the opposite on both. Hand-coded journeys need a `journeys.yaml` entry and `app/config/<id>/routes.js`, and "`{% set serviceName %}` does not reach the layout header". `CLAUDE.md` explicitly calls the skill's docs "partly stale" and says to follow the repo's registration pattern.
- The repo-tailored variant survives as nrf `.ai/commands/figma-journey/SKILL-nrfprototype.md.old`.
- Neither version can output a content-engine journey (`content/<id>/journey.yaml` plus `pages/*.md`). The engine arrived a month after the skill.
- Related one-off: nrf `scripts/sync-to-figma.js` goes the other way. It diffs one hard-coded HTML view against one Figma frame and patches the Figma text nodes. Its file key and node are hard-coded.

### `/fix-journey-prompt`: lint the spec before generating

nrf `.ai/commands/fix-journey-prompt.md` (544 lines). Parameters: `journey`, `spec-file`.

**What it does:** edits the spec in place so `/journey-updates` has the best chance of producing working code first time. The user reviews `git diff` of the spec.

What it checks and fixes:

- **URLs:** every path under `/{journey}/`, lower case and hyphenated; generic names like `/confirm`, `/summary` and `/email` renamed with context.
- **No cross-journey links** unless the spec says so.
- **Data keys:** camelCase, specific (`lpaEmail`, not `email`), no collisions with keys already used in `app/views/{journey}/`.
- **Back links:** hard-coded paths, never `javascript:history.back()`.
- **Validation:** matches fields; no orphaned checks.
- **Persistence:** answers survive Back; filter the Kit's `_unchecked` checkbox entries.
- **Nunjucks whitespace** in dynamic sentences.
- **Markdown over HTML.** Only two pseudo-tags are allowed: `<green-banner>` (confirmation panel) and `<inset-text>`. Check-your-answers pages are written as markdown tables with a `[Change](url)` column.
- **Copy vs notes.** Implementation detail moves out of `#### Content` into `#### Implementation notes (not page copy)`.

Section 13 is a list of nine "known issues" that bit them before. It is effectively a retro turned into a linter.

Section 10 says do not change the page copy "unless it's to make … structural and functional fixes". This sits in tension with the later copy guard, which now gates `prompts/**/*.md`.

Maturity: **stale for new work**. It targets hand-coded journeys and the old `app/config/shared/journeys.js` registry.

### `/journey-updates`: spec to code

nrf `.ai/commands/journey-updates.md` (243 lines; the heading still says "Code Review Command"). Parameters: `journey`, `changes` (spec path).

What it tells the agent:

- Read the spec. List `Path:` entries with `grep`, list `app/views/{journey}/`, and diff the two to find new, deleted and changed pages.
- **Replace content blocks.** Copy each page's `#### Content` into the view verbatim, keeping template variables, form actions and classes.
- **House styling.** `govuk-heading-l` for every h1; `govukPanel` on confirmation pages; email-preview pages use links not buttons; bold reference labels; `| lower` on option values used mid-sentence; the button group sits inside the form.
- **Option order** follows the spec, not alphabetical. The file contradicts itself here: one bullet still says alphabetical.
- **Mandatory wiring checks.**
  - The journey is in `JOURNEYS`.
  - `app/config/{journey}/routes.js` exists.
  - Every `TEMPLATES` value and `res.render` target has an `.html` file.
  - `node -e "require('./app/routes/{journey}.js')"` exits 0.
- **Homepage.** Add a card to `app/views/index.html` by hand. This is now wrong: the homepage is generated from the registry (nrf `.cursor/rules/journeys-and-routes.mdc`, "never hand-edit `app/views/index.html`").

Maturity: **stale**. This was the core generator of layer 1.

### `/content-review`: audit the build against the spec

nrf `.ai/commands/content-review.md` (641 lines). Parameters: `view-path`, `spec-file`, `show-matches`.

- Produces a 12-section report:
  - journey flow table
  - page-by-page checks of title, content, data points, errors and conditional logic
  - missing and extra pages
  - route coverage
  - data model diff
  - GOV.UK and accessibility checks
  - compliance score by category
  - prioritised issues
  - a verdict
- The exit bar is 95% or above overall.
- It even includes an "Estimated Effort: 3-4 hours" line in its template.

Maturity: **stale** (one commit, Oct 2025). The content engine made it mostly redundant: copy lives in one place, and tests read copy from `content/`.

### `/sync-instructions`: write reality back into the spec

nrf `.ai/commands/sync-instructions.md` (253 lines). Not to be confused with syncing Claude and Cursor; the name is about syncing the spec ("instructions") with the built views.

- **Updates the spec** when labels, buttons, headings, hints, field names, links, paths or CSS classes differ.
- **Never updates the spec** for error messages, validation or conditional logic. It lists those for a person to decide.
- **New files** found in the build are listed, never added to the spec.
- Enforces the same markdown-over-HTML rules as `fix-journey-prompt`.
- Mentions Cursor's tool names (`search_replace`, `list_dir`, `read_file`), which shows it was written for Cursor.

This closes the loop: a developer tweaks a page by hand, then the spec catches up, so the next `/journey-updates` does not undo the tweak.

Maturity: **stale**.

### `/screenshot-prototype`: capture every page

nrf `.ai/commands/screenshot-prototype.md` (246 lines).

- Prefers the Playwright MCP tools (`browser_navigate`, `browser_fill_form`, `browser_take_screenshot`). Falls back to nrf `scripts/screenshot-capture.js`.
- The script holds a hand-maintained `PROTOTYPE_JOURNEYS` object with pages and form data. It covers only `nrf-estimate-1`, `nrf-estimate-2`, `lpa-approve-1`, `lpa-approve-3`, `nrf-estimate-4` and `nrf-quote-6`.
- Rule: map pages need `waitMs: 5000, fullPage: false`.

Maturity: **superseded**. For engine journeys, `npm run screenshot:journey <id>` (nrf `scripts/export-screens.js`) uses the same capture code as the tools page's "Export all screens as JPG" button. It supports `--mobile` and error-state captures, and needs no hand-written page list.

### `/code-review` and `/phase-review`

- nrf `.ai/commands/code-review.md`: a 15-area generic checklist, including "Python-Specific … PEP 8". It is not tailored to the prototype.
- nrf `.ai/commands/phase-review.md`: reviews "the NRF Impact Assessment Worker refactoring project", a Python strangler-fig refactor of `legacy/FullDFMScript250925.py`. That file is not in this repo, and never was. The command belongs to another NRF project and was added here alongside `code-review` and `journey-updates` (nrf commit `80569cd`).

Maturity: **unused here**.

## The spec-driven workflow (layer 1), end to end

This is what the commands and prompts add up to, as used from October 2025 to about July 2026:

1. **Frame the feature.** A BA pastes a `*-prompt-exploration.md` meta-prompt ("You are a senior business analyst…") into an LLM with the context and requirements. Out comes a user story: As a / I want / So that, BDD acceptance criteria, GDS interface design and technical design.
2. **Build the first cut.** A developer pastes `implement-new-feature.md` plus the user story into Cursor. It asks for understanding, codebase analysis, plan, build, then a verification checklist, and says "Follow the cursor rules. Do not add any unit tests."
3. **Write the journey spec.** A content designer or BA writes or updates `prompts/implementation/<nn>-<journey>-v<n>.md` (format below).
4. **Lint the spec:** `/fix-journey-prompt journey:<id> spec-file:<path>`, then review the git diff of the spec.
5. **Generate:** `/journey-updates journey:<id> changes:<path>`. This creates or patches `app/config/<id>/routes.js`, `app/routes/<id>.js` and `app/views/<id>/*.html`.
6. **Audit:** `/content-review <id> <spec>` for a compliance report.
7. **Hand-fix,** then `/sync-instructions` to fold the fixes back into the spec.
8. **Capture:** `/screenshot-prototype <id>` for the playback deck.

New design round: copy the spec to a new file with a bumped number and version, bump the journey id (`nrf-estimate-3` to `nrf-estimate-4`), and repeat. That is why the repo holds `nrf-estimate-1` to `-6`, `nrf-quote-4`, `-6`, `-7`, `-7-1`, and `lpa-approve-1` to `-4` (nrf `app/views/`).

## The prompts folder: all 40 files, grouped

### Group A: business-analyst meta-prompts (6 files)

Each starts "You are a senior business analyst working in a software delivery team in UK Government". Each asks for one fenced markdown user story with four fixed sections: user story, BDD acceptance criteria, interface design and technical design. Each ends with a verification checklist.

| File | Feature it frames |
| --- | --- |
| nrf `prompts/prototype-structure-prompt-exploration.md` | An index page listing experimental journeys (the prototype's own homepage) |
| nrf `prompts/developer-edp-search-prompt-exploration.md` | Developer finds whether a site is in an EDP and what the levy is |
| nrf `prompts/levy-calculation-prompt-exploration.md` | Levy calculator, quote and payment |
| nrf `prompts/lpa-verify-application-prompt-exploration.md` | LPA checks a levy was paid; includes a 290-line JSON Schema data model |
| nrf `prompts/ne-case-management-prompt-exploration.md` | Natural England staff case list, filters, CSV export, edit, audit; same JSON Schema |
| nrf `prompts/planning-data-analyser-prompt-exploration.md` | A data pipeline over planning.data.gov.uk with LLM enrichment (not a UI at all) |

### Group B: the user stories those produced (5 files)

| File | Shape |
| --- | --- |
| nrf `prompts/developer-edp-search-feature.md` | 7 BDD scenarios, interface design, URL structure |
| nrf `prompts/levy-calculation-prompt.md` | Became a full PRD: functional requirements FR1–7, non-functional NFR1–4, data models, business rules BR1–4 |
| nrf `prompts/lpa-verify-application-prompt.md` | 4 scenarios, 3 pages, form processing |
| nrf `prompts/ne-case-management-prompt.md` | 6 scenarios, 4 pages, full data model |
| nrf `prompts/planning-data-analyser-user-story.md` | 6 scenarios for an extract, enrich, analyse and CSV pipeline |

These fed the earliest spikes: `edp-search`, `lpa-verify`, `case-management` and `applications` (nrf `app/views/`; nrf `docs/README.md` describes them).

### Group C: generic implementation prompts (2 files, identical)

nrf `prompts/implement-new-feature.md` and nrf `prompts/prototype-structure-creation.md` have the same content (`diff -q` reports no difference). This is the "here is a PRD, analyse, plan, build, verify, follow the cursor rules, no unit tests" prompt.

### Group D: journey implementation specs (27 files)

nrf `prompts/implementation/`. One file per journey per design round. Written by Ali Salaman and Dan (Oct – Dec 2025), then MrMister-88 and Jonny Wyatt (Feb – Jun 2026), then Engin Gem (Jun – Jul 2026). Henry's one commit there (Sep 2026, `648f939`) added the map-pattern note to v6.3.

| Journey family | Files (journey id they target) |
| --- | --- |
| Quote or estimate | `quote-journey.md`, `quote-journey-v2.md`, `quote-journey-v3.md`, `01-quote-journey-v4.md` (nrf-estimate-1); `06-estimate-journey-v1.md` (nrf-estimate-3); `08-quote-journey-v2.md`, `quote-journey-v4.1.md` (nrf-estimate-4); `quote-journey-v4.2.md` (nrf-estimate-6); `quote-journey-v6.3.md` (nrf-quote-6) |
| Payment | `payment-journey-with-ref-v1.md`, `payment-journey-without-ref-v1.md`, `02-payment-journey-with-ref-v2.md`, `03-payment-journey-without-ref-v2.md` (nrf-estimate-1); `06-payment-journey-v1.md` (nrf-estimate-3); `08-payment-journey-v2.md`, `payment-journey-v4.1.md` (nrf-estimate-4) |
| Invoice | `04-invoice-journey-v1.md`, `04-invoice-journey-v2.md` (nrf-estimate-2) |
| Commit to use | `06-commit-journey-v1.md` (nrf-estimate-3); `08-commit-journey-v2.md`, `commit-journey-v4.1.md` (nrf-estimate-4); `commit-journey-v4.2.md` (nrf-estimate-6) |
| LPA approval | `05-lpa-journey-v1.md`, `07-lpa-journey-v1.md` (lpa-approve-1); `08-lpa-journey-v2.md` (lpa-approve-2); `09-lpa-journey-v3.md` (lpa-approve-3); `10-lpa-journey-v4.md` (lpa-approve-4) |

Sizes run from 298 to 1,080 lines; 19,324 lines across all 40 files (`wc -l`).

The spec format, which every file follows:

- **Journey Information:** name, description, route prefix (for example `nrf-estimate-4`), start page title, and sometimes an integration point ("starts from … when the user selects …").
- **One `###` section per page.** Each has:
  - a two-column table of Order number, Path, Title and Conditional page flow (for example "display if no is selected")
  - `#### Data points`: a pseudo-JSON object of fields with `type`, `required` and `values`
  - `#### Content`: a fenced block of page copy in markdown. `#` is the h1; bullets are options; `Hint text:` is a prefix; `{button}[Start now](url){/button}`; the pseudo-tags `<inset-text>` (37 uses) and `<green-banner>` (24 uses); check your answers is a markdown table
  - `#### Errors`: a table of description, error summary and error message
  - later files add `#### Implementation notes (not page copy)`, for example telling the agent to use the `nrf-quote-7` production map pattern and not the legacy map stacks (nrf `prompts/implementation/quote-journey-v6.3.md`)
- **A boilerplate tail:** Technical Requirements (file structure, route, view and data handling), and from v6.3 a session-key table. Then Implementation Instructions, Expected Output, and Notes ("focus on user experience over security").

### What the prompts reveal about the real workflow

- **The spec was the hand-off from content design to code.** Copy, fields, errors and branches all live in one markdown file per round, in a shape both a person and an agent can read.
- **Every design round was a fresh copy.** Versions accumulate as separate journeys and separate specs, never edits in place. That is the root of the "which version is latest?" problem the latest-version guard now solves.
- **Numbering drifted.** `04-` has two versions; `06-` and `08-` each hold several journeys; files named "v4.x" target `nrf-estimate-4` and `nrf-estimate-6`; three files keep the title "Create NRF Payment journey with reference" though they are not payment journeys. The numbers follow release rounds, not journeys.
- **The specs were tuned for the generator.** Markdown-only content, pseudo-tags, "Implementation notes (not page copy)" and the session-key tables all arrived after the generator kept getting things wrong (nrf commits `afa639b`, `5e9f2d7`).
- **Engineering detail leaked into the content designer's file.** That is the problem the content engine fixes: in `content/<id>/pages/*.md` the copy and the page's fields, options and errors are the running prototype, with no generation step.
- **No spec exists for any content-engine journey.** `nrf-quote-7`, `nrf-quote-7-1`, `nrf-request-to-use-1`, `-1-1`, `lpa-manage-1` and `assume-liability-1` have no file in `prompts/`. The only mention of `nrf-quote-7` is v6.3 pointing to its map pattern.
- **The early prompts were not only UI work.** The planning-data analyser asks for an ETL pipeline with LLM enrichment. This is a team using LLMs for discovery and analysis as well as for building the prototype.

## The Cursor rules

nrf `.cursor/rules/`. Eight were written by Ali Salaman and committed by Jonny Wyatt on 15 Apr 2026 (nrf commit `14a2bf9`, "Apply Ali S changes"). Jonny added `read-rules-first.mdc` the next day. Henry added `written-copy.mdc` in Sep 2026 (`7d61b58`).

Patched since by Henry where engine changes forced it (`project`, `journeys-and-routes`, `mapping-components`, Sep 2026), and once by Engin Gem (`validation-and-errors`, Jul 2026). `core-development`, `security`, `testing` and `views-and-templates` are unchanged since April.

| Rule | Applies | Says |
| --- | --- | --- |
| `read-rules-first.mdc` | Always | List and read `.cursor/rules/*.mdc` before any task |
| `project.mdc` | Always, `*.*` | Stack, folder tree, journey registry, "user journey first" |
| `written-copy.mdc` | Always, `content/**/*.md`, `prompts/**/*.md` | Never edit copy without explicit instruction; propose before and after wording; why the rule exists |
| `core-development.mdc` | `app/**/*.js`, `app/**/*.html` | Route constants, session handler pattern, naming |
| `journeys-and-routes.mdc` | `app/routes/**`, `app/config/**` | Three-file journey shape, registration, branching, back links |
| `views-and-templates.mdc` | `app/views/**` | Layouts, error pattern, button group rules, data binding |
| `validation-and-errors.mdc` | `app/routes/**`, `app/lib/**` | Re-render on error, exact prompt wording, shared validators |
| `mapping-components.mdc` | Map views, hooks, map JS | `@defra/interactive-map` as a Kit plugin, never vendored; legacy stacks left alone |
| `security.mdc` | `app/**` | Prototype security posture: mock auth, no secrets, safe redirects |
| `testing.mdc` | Test globs | Journey registry as single source; example assertions |

Each rule has good and bad code examples. The rules target the hand-coded journey shape. They say little about `content/`, which is where the work now happens.

## A designer's day, as it works now

Read from `git log`, `CLAUDE.md` and the hooks.

| Who | Tool | Typical task | Guard rails |
| --- | --- | --- | --- |
| Content designer (Helen) | Text editor and git; no Claude co-author line on any commit | Rewords pages in `content/<id>/pages/*.md`, hands off pages, updates shared pages; now and then changes engine code too (nrf commits `6d24750`, `8a58de1`) | None in her tool: the hooks act only inside Claude Code. The engine reloads the browser on save (nrf `app/lib/journey-engine/watch.js`) |
| Interaction designer (Henry) | Claude Code: Fable 5.1 in Sep 2026, then Opus 5.5 (1M context) | New journeys and versions, engine features, maps, tests, tooling | Copy guard, latest-version guard, `CLAUDE.md` |
| Earlier developers | Cursor, and Claude for Dan (40 commits, Nov – Dec 2025) | Spec to code with the slash commands | Cursor rules only |

Working norms written into nrf `CLAUDE.md`:

- **Commit straight to `main`.** The content designer pulls `main`, and pushing publishes the site. Only experiments get a branch. "Ask before each push."
- **Change the latest version** unless the user names an older one. Check the URL or screen wall in the screenshot.
- **Never touch copy unasked.** Propose exact before and after wording. Name every copy file changed in the summary.
- **Tests never hard-code copy.** They read it from `content/` with `copyOf(id)`.
- **Decide every new page's Back link,** including none for pages reached from an email.

There is no prompt library for this way of working. The "commands" now are tools inside the prototype, which another set of notes covers: the screen wall, flow diagram, compare and handoff at `/tools/journeys/<id>`; `npm run screenshot:journey`; `scripts/mural-flow.js` to draw a journey on a Mural board.

## Comparison: content-driven-prototype's `.claude`

cdp-proto is a 5-commit extraction (last commit 23 Oct 2026). It runs on Prototype Kit 14, govuk-frontend 6, Node 24, and is hosted on CDP (cdp-proto `CLAUDE.md`, "What this is").

| Feature | nrf | cdp-proto |
| --- | --- | --- |
| `CLAUDE.md` | 97 lines, NRF-specific (maps, LPA, levy) | 72 lines, generic engine guide; points to `content/README.md` as the reference |
| Cursor support | `.cursor/rules` (10) and `.cursor/commands` | None |
| `.ai/` shared commands | 7 commands and the Figma skill | None |
| Commands | 8, mostly for hand-coded journeys | 1: `/new-journey` (cdp-proto `.claude/commands/new-journey.md`) |
| Copy guard | `content/shared/**` and `prompts/**` | `content/shared/**` only; comment explains how to widen it to all of `content/` (cdp-proto `.claude/hooks/guard-written-copy.sh`) |
| Latest-version guard | Yes | No (added to nrf on 4 Nov, after the fork) |
| `prompts/` specs | 40 files | None: the content files are the spec |
| Figma tooling | Skill, scripts, `sync-to-figma.js` | None |
| Planning docs | None | `PLAN.md`, `ISSUES.md` |

### `/new-journey` in cdp-proto

Parameters: `id`, `spec` (a description or a file).

1. Read `content/README.md` and the worked example `content/apply-juggling-licence/`.
2. Ask if the spec is unclear. Never invent copy: write a visible placeholder (`[Hint about what counts]`) and list it in the summary.
3. Write `journey.yaml`: `id`, `serviceName`, `start`, `summaryPage`, a `homepage:` block, `session:` keys, and `preview.data` sample answers.
4. Write one `pages/<page>.md` per screen. Each question page has `errors.required` and a button. Branching options get an explicit `value:`. Back links are decided. Pages reachable from check your answers get `changeable: true`.
5. Put anything bespoke in `app/lib/<id>/hooks.js`. Sign in uses `...mockSignIn()`.
6. Check it:
   - `loadJourney('<id>')` throws with every problem listed
   - restart the dev server
   - look at `/tools/journeys/<id>` for the flow diagram and screen wall
   - run the smoke spec
   - run `npm run format`
7. Report: URL, pages created, placeholder copy, and anything the engine could not express.

This is the content-engine replacement for the old spec, lint, generate, audit and sync chain. The engine's loader does the job `/fix-journey-prompt` and `/content-review` used to do: it refuses broken flows, branch values no option can store, and Back links to email pages. Tests read copy from content, so there is nothing to drift.

## Contradictions and staleness a reader should know

| Where | Problem |
| --- | --- |
| nrf `.ai/commands/figma-journey/SKILL.md` versus nrf `CLAUDE.md` | Skill forbids a registry and route constants and uses `{% set serviceName %}`; `CLAUDE.md` needs both and says `set serviceName` does not reach the header |
| nrf `.ai/commands/figma-journey/journeys.json` | Records `request-nature-restoration-levy`, whose views are not in the repo |
| nrf `.ai/commands/journey-updates.md` | Says to hand-edit `app/views/index.html`; the homepage is generated |
| nrf `.ai/commands/journey-updates.md` | Says both "same order as the spec" and "alphabetical order" for options |
| nrf `.ai/commands/phase-review.md` | Refers to a Python script and phases from another repo |
| nrf `.claude/hooks/guard-written-copy.sh` | Its header comment still says it gates every copy file "under content/ or prompts/"; the regex gates only `content/shared/` and `prompts/` |
| nrf `CLAUDE.md`, "Where journey content comes from" | Still calls `prompts/implementation/*.md` the "source of truth" for every journey's flow and copy, yet no content-engine journey has a spec there |
| nrf `.ai/commands/figma-journey/SKILL.md`, "Wide screens" | Promises a text-layer `WIDE` fallback the extractor does not implement |
| nrf `.cursor/rules/testing.mdc` | Jest and supertest examples; the repo uses Playwright and `copyOf` |
| nrf `prompts/implementation/*` | The copy guard gates these, but `/fix-journey-prompt` and `/sync-instructions` exist to edit them; each run would now prompt |
| nrf `scripts/screenshot-capture.js` | Hand-listed journeys stop at `nrf-quote-6` |

## What this means for us

Our designer tooling is the workspace `prototype` skill (`.claude/skills/prototype/SKILL.md` and its `references/`), routed by intent ("change the words", "match the design", "research session", "build it for real"). The plants prototype adds `trade-imports-plants-prototype/.claude/rules/` (copy, designer-sets, ownership, prototype-seed, templates) and `AGENTS.md`. The Heroku prototype has only `GB-notification-service/.claude/launch.json`.

| Idea from NRF | Worth taking? | Why |
| --- | --- | --- |
| Copy guard hook (ask before writing shared copy) | Yes | Cheap and hard. Our copy rules are prose only (`trade-imports-plants-prototype/.claude/rules/copy.md`). Point it at our shared copy files (`src/server/app/shared/copy.en.js` and `copy.cy.js`) |
| Latest-version guard | Yes, adapted | Our equivalent is "which design set or branch"; a hook can ask when a write targets a set that is not the one in play |
| "Name every copy file you changed" in the summary | Yes | Makes copy changes visible to the content designer |
| Figma fingerprint, reconcile and update-not-rebuild | Yes, as an idea | Our `match-the-design` reference could record frame hashes the same way, so a second run patches only what moved |
| Text inventory plus fidelity audit | Yes | Turns "looks like the Figma" into a pass or fail per page |
| `.ai/commands` symlinked into `.claude` and `.cursor` | Only if a designer uses Cursor | Simple and works, but the hooks do not cross over |
| Spec-to-HTML commands and the `prompts/implementation` format | No | NRF itself moved away from them; the content engine and `/new-journey` replaced them |
| BA meta-prompts | No | Our requirements pipeline already does this, with provenance |

## Added by the checker

Points the first pass missed, each checked against the source.

| Point | Why it matters | Evidence |
| --- | --- | --- |
| The hooks only bind people working in Claude Code | Helen's own commits, including some to `content/shared/`, never pass through either guard. The copy guard protects her words from Claude, not from anyone else | nrf `.claude/settings.json`; `git log --author=Helen --name-only` shows 16 file changes under `content/shared` |
| The copy guard's Bash check only fires on writing commands, and takes the first copy path it finds | `node -e` or `python` writes slip through; a command naming a journey page first and a shared page second is not caught | nrf `.claude/hooks/guard-written-copy.sh`, `mutating` and the `head -n1` path extraction |
| The latest-version guard asks once per command, for the first older journey it finds | A Bash command touching two older versions names only one | nrf `.claude/hooks/guard-latest-version.sh`, `check` returns after the first hit |
| Version families today | quote (7, 7.1), request-to-use (1, 1.1), lpa (version 5), assume-liability (1). Only the first two have a newer version for the guard to point at | `homepage:` blocks in nrf `content/*/journey.yaml` |
| `journey-updates` names the old registry as well as the old homepage | It says to register in `app/config/shared/journeys.js`; hand-coded journeys are now listed in `journeys.yaml`, which `journeys.js` loads | nrf `.ai/commands/journey-updates.md` item 7; nrf `.cursor/rules/journeys-and-routes.mdc` line 10 |
| Helen does more than copy | A few of her commits change the engine: a check-your-answers checkbox across loader, router and views, and 119 lines of screen-wall JavaScript | nrf commits `6d24750`, `8a58de1` |
| cdp-proto's copy guard is a cut-down copy of nrf's | Same script, regex narrowed to `content/shared/` (no `prompts/` there), with a comment saying how to widen it to all of `content/` | `diff` of nrf and cdp-proto `.claude/hooks/guard-written-copy.sh` |

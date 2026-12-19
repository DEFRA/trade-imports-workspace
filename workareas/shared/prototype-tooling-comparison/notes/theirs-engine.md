# Their journey engine: how content-driven-prototype works

Notes on `DEFRA/content-driven-prototype`, the "fresh" version of the Nature Restoration Fund (NRF) team's prototype setup.

Read from a clone at commit `9d3aba0` (23 October 2026, 5 commits, all on one day, no PRs or issues).

Every path below is prefixed with the repo name, `content-driven-prototype/`.

I read the code; I did not run it. The checkout has no `node_modules` and the brief forbids installing.

## Summary

- It is a **GOV.UK Prototype Kit 14** app with a **journey engine** bolted on: about 5,900 lines of plain JavaScript in `content-driven-prototype/app/lib/journey-engine/`.
- A journey is **one folder**: `content/<id>/journey.yaml` (flow and logic) and `content/<id>/pages/<page>.md` (copy). No HTML, no route file, no registry entry.
- **Copy and logic are split on purpose.** A content designer edits `pages/*.md` only. Branching compares stable option `value`s, never labels, so rewording never changes the flow.
- **Every request re-reads the content** (cached on file modification times), and a file watcher pokes browser-sync. Save a file and the open tab reloads. A new journey folder, a journey broken at boot, a `basePath` change or a hook change needs a restart.
- **The loader is strict.** It refuses a journey with a broken `next`/`back`/`guard` rule, an unknown page, a branch on a value no option stores, a copy variant that changes type, option values, fields or session key, or a Back link to an email page.
- Every problem is listed at once, on the homepage card and in the error for any request to that journey. A journey broken at boot is skipped with no console line.
- **Conditions are YAML objects, evaluated by a fixed operator table.** Nothing is evaluated as code. The one string form is `:::if` in page bodies, which is split into words and turned into the same object.
- Bespoke behaviour lives in **hooks**, `app/lib/<id>/hooks.js`, keyed by page id. Developers own those.
- Around the engine: a **tools page** per journey (flow diagram, live screen wall, scenarios, compare, JPG export), **copy variants** (`page~b.md`), **live scenarios**, **mock One Login and Government Gateway**, a **staff layout**, **research aids**, and **design handoff** (dated, git-tagged, frozen URLs).
- It runs on **Defra's CDP** from the CDP prototype template. The publish workflow bakes git history into the image, because the deployed container has no `.git`.
- **Main limits:** no date input, no conditional reveals, no add-another or repeating lists, no task list, no computed values in copy, no real data. Each of those means a hook or a hand-written `type: custom` template.

## 1. Where it sits

| Layer | What | Where |
| --- | --- | --- |
| Platform | GOV.UK Prototype Kit 14.0.1, Express 5, Nunjucks, govuk-frontend 6.6.0, Node 24 | `content-driven-prototype/package.json`, `content-driven-prototype/.nvmrc` |
| Engine | Loader, router, flow graph, markdown renderer, validation, back links, handoff history, snapshots, screenshots | `content-driven-prototype/app/lib/journey-engine/*.js` |
| Engine views | One Nunjucks template per page type, plus partials | `content-driven-prototype/app/views/journey-engine/*.html` |
| Content | Journeys, shared pages, mock sign-in pages | `content-driven-prototype/content/` |
| Hooks | Per-journey code | `content-driven-prototype/app/lib/<id>/hooks.js` |
| Registry | Homepage tabs, hand-coded journeys | `content-driven-prototype/app/config/shared/journeys.yaml`, `journeys.js` |
| Tools | Flow diagram, screen wall, export, compare, handoff marks | `content-driven-prototype/app/routes/tools.js`, `app/views/tools/` |
| Hosting | CDP Dockerfile and Publish workflow | `content-driven-prototype/Dockerfile`, `.github/workflows/publish.yml` |

Engine dependencies are small: `js-yaml`, `markdown-it`, `markdown-it-container`, `multer` (uploads), `archiver` (zip export), plus Playwright as a dev dependency for the JPG export (`content-driven-prototype/package.json`).

The engine is meant to stay journey-agnostic so it can become an npm package later (`content-driven-prototype/CLAUDE.md`, "Architecture"; `content-driven-prototype/PLAN.md`, "Distribution decision").

## 2. Boot: how journeys get mounted

The kit loads `app/routes.js`. That file (`content-driven-prototype/app/routes.js`):

1. Requires `app/lib/session-store.js` first (see section 11).
2. Adds a middleware that sets `currentPath`, `currentUrl` and `participantHref` for the footer.
3. Mounts the research, homepage and tools routers.
4. Mounts any hand-coded journeys listed in `journeys.yaml` (`app/routes/<id>.js`, the plain kit way).
5. For every content journey that loaded without error, calls `createJourneyRouter(router, id, hooksFor(id))`. `hooksFor` requires `app/lib/<id>/hooks.js` if it exists, else `{}`.
6. Mounts the frozen handoff routes (`/handoffs/...`).
7. Records which ids mounted, so the homepage can tag a journey added since boot "Restart to mount".
8. Starts the content watcher.

The journey list comes from `content-driven-prototype/app/config/shared/journeys.js`:

- Discovers every `content/<id>/journey.yaml` (`getJourneyIds` in `loader.js`).
- Merges them with hand-coded entries from `journeys.yaml`. A registry entry wins on an id clash.
- A journey that fails to load becomes an error card with `status: error` and is **not mounted**. Fixing it needs a restart to mount it.
- Each content journey's card comes from its own `homepage:` block (family tab, version, status, title, description, "Design changes" bullets).
- Families are the homepage tabs, from `journeys.yaml`. A versioned family shows the highest version as the main card and older ones under "Previous versions".

`createJourneyRouter` (`router.js`, end of file):

- Loads the journey once to fix its `basePath`.
- Runs any hook `routes(router, journey)` functions once, journey-wide and per page. Returned names (such as `SIGN_OUT`) are added to `journey.routes`.
- Mounts **one dispatcher** under `basePath`. On every request it calls `loadJourney(id)` again and resolves the page by path.

## 3. The page file format

One markdown file per screen: `content/<journey>/pages/<page-id>.md`.

The file name is the page id, and the page id is the URL (`/<journey>/<page-id>`).

A file has YAML front matter between `---` lines, then markdown body (`parseMarkdownFile` in `loader.js`).

```markdown
---
type: radios
hint: Count the most you can keep in the air for 10 catches in a row.
options:
  - label: 3 or more
    value: three-or-more
  - label: None - I cannot juggle
    value: none
errors:
  required: Select how many balls you can juggle
button: Continue
---

# How many balls can you juggle?
```

Source: `content-driven-prototype/content/apply-juggling-licence/pages/how-many-balls.md`.

### Heading and title

- The first non-blank line, if it is `# Heading`, becomes the page heading and is taken out of the body (`extractHeading` in `markdown.js`).
- An `# H1` further down still names the page (`headingInBody`), so a page can put a notification banner above its heading. See `content-driven-prototype/content/shared/government-gateway/government-gateway-sign-in.md`.
- `title` in front matter overrides the browser tab title only.
- `caption` puts grey text above the heading on content, radios, form, select and check-answers pages (`_caption.html`).

### Page types

Defined in `TYPES` and `TEMPLATE_BY_TYPE` in `content-driven-prototype/app/lib/journey-engine/loader.js`.

| `type` | Template | Question? | Settings |
| --- | --- | --- | --- |
| `start` | `start-page.html` | No | `title`; a `:::button` block in the body posts to the page |
| `content` | `content.html` | No | `title`, `actions` |
| `radios` | `radios.html` | Yes | `hint`, `options` (each with optional `hint`), `errors`, `button`, `bodyFirst` |
| `checkboxes` | `checkboxes.html` | Yes | as radios, plus `link` or `destructive` actions beside the button |
| `input` | `input.html` | Yes | `hint`, `errors`, `button`, `width`, `label`, `autocomplete`, `spellcheck`, `inputType` |
| `number` | `input.html` | Yes | as input; a text input with `inputmode="numeric"`; `min`/`max` |
| `email` | `input.html` | Yes | as input; format check |
| `textarea` | `textarea.html` | Yes | `lines`, `maxLength` (adds a character count), `optional` |
| `password` | `password.html` | Yes | Show/Hide toggle; meant to be never stored |
| `form` | `form.html` | Yes | `fields:` list, several inputs on one page |
| `select` | `select.html` | Yes | `label`, `placeholder`, `options` |
| `file-upload` | `file-upload.html` | Yes | `accept`, `maxSize` (in `journey.yaml`); stores the file name only |
| `check-answers` | `check-answers.html` | Only with a declaration | `rows`, `actions`, optional declaration checkbox (`options` + `field`) |
| `confirmation` | `confirmation.html` | No | `panel: { title, body }` |
| `document` | `document.html` | No | Full width, no banner, no back link (certificates, letters) |
| `custom` | the `template` you name | Developer's | `hint`, `errors` and `text:` named strings still come from the page file |

`QUESTION_TYPES` in `loader.js` drives validation and session writing.

A question page (other than `form`) must have a `field`. The loader refuses it otherwise.

### Options: labels and values

- Each option has a `label` (copy) and an optional `value` (the stored short name). A bare string option uses itself for both (`buildPage` in `loader.js`).
- The session stores the `value`. Anywhere the answer is printed (`{{ ballCount }}`), the renderer swaps in the label (`answerLabels` in `loader.js`, `toLabel` in `markdown.js`).
- `answerLabels()` reads **every** journey, so a page borrowed from another journey still prints labels.
- `store:` on the page entry in `journey.yaml` maps an option value to a different stored value (booleans, say). The guide prefers `value` on the option.

### Form pages (several fields)

From `buildFields` in `loader.js` and `form.html`:

- Each field: `name` (kebab-case), `label`, optional `hint`, `optional`, `width` (number or `two-thirds` and so on), `autocomplete`, `type` (`text`, `tel`, `email`, `textarea`, `password`), `maxLength`, `rows`, and its own `errors`.
- Answers are stored together as **one object** under the page's `sessionKey`, keyed by the camelCase field name (`applicantDetails.fullName`).
- On a failed submit the form redraws with what was typed (`values` in the model).
- " (optional)" is appended to an optional field's label automatically.
- A page of password-only fields sets `remember: false` and names fields with a leading `_`, so neither the engine nor the kit keeps them.

### Errors

From the header comment of `content-driven-prototype/app/lib/journey-engine/validation.js`:

| Key | When |
| --- | --- |
| `required` | nothing entered, selected or uploaded |
| `invalid` | not a number |
| `whole` | not a whole number |
| `min` / `max` | number out of range |
| `format` | email in the wrong shape |
| `tooLong` | over a textarea's `maxLength` |
| `tooLarge` | file over the size limit |
| `wrongType` | file extension not allowed |
| `empty` | zero-byte file |
| `uploadFailed` | any other upload problem |

- A missing key falls back to `required`, then to "There is a problem". An email page with no `errors:` at all gets engine wording ("Enter your email address", `validateEmail` in `validation.js`).
- Every message is the content designer's. The rule in `content-driven-prototype/CLAUDE.md` is "never hard-code wording in code".
- The error summary links to `#<field>` (`_error-summary.html`). Form pages list one link per missing field.
- Only these checks exist. There is no pattern, length-minimum, date, postcode or cross-field validation without a hook.

### Markdown body

Rendered by `markdown-it` with HTML switched off (`createMarkdown` in `markdown.js`). Every element gets its GOV.UK class:

- `#`/`##`/`###` to `govuk-heading-l/m/s`; paragraphs `govuk-body`; lists `govuk-list--bullet`/`--number`; `---` a section break; links `govuk-link`.
- A link whose text ends "(opens in new tab)" gets `target="_blank"`.
- Tables become `govuk-table`. A body row whose first cell is all bold becomes a row header (`th scope="row"`). A right-aligned column (`---:`) becomes `--numeric`.
- `./page-id` in a link resolves to a page of whichever journey is rendering the file, so a shared page can link to a sibling.
- `./$next` resolves to where the page's own `next` rules lead for this session.
- `{{ answer }}` inside a link address is filled in and URL-encoded.

### Blocks

`:::` containers, from `markdown.js`:

| Block | Output |
| --- | --- |
| `:::inset` | inset text |
| `:::details Summary` | details component |
| `:::warning` | warning text (paragraphs joined with `<br>`) |
| `:::panel Title` | confirmation panel |
| `:::button Start now` | start button in a form posting to the page |
| `:::notification Title` | notification banner |
| `:::after-button` | everything after it renders below the page's button |
| `:::if key` / `:::if key equals value` / `:::if not key` | conditional block |
| `:::map key` | inline SVG of a GeoJSON polygon in the session (NRF residue; no basemap here) |

- `:::if` takes `key`, `not key`, or `key <operator> value` with any operator from section 4. `in`/`notIn` take a comma list (`parseIfParams`). The words are turned into a condition object; an unknown operator is not reported and is treated as passing.
- Conditionals are marked with NUL-delimited tokens during rendering, then stripped by a stack-based pass, so they nest (`applyConditionals`).
- A conditional bullet would split a list in two. `mergeAdjacentLists` stitches it back.
- A block containing another block uses four colons (`::::after-button`).

### Placeholders

`{{ ... }}` is substituted **after** markdown rendering, HTML-escaped (`interpolate`, `resolveExpression` in `markdown.js`).

| Form | Example |
| --- | --- |
| Dotted path | `{{ applicantDetails.fullName }}` |
| Fallback chain | `{{ applicantEmail or "user@example.com" }}` |
| Filters | `lower`, `upper`, `capitalize`, `plural` |
| Plural | `{{ yearsJuggling \| plural "year" }}`, `plural "person" "people"` |
| List answers | joined with ", " |

This is not Nunjucks. There is no arithmetic, no date or currency formatting, and no loop.

## 4. The `journey.yaml` flow language

Example: `content-driven-prototype/content/apply-juggling-licence/journey.yaml`.

### Journey-level keys

From `build` in `loader.js`:

| Key | What it does |
| --- | --- |
| `id`, `name`, `serviceName` | identity; service name in the header and `<title>` |
| `start` | first page id (default `start`) |
| `basePath` | mount path (default `/<id>`); needs a restart to change |
| `summaryPage` / `summaryPages` | pages with Change links; `$summary` returns to whichever one the user came from |
| `session` | every key the journey writes; `clears: $session` expands to it; live scenarios clear it |
| `signedIn` | a condition; the header shows Sign out when it holds |
| `preview.data` | sample answers for every page |
| `preview.signedInFrom` | pages signing in leads to, so the signed-in header shows only from there |
| `scenarios.columns` | extra columns on the tools page's Scenarios tab |
| `groups` | titles for page groups on the tools page |
| `homepage` | the homepage card |
| `layout` | default layout for every page |
| `participant: staff` | the Participant details box speaks to the participant |
| `header` | the staff layout's organisation, home page, account and menu links |

### Page entry keys

From `buildPage` in `loader.js` and the guide's "For developers" section in `content-driven-prototype/content/README.md`:

| Key | What it does |
| --- | --- |
| `id` | page id, URL, file name |
| `field` | form field name (kebab-case); can also sit in front matter |
| `sessionKey` | session key; defaults to camelCase of `field` |
| `next` | a page id, or a rule list |
| `back` | a page id, a path, or a rule list; `[]` means no Back link |
| `guard` | a condition plus `redirect`; failing it on GET redirects |
| `set` | values written on submit (also allowed on a rule) |
| `clears` | keys deleted on submit, or `$session` |
| `store` | map an option value to the stored value |
| `changeable` | reachable from check your answers with `?change=true` |
| `shared` | `true` reads `content/shared/pages/<id>.md`; `<folder>` reads `content/shared/<folder>/<id>.md` |
| `group` | puts the page in a tools-page group |
| `handoff` | `YYYY-MM-DD`, the date it was handed to development |
| `handler: custom` | marks a page with hooks; also lets a page with no `next` accept a POST |
| `template` | the view for `type: custom` |
| `layout`, `serviceName` | per-page overrides |
| `remember: false` | never write the answer to the session |
| `accept`, `maxSize`, `min`, `max` | upload and number limits |
| `research` | facilitator links in the footer |
| `preview` | page-level sample data, a label, a description and `variants` |

### Rules

From `normaliseRules` in `loader.js` and `firstMatch` in `expressions.js`:

```yaml
next:
  - when: { key: ballCount, equals: none }
    goto: ineligible
  - when: { key: $navFromSummary, truthy: true }
    goto: $summary
  - goto: juggling-objects
```

- **First matching rule wins.** A rule with no `when` always matches.
- `next` must end with a default (no `when`). `back` may not, and then no rule matching means no Back link.
- A bare string is shorthand for `[{ goto: <string> }]`.
- `goto` can be: a page id; `$summary`; or an absolute path (`/other-journey/page`), which is an **exit**. The engine does not check that an exit's target exists.
- `set` on a rule is applied when it fires.
- `return: <page>` on a rule or action that exits to another journey brings the user back (see "Borrowing" below).

### Conditions

From `content-driven-prototype/app/lib/journey-engine/expressions.js`:

- A condition is a YAML object: one `key` plus one or more operators. Several operators on one condition are ANDed.
- `key` is a dotted path into session data (`account.accountType`), or a `$name` engine value.
- Operators: `equals`, `notEquals`, `in`, `notIn`, `gt`, `gte`, `lt`, `lte`, `between` (`[a, b]`), `truthy`, `falsy`, `isSet`.
- Combinators: `all: [...]`, `any: [...]`, `not: {...}`.
- Equality is loose: different types compare as strings. Numbers are parsed with `parseFloat`.
- Engine values resolve to fields of the request context: `$navFromSummary`, `$isChange`, `$preview`, `$borrowed`. (`resolveKey` reads any context field, so `$embed` and `$variant` also work, undocumented.)
- `validateCondition` checks the shape on load: unknown operators, missing key, missing operator. It runs only on `next` and `back` rules, `guard` and `signedIn`.
- Check-answers row conditions (`rows[].when`, row `value` choices, row `change` rules, `changeHidden`) and `:::if` lines are **not** shape-checked. `evaluate` skips an operator it does not know, so a typo there (`equal` for `equals`) makes the condition always true.
- `describeCondition` turns a condition into words for diagram edge labels ("ballCount is none").

Conditions are used in: `next`, `back`, `guard`, `signedIn`, check-answers `rows[].when`, row `value` choices, row `change` rule lists, `changeHidden` choices, and `:::if`.

### Branch-value checking

`validateChoiceValues` in `loader.js` is the cleverest guard.

- It collects every value each radios or checkboxes page can store (after `store:`), plus values written by `set:`.
- It checks every `equals`, `notEquals`, `in` and `notIn` literal against them, in `next`, `back`, `guard`, rows, row values, change rules, `changeHidden` and `:::if` lines in the body.
- It checks the journey's `preview.data` sample answers too, item by item for checkbox lists.
- It does not check a page's own `preview.data`, preview variants' `data`, or `:::if` lines in copy variant files (`page~b.md`): it walks only each page's default copy.
- It refuses the journey with a message naming the page and the stored values.

It skips keys starting `$`, dotted keys, keys only hooks write, and `select` pages (treated as fixtures).

### Back links

From `content-driven-prototype/app/lib/journey-engine/back-link.js`, in order:

1. `back` in `journey.yaml`: id, path or rules (rules can use `$navFromSummary`, `$isChange`, `$borrowed`, `goto: $summary`).
2. A `changeable` page reached from a summary page goes back to that summary page.
3. Confirmation pages and `document`-layout pages have none.
4. The start page goes back to the prototype homepage (`/`).
5. Otherwise, the **first page in file order whose `next` leads here**.

This is static, not browser history. A page reached by several routes gets the first one unless `back` rules say otherwise.

The loader refuses a page whose Back link would lead to a `layout: email` page (`validateEmailBackLinks`). The guide asks authors to decide every page's Back link.

### Check your answers and change detours

Rows, from `content-driven-prototype/content/apply-juggling-licence/pages/check-your-answers.md` and `resolveRow` in `router.js`:

```yaml
rows:
  - heading: Your juggling          # starts a titled group of rows
  - key: Years juggling
    value: '{{ yearsJuggling | plural "year" }}'
    change: years-juggling         # Change link target
    changeHidden: how many years you have been juggling
  - key: Business name
    value: '{{ account.businessName }}'
    when: { key: account.accountType, equals: company }
  - key: Address
    value:
      lines: ['{{ address.line1 }}', '{{ address.postcode }}']
  - include: shared-rows           # rows from partials/shared-rows.md
```

- `value` can be a string, `{ lines: [...] }` (empty lines dropped), or `{ when, then, else }` where `else` can nest.
- `change` can be a page id, an absolute path (another journey), or a rule list.
- A Change link is `<target>?change=true&nav=<summary page>`.
- The target carries `isChange` and `navFromSummary` as hidden inputs (`_change-inputs.html`), so the POST knows where to return.
- A page's `$navFromSummary` rule then does `goto: $summary`.
- A detour that moves to another page of the journey keeps the `change` and `nav` parameters, so a change can chain over several pages before returning (`withChangeDetour`).
- A drop-out page reached during a detour keeps the way back too, so its Back link returns into the detour (`stayInDetour`).
- `partials/<name>.md` holds `rows:` that several pages share. A partial may not include another (`expandRows`).
- A check-answers page can carry a declaration checkbox (`options` + `field`). It is validated like checkboxes. A copy variant may drop it.

### Borrowing a page from another journey

From `content-driven-prototype/content/README.md`, "Borrowing a page from another journey", and `buildContext` in `router.js`:

- A Change link or exit to `/other-journey/page` carries `?nav=/this-journey/summary`.
- `nav` is honoured only if it resolves to a page of a mounted journey (`resolveSummaryPath` in `loader.js`), so it cannot redirect off-site.
- The borrowed page wears the borrowing journey's header, service name and signed-in state (`returnJourney` in `buildModel`). URL, session keys and hooks stay its own.

### Shared pages

- `shared: true` reads `content/shared/pages/<id>.md`; `shared: one-login` reads `content/shared/one-login/<id>.md`.
- The shared file carries its own `type`, `field`, `sessionKey`, `options` and `errors`. Each journey decides only the flow.
- A page cannot be both shared and have a local file of the same name. The loader refuses.
- Editing a shared file reloads every journey: shared folders are part of every journey's cache signature (`signatureFor`).

## 5. Request handling

All in `content-driven-prototype/app/lib/journey-engine/router.js`.

### Dispatch

`dispatch(journey, basePath, hooks, req, res, next)`:

1. Find the page whose path matches the request (`pageForRequest`). No match: `next()`.
2. Swap in a copy variant if one is asked for (`copyVariantFor`, section 8).
3. GET or HEAD: start a live scenario if `?_scenario=` names one, else `handleGet`.
4. POST on a page that can accept one (`hasPost`: it has `next`, or `handler: custom`, or is a question type): `handlePost`.

The frozen handoff routes reuse the same `dispatch` with a journey loaded from a snapshot (`content-driven-prototype/app/routes/handoffs.js`).

### Context

`buildContext` builds `ctx` for hooks, conditions and rendering:

- `data`: `req.session.data`, or a deep copy of the sample answers when `?preview=1` on a GET.
- `body`, `file` (multer), `query`.
- `preview`, `embed` (`?embed=1`: no research footer), `previewError` (`?error=1` or `?error=<key>`), `variant`.
- `isChange`, `navFromSummary`, `returnJourney`, `borrowed`.

It also **scrubs** engine control keys (`preview`, `change`, `nav`, `error`, `variant`, `isChange`, `navFromSummary`) from the session, on every GET and POST of a journey page. The kit's auto-store copies every query and body key into session data, so these would otherwise leak.

`copy` and `errors` are left in the session on purpose: they are the session-wide research switches.

### GET

`handleGet`:

1. `hooks.context(ctx)` (journey-wide).
2. On a summary page opened with `?preview=1` (not embedded), copy the sample answers into the session, so Change links work from a shared link (`keepSampleAnswers`).
3. `hooks.preview(...)` on a preview.
4. Guard check (skipped in preview). On failure, redirect to `guard.redirect`. A frozen handoff copy instead re-opens the page with `?preview=1`.
5. `hooks[page].load(ctx)`: may redirect.
6. Build the model (`buildModel`), with all copy interpolated (`renderContent`).
7. `hooks[page].get(ctx, model)`: may enrich the model or redirect.
8. `res.render(page.template, model)`.

### POST

`handlePost`:

1. Run multer first for `file-upload` pages (memory storage, size limit from `maxSize`, default 2 MB).
2. `hooks.context(ctx)`.
3. Validate: the page hook's `validate(ctx)` if present, else `validatePage`.
4. On failure: re-render the same page with the error (or every field error on a form). `getOnError: true` on the hook re-runs its `get`. With errors switched off for the session, the typed value is kept and blanks are filled from sample data instead (`lenientValue`).
5. Write the answer to `data[sessionKey]` (through `store:`). An upload stores only `originalname`.
6. Apply page `set`, then `clears`.
7. `hooks[page].process(ctx, value)`: may return `{ error }` (re-render) or `{ redirect }`.
8. First matching `next` rule. Apply its `set`. Resolve `$summary`, keep a change detour, append `return`.
9. Save the session, then `303` redirect.

No rule matched: redirect back to the page itself.

### The render model

`buildModel` gives every template: `journey` (id, basePath, service name, resolved staff `header`, participant mode), `page` (id, path, type, layout, field, sessionKey, research links), `data`, `content` (interpolated copy, rendered body split at `:::after-button`, option items with `checked`, fields, row groups, resolved actions, panel), `backLink`, `error`/`errors`, `signedIn`, `account`, `preview`, `embed`, `copy`, `frozen`.

### Actions

From `_actions.html` and `_question-actions.html`:

- Kinds: `submit` (default), `secondary`, `warning`, `start`, `link`, `destructive`.
- A `submit` or `secondary` action with `goto` is a link styled as a button ("Create your GOV.UK One Login").
- On question pages only `link` and `destructive` actions show, beside the page's own button.
- An action can carry `hidden` (visually hidden text) and `return`.

## 6. Session data

- All state is `req.session.data`, the kit's file-backed session store under `.tmp/sessions/` (`content-driven-prototype/CLAUDE.md`, "Session and validation").
- Form fields are kebab-case, session keys camelCase.
- The kit's auto-store also copies the raw kebab-case body fields into the session. Fields starting `_` are skipped by the kit. The engine writes the camelCase key itself.
- A failed POST on a single-input page redraws `data[sessionKey]` (the last saved answer), not what was just typed (`input.html`, `value: data[page.sessionKey]`). Form pages do keep what was typed.
- Query flags the kit stores in session drive research switches: `?errors=false`, `?research=false`, `?copy=b`.
- "Clear data" in the kit footer wipes everything, including the participant.
- `content-driven-prototype/app/data/session-data-defaults.js` is the kit's usual defaults file.

## 7. Loading, caching and hot reload

### Loading

`loadJourney(id, { contentDir, basePath })` in `loader.js`:

- Builds a **signature** from the modification time of `journey.yaml`, every file in `pages/` and `partials/`, and every file in every folder under `content/shared/`.
- Returns the cached definition if the signature matches, else rebuilds (`build`).
- `build` reads the YAML, builds every page, validates targets, scenario columns, choice values and email Back links, and warns about page files `journey.yaml` does not list.
- Any problem throws one error listing all of them: "Journey 'x' has 3 problem(s): ...". It shows on the homepage card and as the request's error; nothing logs it at boot.
- Hook routes survive a content reload (`hookRoutes` copied across).
- `contentDir` lets the same loader read a snapshot folder, which is how frozen handoffs work.

Cost: every request stats every content file. `answerLabels()` loads every journey on every interpolation. Fine at prototype scale.

Risk: `answerLabels()` does not catch a load error. While any journey folder under `content/` is broken (a half-saved `journey.yaml`, a new unmounted folder), every page of every content journey fails to render, not just the broken one (`answerLabels` in `loader.js`, called through `fill` in `markdown.js`).

### Hot reload

From `content-driven-prototype/app/lib/journey-engine/watch.js`:

- The kit's nodemon restarts on `app/**/*.js`. Its browser-sync reloads on `app/views`, `app/assets` and `.tmp/public`. Neither watches `content/`.
- `watchContent` uses `fs.watch(content/, { recursive: true })`, debounced 150 ms.
- On a change it writes a timestamp to `.tmp/public/journey-engine-reload.txt`. Browser-sync sees that and reloads the open tab.
- Development only (`NODE_ENV` unset or `development`).
- `skipReload(file)` suppresses one reload for a write the app makes itself (the handoff marks).

### What needs a restart

| Change | Restart? |
| --- | --- |
| Copy, options, errors, buttons in `pages/*.md` | No |
| Rules, guards, session keys in `journey.yaml` | No |
| Adding or removing a page | No |
| Copy variant files | No |
| A new journey folder | Yes (it is mounted at boot) |
| A journey that was broken at boot, now fixed | Yes |
| `basePath` | Yes |
| Hooks (`app/lib/<id>/hooks.js`) | Yes, though in dev nodemon restarts on `app/**/*.js` by itself |

## 8. Copy variants (`~b` files)

From `buildCopyVariants` and `checkCopyOnly` in `loader.js`, and `copyVariantFor` in `router.js`.

- A sibling file `pages/<id>~<name>.md` is another version of the page's copy. Names are lower-case letters, digits and hyphens.
- It is built from the **same `journey.yaml` entry**, so it keeps the page's id, path, rules and session key.
- Front matter adds `variant:` (label on the tools page), `description:` (Scenarios tab) and `sample:` (which preview variant to show it with).
- **The loader refuses a variant that changes these parts of the logic**: a different `type`, different option values (order may change), different form field names, or a different `field`/`sessionKey` (including `remember: false`, which drops the session key). Exception: a check-answers variant may drop its declaration checkbox.
- It also refuses a `sample:` that names no preview variant of the page.
- It does **not** check other front matter that changes behaviour: `optional`, `maxLength`, `min`/`max`, `accept`, a form field's `type` or `optional`, check-answers `rows` (with their `when` and `change`), `actions`, or `:::if` lines in the body.
- Shared pages vary the same way, with the file beside the shared file.

How a variant is chosen, per request:

| Ask | Scope |
| --- | --- |
| `?_copy=b` | this request only; the kit never stores `_` keys |
| `?copy=b` | the rest of the session; every page with a `~b` file shows it |
| `?copy=default` | back to each page's own copy |
| `?preview=1` | only what the URL asks for, never the session's choice |
| Frozen handoff | never varies |

Variants never count as a change since handoff, and never appear in a frozen copy or "as handed over" export.

## 9. Preview data and scenarios

From `previewData` and `startScenario` in `router.js`, and `previewVariants`/`journeyScenarios` in `flow.js`.

- Sample answers merge in order: journey `preview.data`, the page's `preview.data`, then the named variant's `data`.
- `?preview=1` on any page renders it with sample answers and does not touch the session (except summary pages, section 5).
- `?preview=1&error=1` shows the `required` error; `&error=<key>` any other.
- `?preview=1&variant=<id>` shows a preview variant (another state of the same screen).
- A variant with `live: true` can be **started for real**: `?_scenario=<id>` clears the journey's `session:` keys, loads the variant's data into the session, runs `hooks.scenario`, then redirects to the clean page URL.
- The Scenarios tab on the tools page lists every page's preview and copy variants, with copy-link and "Use for the session" buttons.

## 10. Hooks

The contract is documented at the top of `content-driven-prototype/app/lib/journey-engine/router.js`.

Per page (key is the page id):

| Hook | When | Can |
| --- | --- | --- |
| `routes(router, journey)` | once at boot | register endpoints; return `{ NAME: path }` |
| `load(ctx)` | GET, before the model is built | write to the session; return `{ redirect }` |
| `get(ctx, model)` | GET, after the model is built | change the model; return `{ redirect }` |
| `getOnError: true` | flag | re-run `get` when a POST fails |
| `validate(ctx)` | POST | replace built-in validation; return `{ ok, value }` or `{ ok: false, error }` |
| `process(ctx, value)` | POST, after validation and writing | return `{ error }` or `{ redirect }` |

Journey-wide:

| Hook | When |
| --- | --- |
| `context(ctx)` | every page, GET and POST, before anything else (derive values the copy prints) |
| `routes(router, journey)` | once at boot (the sign-out route) |
| `scenario(ctx)` | after a live scenario loads its data (sign the user in, say) |
| `preview(ctx)` | on a non-embedded `?preview=1` page |

The examples are tiny:

- `content-driven-prototype/app/lib/apply-juggling-licence/hooks.js` (36 lines): pre-fills the name from the research participant (`get`), and mints `JL-<6 digits>` on check your answers (`process`).
- `content-driven-prototype/app/lib/renew-juggling-licence/hooks.js`: spreads `...mockSignIn({ clears: [...] })`.
- `content-driven-prototype/app/lib/review-juggling-applications/hooks.js`: the same, with `signOutTo: 'sign-in'`.

Hooks are not reloaded with content and are developer-owned. The guide's "Things that need a developer" lists them (`content-driven-prototype/content/README.md`).

## 11. Supporting pieces

### Mock sign-in

`content-driven-prototype/app/lib/mock-sign-in.js`, with pages in `content/shared/one-login/` (11 pages) and `content/shared/government-gateway/` (7 pages).

- A journey lists the pages it uses with `shared: one-login` or `shared: government-gateway`, and decides the flow between them.
- `...mockSignIn()` in its hooks adds `process` hooks to the sign-in pages and a `SIGN_OUT` route.
- Any email, user ID and password are accepted. Passwords use `_`-prefixed fields and `remember: false`, so nothing is stored.
- The account is `{ email, fullName, organisation }`. The name comes from the Government Gateway name page, else the research participant, else "Sam Smith".
- Options: `account(account, data)` to customise (an `actingFor` agent bar), `clears` (keys to forget on sign out), `signOutTo`.
- `signedIn: { key: account, isSet: true }` plus `preview.signedInFrom` decide when the header shows Sign out (`isSignedIn` in `router.js`, `signedInPages` in `flow.js`).
- The worked example is `content-driven-prototype/content/renew-juggling-licence/journey.yaml`.

### Layouts

`LAYOUTS` in `loader.js`, rendered by `content-driven-prototype/app/views/journey-engine/_page.html`:

| Layout | Look |
| --- | --- |
| `default` | prototype header, service navigation, Prototype banner |
| `staff` | internal case-work header: service name, user's account toggle, menu panel; up to 1440px wide |
| `one-login` | GOV.UK One Login look |
| `government-gateway` | Government Gateway bar, language toggle, no banner |
| `document` | bare crown header, full width, no banner or back link |
| `email` | bare header at reading width, grey footer band |

### Staff layout

- `layout: staff` on the journey, plus a `header:` block (organisation, home page, account links, menu links; `$signOut` resolves to the hook route). See `content-driven-prototype/content/review-juggling-applications/journey.yaml`.
- `content-driven-prototype/app/views/includes/staff-header.html` is modelled on the HMPPS header. Without JavaScript the panel shows open; `app/assets/javascripts/staff-header.js` makes it a toggle.
- The officer's name is read from session key `officer.fullName`, hard-coded in the template.
- `participant: staff` makes the Participant details box ask the participant for their own name and organisation, which then replace the officer's in the header.
- The example staff journey shows the limits: the applications table is a hand-typed markdown table with one live link, and the application record is a check-answers page with hard-coded rows.

### Research aids

- **Participant details**: a footer link or `?participant` opens a box (`content-driven-prototype/app/routes/research.js`, `app/views/includes/research-participant.html`). It stores `data.researchParticipant`. Hooks read it with `participantOf(data)` (`content-driven-prototype/app/lib/research.js`). The return redirect only accepts internal paths.
- **Research links**: `research:` on a page entry puts facilitator links in a "User research" footer section, opening in a new tab by default (`buildResearchLinks` in `loader.js`, footer in `app/views/layouts/main.html`). `?research=false` hides them.
- **Turn errors off**: footer link sets `?errors=false` for the session; blank answers are filled from sample data.

### Session store patch

`content-driven-prototype/app/lib/session-store.js` replaces the kit's file store `set` so it writes to a temp file and renames, and only deletes expired sessions. The kit wrote in place and deleted any session file it could not parse, which logged users out when many requests overlapped.

## 12. Tools and handoff, briefly

Covered in more depth elsewhere; the engine pieces are:

- **Flow graph** (`content-driven-prototype/app/lib/journey-engine/flow.js`): edges from `next` rules, Change links, actions, research links and body links. The **main chain** is the default rule from `start` onwards, kept on one row. Groups (shared provider folders or `group:`) fold into one node with their own section. Outputs: ELK graph data for the browser, Mermaid source (`flow.mmd`) and `flow.json`.
- **Screen wall and export**: `exportScreens` lists every page, every error state, every preview variant and every copy variant. `screenshots.js` drives headless Chromium over `?preview=1&embed=1` URLs to JPGs, with a date stamp. Local only: production installs omit Playwright.
- **Handoff**: `handoff: YYYY-MM-DD` on a page entry. `history.js` blames that line in git and checks whether the page's markdown changed since ("Ready for dev" or "Changed since handoff"). `snapshots.js` serves `/handoffs/<journey>/<date|latest>/<page>` from a `git archive` of `content/` at that commit. `handoff-marks.js` lets the wall's menu write or undo the line, editing text so YAML comments survive.

## 13. Hosting on CDP

### Dockerfile

`content-driven-prototype/Dockerfile`:

- Two stages on Defra's images: `defradigital/node-development` and `defradigital/node` (3.2.4, Node 24.22.1).
- The development stage runs `npm install` and copies `app/` and `content/`.
- The production stage copies them across, runs `npm ci --omit=dev`, adds `curl` for CDP's health check, sets `USE_HTTPS=false` and `NODE_ENV=production`, and runs `npm start`.
- Content is read at runtime, so the image carries `content/`. The baked handoff data rides inside `app/data/`.

### Publish workflow

`content-driven-prototype/.github/workflows/publish.yml`, on push to `main`:

1. Checkout with full history (`fetch-depth: 0`).
2. `npm ci`.
3. `node scripts/handoff-tags.js --push`: tags each new handoff `handoff/<journey>/<date>`.
4. `npm run handoff:manifest`: bakes `app/data/content-history.json`, since the image has no `.git`.
5. `npm run handoff:snapshots`: extracts every handoff commit's `content/` into `app/data/handoffs/`.
6. `DEFRA/cdp-build-action/build@main`: builds and publishes the image. Deploying is a manual step in the CDP Portal.

### Other hosting notes

- `content-driven-prototype/.github/workflows/test.yml`: format check, then Playwright E2E against its own `npm run dev` on port 3300.
- Basic auth is on by default for CDP prototypes. Set a `PASSWORD` secret in the Portal (`content-driven-prototype/README.md`, "Hosting on CDP").
- `PUBLIC_BASE_URL` and `REPO_URL` go in `cdp-app-config`.
- `.npmrc` from the CDP template sets `ignore-scripts=true` and `min-release-age=7` (`content-driven-prototype/CLAUDE.md`, "Conventions"). `content-driven-prototype/ISSUES.md` records that this blocked kit 14.0.1 for a few hours, and that the lockfile must not be regenerated from scratch.

## 14. Tests and agent tooling

- 131 `test(`/`describe(` entries across 11 specs in `content-driven-prototype/tests/e2e/`. ISSUES.md reports 91 passed, 12 skipped before the handoff dates were committed.
- **Tests read copy from content.** `copyOf(journeyId)` in `content-driven-prototype/tests/e2e/helpers/journey.js` gives `answer`, `submit`, `expectHeading`, `expectError` and so on, driven by page ids, option values and field names.
- `content-driven-prototype/tests/e2e/test-conventions.spec.js` fails a spec with a literal heading or error assertion. `// copy-ok` is the escape hatch.
- Engine specs that need a modified journey copy `content/` to a temp folder and use `loadJourney(id, { contentDir })`.
- `content-driven-prototype/CLAUDE.md` tells Claude Code never to edit a `content/**/*.md` page unless the user asked for that copy change.
- `content-driven-prototype/.claude/hooks/guard-written-copy.sh` (run by `.claude/settings.json` before Edit, Write and Bash) turns any write to `content/shared/**/*.md` into a permission prompt, even in auto mode.
- `content-driven-prototype/.claude/commands/new-journey.md` is a `/new-journey <id> <spec>` command: read the guide, write `journey.yaml` and pages, check with `loadJourney`, restart, view the tools page, run the smoke spec, and report anything the engine could not express.

## 15. Limits: what a designer cannot express in content

Each of these needs a hook, a hand-written `type: custom` template, or an engine change.

| Need | Status in the engine | Way round |
| --- | --- | --- |
| Date input (day, month, year) | No `date` type; no `govukDateInput` anywhere | `custom` template plus `validate` hook |
| Conditional reveal under a radio or checkbox | Options have only `label`, `value`, `hint` | `custom` template, or a separate page |
| Exclusive "None" checkbox, "or" divider | Not supported | `custom` template |
| Add another / repeating items (several commodities, consignments) | No list or loop concept; answers are flat keys or one object per form page | Hooks that manage arrays, plus `custom` templates |
| Task list, summary cards, tags, tabs, pagination | No types or blocks for them | `custom` templates, or a new block in `markdown.js` |
| Tables driven by data | Only hand-typed markdown tables | Hook `get` building a model plus a `custom` template |
| Computed values (totals, fees, dates, references) | Placeholders take only paths, fallbacks and 4 filters | `context` or `process` hook writes the value into the session |
| Validation beyond the built-ins (postcode, pattern, cross-field, minimum length) | Only `required`, number range, email format, length and file checks | `validate` hook |
| Lookups (address by postcode, reference data, a record by id) | None; `select` options are fixed fixtures | Hook reading canned YAML beside `journey.yaml` |
| Real back-end data or APIs | None; everything is session data | Hooks |
| Signing in | Mocked only, and needs one line of hook | `...mockSignIn()` |
| Generated ids (reference numbers) | None | `process` hook |
| Back link that follows real history | Static: first page whose `next` leads here, or `back` rules | `back` rule lists |
| Retaining an invalid typed value on a single-input page | Redraws the last saved answer | Template change |
| New page, new route, new branch | Allowed in `journey.yaml`, but the guide says a developer does it | Designers can, in practice; the loader catches mistakes |
| A new journey | Copy a folder; one restart | Restart `npm run dev` |
| Maps | `:::map` draws an SVG outline only; no basemap | A maps add-on (NRF has one) |
| HTML in copy | Off (`html: false` in markdown-it) | A new block |

`content/README.md`, "Things that need a developer", says the same in short: adding or renaming pages, changing `next` or `session`, new blocks, and any behaviour no setting covers.

## 16. Points to carry into the comparison

- **The split is copy versus logic, not designer versus developer.** Pages are designer-owned; `journey.yaml` is shared; hooks are developer-owned. The loader's value checking is what makes that split safe.
- **The loader is the product.** Most of the guarantees (no broken links, no branch on a dead value, no copy variant that changes type, option values, fields or session key, no Back link to an email) are load-time checks with plain-English messages.
- **Everything else hangs off one data structure.** The flow diagram, screen wall, export, scenarios, tests and handoff all read the same loaded definition, so none of them drift from the running prototype.
- **It stops at the GOV.UK components a simple transactional form needs.** Our import notification journeys lean on exactly what it lacks: dates, add-another commodities, conditional reveals, address lookups, task lists. Expect a lot of `custom` pages or engine extensions.
- **The fresh repo is a snapshot.** It was ported in one day and has not moved since. Henry says the NRF project repo has fixes and features the fresh one lacks.

## Added by the checker

- **One broken journey breaks them all at render time.** `answerLabels()` in `content-driven-prototype/app/lib/journey-engine/loader.js` loads every `content/<id>/journey.yaml` with no `try`.
- Every page interpolates copy (the title goes through `fill` in `markdown.js`), so every page then throws. With hot reload on, a half-finished edit in one journey takes the whole prototype down until it is fixed.
- **Typos in some conditions fail open.** `evaluate` in `content-driven-prototype/app/lib/journey-engine/expressions.js` ignores operators it does not know. Only rule, guard and `signedIn` conditions are shape-checked at load.
- So `:::if ballCount equal none`, or a row `when: { key: x, equal: y }`, always shows. A two-word `:::if a b` parses to `{ key: a, b: '' }` and always shows too (`parseIfParams` in `markdown.js`).
- **`:::if` cannot use `between`.** `parseIfParams` passes the value as one string, so `between` compares against its first and second characters (`markdown.js`, `expressions.js`).
- **The broken-journey card says "Fix the problem ... and refresh".** A journey broken at boot also needs a restart, which only the grey "Restart to mount" tag beside it says (`content-driven-prototype/app/views/includes/journey-card.html`).
- **The default Back link looks only at `next` rules naming a page id.** `findReferrer` in `back-link.js` ignores actions, Change links and `$summary`. A page reached only from an action link has no Back link unless `back:` is set.
- **Single-input pages and auto-store.** When a `field` has no hyphen and no `sessionKey` is set, field name and session key are the same. The kit's auto-store then likely writes the raw typed value before the engine validates it (kit code not checked: no `node_modules`).
- The redraw would then show what was typed, and an invalid value stays in the session. The example `email-address` page sidesteps this with `sessionKey: applicantEmail` (`content-driven-prototype/content/apply-juggling-licence/journey.yaml`).
- **The Publish workflow has really run.** Both Publish runs on 23 October 2026 succeeded. A `handoff/apply-juggling-licence/2026-10-23` tag and CDP build tags `0.1.0` and `0.2.0` exist (`gh run list -R DEFRA/content-driven-prototype`, `gh api repos/DEFRA/content-driven-prototype/tags`).
- The first engine commit's Test run failed; the lockfile fix commit turned it green.
- **Publish skips the repo's very first run** (`if: github.run_number != 1` in `content-driven-prototype/.github/workflows/publish.yml`), the CDP template's guard for the creation push.

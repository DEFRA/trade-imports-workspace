# tim/ — Trade Imports CLI

Node.js Ink/React CLI for the trade-imports workspace. It is the workspace's command line: every cross-repo command and the Docker stack go through it. `tim docker` runs the workspace Docker stack from `src/stack/`. See `README.md` for usage.

## Inherited best-practices (always in context)

@../docs/best-practices/node/code-style.md
@../docs/best-practices/node/testing/frontend.md
@../docs/best-practices/node/pino-logging.md
@../docs/best-practices/doc-comments/jsdoc.md
@../docs/best-practices/gds/language.md
@../docs/best-practices/gds/writing.md

## Hard rules (non-negotiable)

- **Test on input/output.** Spawn the CLI, assert stdout. Render the component, assert `lastFrame()`. Call the function, assert its return value or thrown error. `toHaveBeenCalled` and `toHaveBeenCalledWith` are banned outside the rare case where the call IS the external side-effect (outbound webhook, analytics emit) — and even then assert on the captured payload, not the spy record. Per-block override only with `// allow-spy-assertion: <why>`.
- **Library-first integrations.** External services go through a typed client under `src/clients/`. Never shell out to `gh`, `jq`, `curl`, or `../tools/*.sh`.
- **No GitHub in tim.** tim has no GitHub commands, client or token. GitHub work (PRs, checks, Actions runs, auth) uses the GitHub CLI (`gh`) directly, outside tim. Never add a GitHub wrapper to tim.
- **Mock at the network boundary.** Client tests use `nock` via `src/test-support/http-mock.js`; feature/hook tests render real components. Don't `vi.mock()` your own modules — it leaves them untested and turns the feature test into a coupling check.
- **Ship code + behavioural test together.** Every new `src/**/*.js` lands with a sibling `*.test.js` in the same diff.
- **GDS plain English for all user-facing strings.** Ink screen text, error messages, `--help`, JSON `error.message`. Active voice, plain words, address the user directly. "Can't find …" not "Could not locate …".
- **JSDoc only where it earns its place** — exported / non-obvious only. No name-restating.

## Path-scoped rules

See `.claude/rules/` — loaded by glob:

- `cli-patterns.md` — `src/cli.js`, `src/commands/**`
- `client-patterns.md` — `src/clients/**`
- `test-patterns.md` — `**/*.test.js`
- `ink-screen-patterns.md` — `src/components/**`

## Scripts contract (matches the frontend repo)

`npm run lint`, `npm test`, `npm run test:watch`, `npm run format`, `npm run format:check`, `npm run coverage`.

## Auth env vars (reuse the bash contract)

- `JIRA_USER` + `JIRA_TOKEN` + `JIRA_BASE_URL` — used by `jira-client` AND `confluence-client`. Confluence sits at `${JIRA_BASE_URL}/wiki` with the same Atlassian token.
- Anyone with the bash tools working should get seamless pickup with zero new env vars.

## When to use parent skills

Use `/review`, `/code-style`, `/ticket`, `/understanding-check` from the workspace root for tim/ changes. They work here without modification. Don't duplicate them under `tim/.claude/skills/`.

## What lives where

- `src/launcher.js` — the `bin` entry; hands over to the `cli.js` of the workspace clone the command addresses
- `src/cli.js` — the entry: answers the pre-push hook (`sonar push-check --hook`) without loading the commands, else loads `src/program.js`
- `src/program.js` — the commander program; auto-sets `--no-ui` when `!isTTY`
- `src/clients/*.js` — external service clients (undici); each with sibling `*.test.js`
- `src/components/features/<name>/` — Ink feature folders (one per command group)
- `src/components/common/` — shared screens (Menu, Loading, Error, Confirm, ParallelProgress, StreamingLog)
- `src/utils/`, `src/config/`, `src/env/`, `src/exec/`, `src/output/`, `src/logging/`, `src/healthcheck/`
- `src/test-support/http-mock.js` — nock-based HTTP mocking helpers (`installHttpMocks`/`closeHttpMocks`); co-locate response fixtures under `src/test-support/fixtures/<client>/` and load them with a plain `readFileSync` + `JSON.parse`
- `src/test-support/fixtures/` — co-located JSON response fixtures

## Repo names in fixtures are sample data

A fixture workspace (`src/**/__fixtures__/*-workspace.js` and the `__golden__` files
beside it) stages its own `repos.json` and its own clones. The repo names in one are
props: they need not appear in the workspace's real `repos.json`, and a repo leaving the
roster is not a reason to rename them. Searching for a repo name to find out whether it
is still live means searching outside `__fixtures__`.

Each `*.golden.test.js` that writes one of those `__golden__` files is
`test.skipIf(!scriptsExist)`, guarding a recording of bash scripts this repo no longer
has. So `vitest run -u` does not regenerate them: the frozen file is only ever compared
against tim's current output by the matching `index.test.js`, and any change to a fixture
workspace has to be hand-chased through that assertion's diff — including every git
commit SHA the new content moves.

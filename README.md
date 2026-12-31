# trade-imports workspace

Local workspace aggregating the independent GitHub repos of the DEFRA trade imports services. Not a monorepo — each repo has its own git history, remotes, and CI. This folder provides shared tooling and cross-repo context.

## Repos

| Folder | GitHub | Role | Stack |
|--------|--------|------|-------|
| `repos/trade-imports-animals-frontend` | [DEFRA/trade-imports-animals-frontend](https://github.com/DEFRA/trade-imports-animals-frontend) | User-facing web application | Node.js |
| `repos/trade-imports-animals-backend` | [DEFRA/trade-imports-animals-backend](https://github.com/DEFRA/trade-imports-animals-backend) | API / business logic service | Java / Spring Boot |
| `repos/trade-imports-ins-tests` | [DEFRA/trade-imports-ins-tests](https://github.com/DEFRA/trade-imports-ins-tests) | End-to-end, accessibility and security test suite, split by domain | Node.js |
| `repos/trade-imports-performance-tests` | [DEFRA/trade-imports-performance-tests](https://github.com/DEFRA/trade-imports-performance-tests) | k6 performance-test suite for INS, run against the stack | k6 / Node.js tooling |
| `repos/trade-imports-ins-administration` | [DEFRA/trade-imports-ins-administration](https://github.com/DEFRA/trade-imports-ins-administration) | Internal administration interface for every journey | Node.js |
| `repos/trade-imports-stub` | [DEFRA/trade-imports-stub](https://github.com/DEFRA/trade-imports-stub) | Stub of upstream trade-imports services | Java / Spring Boot |
| `repos/trade-imports-reference-data` | [DEFRA/trade-imports-reference-data](https://github.com/DEFRA/trade-imports-reference-data) | Reference data service | Java / Spring Boot |
| `repos/trade-imports-defra-id-stub` | [DEFRA/trade-imports-defra-id-stub](https://github.com/DEFRA/trade-imports-defra-id-stub) | Stub of the Defra ID (OIDC) sign-in service | Node.js |
| `repos/trade-imports-idm-stub` | [DEFRA/trade-imports-idm-stub](https://github.com/DEFRA/trade-imports-idm-stub) | Stub of IDM (Defra Customer Identity) sign-in, on Redis, run by the stack's `idm` profile | Node.js |
| `repos/trade-imports-dynamics-gateway` | [DEFRA/trade-imports-dynamics-gateway](https://github.com/DEFRA/trade-imports-dynamics-gateway) | Centralised gateway forwarding events to Azure Service Bus | Java / Spring Boot |
| `repos/trade-imports-address-book` | [DEFRA/trade-imports-address-book](https://github.com/DEFRA/trade-imports-address-book) | Org-scoped address book API | Java / Spring Boot |
| `repos/trade-imports-ins-frontend` | [DEFRA/trade-imports-ins-frontend](https://github.com/DEFRA/trade-imports-ins-frontend) | Import Notification Service front-door | Node.js |
| `repos/trade-imports-routing-proxy` | [DEFRA/trade-imports-routing-proxy](https://github.com/DEFRA/trade-imports-routing-proxy) | INS public entry point. Routes each request as CDP's nginx would, from its committed `cdp-nginx/<environment>` config. In local, dev and test, every unmatched path goes to the INS front door and `/administration/...` to INS administration with the prefix stripped; the other environments have no default backend yet, so an unmatched path gets the not-found page. Signs no one in. See [`docs/repos/trade-imports-routing-proxy.md`](docs/repos/trade-imports-routing-proxy.md) | Node.js |
| `repos/trade-imports-auth` | [DEFRA/trade-imports-auth](https://github.com/DEFRA/trade-imports-auth) | INS auth service: begins and completes sign-ins under `/auth/next` for the INS front door and keeps the session. In the INS auth design, the only OpenID Connect client of IDM; ins-frontend's own `/auth/idm/*` sign-in still sits beside it | Java / Spring Boot |
| `repos/trade-imports-ins-backend` | [DEFRA/trade-imports-ins-backend](https://github.com/DEFRA/trade-imports-ins-backend) | Cross-journey notification read model | Java / Spring Boot |
| `repos/trade-imports-plants-frontend` | [DEFRA/trade-imports-plants-frontend](https://github.com/DEFRA/trade-imports-plants-frontend) | High-risk plants journey | Node.js |
| `repos/trade-imports-plants-prototype` | [DEFRA/trade-imports-plants-prototype](https://github.com/DEFRA/trade-imports-plants-prototype) | Prototype copy of the plants frontend, synced from it | Node.js |
| `repos/trade-imports-prototype` | [DEFRA/trade-imports-prototype](https://github.com/DEFRA/trade-imports-prototype) | Design prototype: the GOV.UK Prototype Kit with content-driven journeys | Node.js |
| `repos/trade-imports-plants-backend` | [DEFRA/trade-imports-plants-backend](https://github.com/DEFRA/trade-imports-plants-backend) | High-risk plants notification persistence | Java / Spring Boot |
| `repos/trade-imports-schemas` | [DEFRA/trade-imports-schemas](https://github.com/DEFRA/trade-imports-schemas) | Shared schema definitions | Node.js |

## Quickstart

The workspace and every helper script under `tools/` hardcode the path
`~/git/defra/trade-imports-workspace`, so clone it there:

```bash
git clone git@github.com:DEFRA/trade-imports-workspace.git ~/git/defra/trade-imports-workspace
```

Then:

```bash
cd ~/git/defra/trade-imports-workspace/tim && npm ci && npm link   # put tim on your PATH
tim workspace setup     # clone all repos into repos/
tim workspace install   # install dependencies in every repo
```

Run `tim --help` for the full list of cross-repo commands.

## Skills

This workspace ships custom Claude Code skills under `.claude/skills/`. They must be invoked from the workspace root — `cd` into a repo first and they won't be discoverable.

Skills change often enough that any list here goes stale. For a live overview, paste this into Claude Code from the workspace root:

```
List every skill under .claude/skills/. For each, read its SKILL.md frontmatter and give me one line: name, trigger phrases, and what it does. Group by which phase of work they cover.
```

## Working on a single repo

```bash
cd repos/trade-imports-animals-frontend
git checkout -b feat/my-feature
# make changes, commit, push as normal
```

Each repo has its own `CLAUDE.md` with repo-specific context.

## Docs

- [Agent onboarding](docs/agent-onboarding.md) — credentials and canonical clone location for the agent skills
- [Local setup](docs/local-setup.md) — how to run the full stack locally
- [`docker/stack/AGENTS.md`](docker/stack/AGENTS.md) — workspace stack flags, overlays, env knobs

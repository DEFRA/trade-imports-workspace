# Spring Boot 4 upgrade: handover

Ticket: "Move the Java services to Spring Boot 4" (EUDPA-852). State as of 31 December 2026.

## Where it stands

- The investigation is finished and the plan is written.
- The ticket is up to date with the plan.
- **No upgrade work has started.** Nothing has been compiled or run on Boot 4.

## What to do next

1. Recheck the versions and open pull requests in `plan.md`. They were read on 31 December 2026.
2. Start with increment 1 in `plan.md`, section 8: correct dynamics-gateway's Dependabot hold and close its [Spring Cloud AWS 4.2.2 pull request](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62). It is green but needs Boot 4, so do not merge it.
3. Then upgrade `trade-imports-stub`, the canary: increments 2 and 3.

## Before you start on a new machine

- Clone `trade-imports-auth` into `repos/` if it is missing.
- Check `tim auth` and `gh auth status` both pass.

## What is in this folder

| File | What it is |
|---|---|
| `plan.md` | The plan. Read this first. Where it differs from another file, the plan is the later view |
| `research-*.md` | What the official guides, libraries, tools and failed builds say |
| `repo-<service>.md` | The analysis of one service |
| `verify-<service>.md` | A second reader's corrections to that analysis. Read it with the analysis |

- Paths such as `trade-imports-stub/pom.xml:26` mean that repo's `main` on 30 or 31 December 2026. Line numbers will drift.
- A few notes mention downloaded sources and dependency trees. They were not kept, and can be fetched again.
- This repo is public, so findings from DEFRA's internal repos are left out.

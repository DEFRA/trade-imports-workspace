# EUDPA-727 handover: admin tests split by journey

Saved 4 December 2026.

## Where the work stands

Branch `chore/EUDPA-727` in this workspace and in `trade-imports-ins-tests`,
committed and not yet pushed.

| Repo | Done on the branch |
|---|---|
| `trade-imports-ins-tests` | Removed the `ins-administration` accessibility specs. Split the admin tests by journey. Added a select all test, restored the delete by select all test and added a delete all test for each journey |
| workspace | Stacks, PR scope, docs and skills for the split. Removed the `trade-imports-animals-admin` PR scope entry and CDP row, and the `ins-administration:a11y` run. `tim docker domain verify` refuses to start while a stack is up. Scenarios and coverage for select all and delete all; `admin/notification-management` has no coverage gaps |

The `ins-administration:a11y` run is removed from the CDP Portal.

Checked locally: `tim` tests, `tim spec lint`, `ins-tests` lint, type check
and format check. Both journey admin domains passed (35 e2e tests), and
`tim docker domain verify --against-full` passed for the three admin domains
before the delete all tests were added.

## The split

`animals-dlq` is unchanged.

| Domain | Holds | e2e tests | Security specs |
|---|---|---|---|
| `ins-administration` | Sign-in, sign-out, dashboard | 8 | 1 |
| `ins-administration-animals` | Animal notifications, outbox, seeding | 29 | 1 |
| `ins-administration-plants` | Plant notifications | 6 | 0 |

## PR and CDP runs

| Service | PR suites | CDP runs after deployment (dev and test) |
|---|---|---|
| ins-administration | all three admin domains, `animals-dlq` | `ins`, `animals`, all three admin domains |
| animals-backend | `animals`, `ins-administration-animals`, `animals-dlq` | `ins`, `animals`, `ins-administration-animals` |
| animals-frontend | `animals` and its tag | `ins`, `animals`, `ins-administration-animals` |
| plants-backend | `plants`, `ins-administration-plants` | `ins`, `plants`, `ins-administration-plants` |
| plants-frontend | `plants` | `ins`, `plants`, `ins-administration-plants` |

## Next steps

1. Raise both pull requests and see them pass in CI.
2. Merge `trade-imports-ins-tests` and wait for its image to publish.
3. Update the CDP Portal runs to the table above. Not before step 2: the
   published tests image does not know the new profiles until then.
4. Merge the workspace pull request.
5. Comment on EUDPA-727 and update its acceptance criterion that
   `ins-administration` holds every admin test, accessibility included.
   Check whether `tim jira` can add comments.

## Risks

- `trade-imports-ins-tests` pull request 168 (germinal products, draft on
  4 December) edits specs that moved and `fixtures/ui.ts`. Agree the merge
  order with its author.
- Pull request 160 also edits `package.json`, `eslint.config.mjs`,
  `AGENTS.md` and `docs/security.md`.
- Admin security specs do not run on pull requests.
- The scheduled security scan fails: `docker/stack/security.compose.yml` sets
  `ZAP_TRADE_IMPORTS_ANIMALS_ADMIN_URL` on port 3001, while the tests expect
  `ZAP_TRADE_IMPORTS_INS_ADMINISTRATION_URL` and the service is on 3005.

## Owned by another developer

Retiring `animals-admin`, including its remaining references. That work
touches files this branch changes, such as `tim/src/stack/definition.js` and
`docker/stack/AGENTS.md`.

## Possible follow-ups

- Plant admin tests lack delete by a valid reference number, select all,
  delete by select all and the delete audit record.
- Move the outbox event tests that open no admin page to `animals`.
- Use `lock: 'dlq'` in place of `serial` on the DLQ specs.

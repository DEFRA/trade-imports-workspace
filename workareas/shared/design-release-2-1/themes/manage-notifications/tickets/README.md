# manage-notifications tickets

What a trader can do to a notification they have already submitted: amend it,
cancel an amendment, copy it as new, or delete it. Built on
`feat/EUDPA-845-design-release-2-1-manage-notifications` and merged to `main` on
30 November 2026.

The theme ticket EUDPA-845 began as the stub that gave the branch its number. It
now carries the live animals journey; high-risk plants has its own Story.

| Folder | Jira | Domain | Rows | Scenarios | Spec files |
| --- | --- | --- | --- | --- | --- |
| `animals/` | EUDPA-845 | Live animals journey | 5 | 28 | 6 |
| `plants/` | EUDPA-857 | High-risk plants journey | 5 | 22 | 3 |

28 + 22 = 50 scenarios, and 6 + 3 = 9 spec files, which is what the theme added.

Both tickets are `Deskcheck`.

## How the rows split

All five landed rows changed both frontends, so each appears in both tickets.
That is the programme's design rather than duplication: the two journeys share
these pages and their wording.

`inc-201` was dropped before the build — a notification needing action being
amendable, copyable and deletable as a submitted one is — and it only ever
concerned live animals, so it appears on EUDPA-845 alone.

## Two behaviours animals has and plants does not

Named in both descriptions so neither reader assumes parity:

- An animals copy carries the trade answers and leaves the shipment answers to
  give again. A plants copy carries every answer; splitting it needs the plants
  backend and is a follow-up.
- The animals delete summary shows a commodity and a number of animals. The
  plants summary shows the distinct categories its lines carry and a quantity.

## Regenerating

```bash
tim theme-ticket derive --workarea shared/design-release-2-1/themes/manage-notifications \
  --theme manage-notifications --branch main \
  --commits-from feat/EUDPA-845-design-release-2-1-manage-notifications \
  --out workareas/shared/design-release-2-1/themes/manage-notifications/tickets/derived.json
```

The branch was squash-merged, so `main` holds one commit and none of the row
commits. `--commits-from` reads them from the local theme branch while the links
point at `main`.

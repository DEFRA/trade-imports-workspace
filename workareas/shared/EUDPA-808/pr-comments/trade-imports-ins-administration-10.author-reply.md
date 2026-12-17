Thanks for the review. All 80 items are covered below, and CI is green on the latest commit. Where the same code is in another service, the same fix went into that service's EUDPA-808 pull request too. The guides named below are in DEFRA/trade-imports-workspace, added by its EUDPA-808 pull request (406).

**Fixed (46 items)**

| Items | Commit |
|---|---|
| 2 | 44d6a6e |
| 4 | 3a0295c |
| 5 | 5085cc5: the manifest line carries the full `manifestPath`, as on `main`, not `manifestName manifest.json`. The other four Node services log it the same way now |
| 11 | 3252726 |
| 12, 19, 20, 24, 67 | f20beb1 |
| 15 | 291b3e6 |
| 18 | 1ba52a7 |
| 21 | ae6b0d7 |
| 25, 26, 78 | c082fe8 |
| 27 | 78f4c10 |
| 32 | e9e1072 |
| 33 | f6f118f |
| 35, 39, 73, 79 | 4c3d037 |
| 37 | cbec72a: the Redis error line now carries the endpoint. The connect line is older than this ticket, so it stays |
| 38, 51, 52, 71 | bf0d7f9 |
| 40 | 5119882 |
| 41 | 6473363 |
| 42 | 04f3d78 |
| 44 | 75a8229 |
| 45 | a3d8ff0 |
| 47, 53, 70 | f45b6f3 |
| 50 | 17bf13e |
| 55, 58, 76 | f6bcbaf |
| 56 | c73260e |
| 59 | 31bb353 |
| 61, 62, 63, 72 | c432e3e |
| 64 | 0676ab65 in DEFRA/trade-imports-workspace#406: `user.id` on a sign-in line is now the Defra ID contact id in every Node service that logs one, and the `user.id` row of `logging.md` says so. This service already logged it (it keeps the contact id as `crn`). ins-frontend (79ece29), animals (48827e2d) and plants (cfde22f) were changed to match |

**Not changed: the code is older than this ticket (22 items)**

Items 3, 7, 8, 9, 10, 14, 16, 17, 22, 23, 28, 34, 43, 48, 49, 54, 65, 68, 74, 75 and 77. This ticket did not change these lines. For items 10, 14 and 68, it only reuses the `doing` key as `main` already has it. They are left for a separate change: EUDPA-909. Item 66 is left for EUDPA-909 too: `main` already wrote two lines for one refused backend call, and this ticket kept the count.

**Not changed: kept on purpose (7 items)**

- Items 1, 13, 29, 30 and 69 (`tenantFields`): `logging.md` puts any other value a line decided on in `tenant.message`. So `tenantFields` stays as it is in every service.
- Item 36 (`isNamed`): the helper is older than this ticket in the animals and plants frontends. Renaming only the copies would give one helper two names.
- Item 57 (the recorders' names): the names stay, the same in all five Node services. `recordEcsLogLines` is on `main` in the three frontends, and `recordingLogger` in the animals and plants frontends, so renaming only the new ones would split the set. Each recorder's doc comment now says that a line CDP would not keep whole fails the running test (f6bcbaf).

**The rest (5 items)**

- Item 6 (manifest failure): the message already says "Asset manifest could not be read", which is true of a failed read and of a file that is not valid JSON. The other frontends were changed to the same kind of wording: "Webpack manifest could not be read" in animals (5b05d44a), plants (2bcb034) and ins-frontend (4fe73ef), and "Vite manifest could not be read" in routing-proxy (e79b4a7). The test still makes the read return a value rather than throw, so it sets up a parse failure. That set-up and the "read failure" wording in the describe and title are older than this ticket, which changed only the end of the title, so they are left for a separate change: EUDPA-909.
- Item 31 (`notificationReference`): the key differs between services today, and section 4 of `docs/best-practices/node/pino-logging.md` says which one each service takes. The rename to `referenceNumber` is left for EUDPA-912.
- Items 60 and 80 (config resets written by hand): the resets in `setup-proxy.test.js` and `cache-engine.test.js` are older than this ticket, so they are left for a separate change: EUDPA-909. The plants frontend's copy, which this ticket added, now uses `restoreConfigAfterEach` (plants frontend 70051d3).
- Item 46 (`PAGE_FAILED`): no longer applies. Since 40d82a8, the `/broken` handler and the expected `ecsError(...)` both use the constant, so module scope is right.


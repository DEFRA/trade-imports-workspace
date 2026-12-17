Replies to the review of `fba3748c`. Each item is fixed on this branch, not changed (with the reason), or left for a follow-up ticket. Numbers are the review's item numbers.

Some fixes also went to the other Java services with the same code, where agreed. They are on the same branch in DEFRA/trade-imports-animals-backend#161, DEFRA/trade-imports-plants-backend#34, DEFRA/trade-imports-reference-data#57, DEFRA/trade-imports-address-book#42 and DEFRA/trade-imports-dynamics-gateway#48. The commit ids below are this repo's. CI is green.

### Fixed

**Log check (`.github/scripts`)**

- 1, 2, 97, 107: the lockfile is regenerated and names `trade-imports-ins-backend-log-check` (5cad44c).
- 4, 105: a malformed line, such as one with a raw tab in a key, is reported as a problem and no longer throws (f911af0).
- 5: the function is named for the label it returns, and it always returns a string, never `"undefined"` (96c233d).
- 7, 103: the `checkLogs` JSDoc and the skip test's title now say exactly what happens to a line that does not start with `{`. It is not checked and not counted (772d7ad).
- 8: the index of `--logs` is named `logsFlagIndex` (7ae689c).
- 11: both malformed-line tests assert the exact problem text (35791b7).
- 15: a test proves `run-check` exits 1 and writes the problem to stderr for a line CDP would split (98c92fc).
- 17: the unused fixtures rule is gone from `.gitignore` (139dcd0).

**Docs**

- 18: `docs/architecture.md` names every place that sets the MDC keys (d6075c2).
- 19: it lists the fields the external-call recorder writes on each of its lines (15056e8).

**Log lines**

- 20, 31, 102: the address lookup and token lines write status in `http.response.status_code` and duration in `event.duration`, not in `tenant.message` (57fd2dd).
- 35: the proxy parse failure sets a stand-in exception as the cause, so `error.type` carries the original class (b3b243a, 55b1960). The class name is no longer in `tenant.message`, and no proxy credentials reach the line. `tenant.message` now also carries the parse reason, such as `reason Illegal character in authority` (b637533). It leaves out the index: that counts into the configured value, credentials included, so it would give away the length of the hidden user info.
- 21: the `searchedBy` literal lives in the lookup method (004bf3d).
- 23: the Entra tenant is logged as `entraTenantId` (ea32cc9).
- 24: each lookup line says which search ran, with no search term (b8b91b4).
- 52: "Could not publish meter" names the meter by its name, as reference-data, address-book and dynamics-gateway already did (d4fd926).
- 59: an unrecognised `eventType` is logged once, by the error handler, with the event type (ab4e4e7).
- 96: `tenant.id` is on the MDC for every line logged while a `/notifications` request is handled (86e7bb8).

**Names, structure and comments**

- 36, 37: `CertificateLoader`'s doc matches what it does, and the unused imports are gone (4f9f75d).
- 39: each problem-type URI now lives in its handler (bae6803).
- 40: one method builds the validation problem (e4bb7a0).
- 41: the log filter is now `logging.HealthCheckLogFilter` (52e5c02).
- 42: the header name is `traceIdHeaderName` in both classes (85b3bee).
- 45: `EcsEventEncoder` has no ThreadLocal and reads everything from the event view it is given (c76fd67).
- 47: the encoder's class Javadoc states its contract once (361b2b1).
- 48: `EventWithoutNestedContext` is now `EventWithOnlyFlatFields` (20e4b9b).
- 49: the message prefix lives where `ExceptionWithoutInput` uses it (a45562d).
- 50: the `withTenantMessage` Javadoc states only its own contract (52b3b0d). The `withReference` Javadoc now does too, with no mention of the notification reference (8fb0fcc).
- 51: the `NamedValuesText` Javadoc says it returns text and writes no field (7e7ee87).
- 56, 57, 95, 99: `NotificationErrorHandler` builds its lines with `NotificationLogFields.withNotification` (313035a).
- 60: the `eventType` literal lives in `handle()` (124dc34).

**Tests**

- New log-line tests: 33 and 112, the AWS endpoint override (96d8ba4); 34 and 114, the three `MetricsConfig` lines (c4f727d); 38 and 115, "Custom SSL context initialized" with none and one certificate (3828c64); 53, "Could not publish meter" (e815ae9); 54, the three index maintenance lines (2d765cd); 68, every exception handler's line (531b52a); 86, the retryable line's reference, message id and throwable (4061594).
- 66: the malformed 200 test is split into a result test and a log test (7441f12).
- 73: every request line is checked for a missing trace id, not only the first (91035a2).
- 77: both collision tests assert the status warning (d4351e3).
- 72: `EcsLoggingIT` no longer has its own `Requests` interface or logger-level switch. One shared test helper raises a logger's level, runs the action and puts the level back (233040b).
- 78, 109: `log.level` staying flat has its own test (afe7a8f). The two other titles 78 named now say what they prove: `encode_shouldNestTheMdcEntriesAndKeyValuePairsWithAMappedPrefix_andShareOneObjectPerFirstSegment` and `encode_shouldWriteTheThrowablesErrorMessageOnce_whenAnErrorMessageKeyValuePairIsAlsoGiven` (a7e2b3e).
- 79, 81, 85: the titles say what the assertions prove (92a75f5, 9cd78fc, 7cbaec9).
- 80: one helper builds the test events (5ce9d7a).
- 82: the tests name the keys through `LogFields` (b4d8d58).
- 83: the secondary description is reported twice, so "once" is proven (c98bd35).
- 87, 101: `NotificationErrorHandlerTest` uses the `CapturedLogs` helpers and asserts `Level.ERROR` (4d01866, 2adb988).
- 88: the refusal is captured with `catchThrowableOfType`, like its sibling (d78e772).
- 89: the absence check beside the exact cause assertion is gone (76154b3).
- 90: both listener lines are stated as whole values (84bc666).
- 91: one helper builds the commonName-only event (8674e7f).
- 92: one exact check covers every upsert line (17c0c0f).
- 93: the stored document is built with named fields (3eea86a).
- 94, 111: `ExternalCallRecorderIT` finds its line through `CapturedConsole.firstJsonLine` (8d39833).

**Already fixed by earlier commits on this branch**

- 58 (f198f50), 65 (d44ba59) and 84 (1014d84).

### Not changed

- 6: a line that does not start with `{` is still skipped, not reported. We chose to make the JSDoc and test title say exactly that (7, 103) rather than change what the check reports.
- 3, 16, 98: CI does not run the log check's own tests. They run by hand with `npm --prefix .github/scripts test`, and we judged a CI step not worth its cost.
- 10, 14, 100: the shared helper would only tidy set-up in those same tests, which CI does not run.
- 12, 106: there is no test that the reported line number counts a skipped line, or that the checked count adds up across files. We judged it not needed, because no failure we know of needs it.
- 9, 108: CI runs the check with no arguments, so strict argument parsing would guard nothing.
- 40: the problem-type URI base is still written in `GlobalExceptionHandler` and `TraderOrganisationHeaderFilter`. It is the same on `main`, so it is older than this ticket and left for a separate change.
- 46: the encoder still reports a dropped field only to logback's status log. The CI log check sees only written lines, so it cannot catch these. The workspace logging guide now has a section, "What the Java check cannot see", that names the cases (DEFRA/trade-imports-workspace#406).
- 63: `assertOneSearchFailureLine` stays. The shared `CapturedLogs` helper also asserts the cause's message, which these tests do not pass.

### Left for follow-up tickets

- 55: EUDPA-867 stops the legacy index drop, which covers this catch.
- EUDPA-909: the code these items flag is older than this ticket (it matches `main`), so it is left for a separate change: 22, 25, 28, 29, 30, 32, 43, 44, 61, 64, 67, 69, 71, 74, 76, 104 (with 26 and 27), 110 (with 62), 113 (with 70) and 116 (with 75).
- 13: the log check stays in each Java service for this ticket. Where it should live, so that every service uses one copy, is a question in EUDPA-909.


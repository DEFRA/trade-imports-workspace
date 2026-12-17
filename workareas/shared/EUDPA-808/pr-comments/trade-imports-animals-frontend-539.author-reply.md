@amieljemei, the fixes for your review are pushed to `chore/EUDPA-808-structured-ecs-logging-across-all`. CI is green on the latest commit, SonarCloud and E2E Tests included. Item numbers are the ones in your table.

Where the plants frontend, INS frontend, INS administration or the routing proxy have the same code, the same fix went to them too, so the copies still match.

### Fixed (65 items)

**OIDC and external-call lines**

- 1 and 90: the OIDC discovery give-up is logged once. The line before the throw stays, and the thrown error is marked as logged, so "Server failed to start" leaves out `err`. 98019fc6
- 2 and 91: the give-up test asserts the four discovery lines once, with one `toEqual` over whole lines from one builder. f4456259
- 3, 4, 5, 80 and 89: one `expectedExternalCallLine` builder in `ecs-log-lines.js`. The get-oidc-config, token-exchange-timer, verify-token and refresh-tokens tests compare the whole line, so `event.action` is now asserted. 9560915e, 4f0cc47a. In this repo the shared test set-up builds the logger before each file's tracing mock applies, so in the get-oidc-config, verify-token and refresh-tokens tests the line carries no `trace.id` and the comparison leaves it out.

**Journey and refusal lines**

- 10, 19 and 24: a journey line carries the organisation in `tenant.id` only where its code passes an `organisationId`: the two address-return lines, "Amendment started", "Confirmation refused", "New notification opened" and the two transporter lines (the restart line and the address book check on a stored pick). `architecture.md` names the same lines. d69bd906, 6b66965f
- 11: `logCopyRemovalFailed` puts the source journey in `event.reference`, as the carry line does. 378ef71a, 446883c6
- 12 and 104: `logJourneyActionRefused` passes the refusal straight to `journeyLogArguments`. 910b50ab
- 20: both refusal lines carry `tenant.id` and `user.id`, and "Backend refusal code could not be read" now also carries the other ids "Backend refused request" carries, such as `uploadId` and `correlationId`. d69bd906, 6b66965f, 7e9f340c. The new test repeats the refused-upload message, so the lint rule against repeated strings moved it into one test constant, `REGISTER_REFUSAL_MESSAGE`. Two older assertions now use that constant too, with the same text.
- 22: the address-return warn is written through `journeyLogArguments`. cc7f3ca7
- 26 and 83: the commodities journey lines are all written through `journeyLogArguments`: the address-return warn (see 22), the consignment-details redirect to the commodity question and the animal-identification skip line. cc7f3ca7, 0f9a3235
- 23: `tenantValues` is renamed `returnedAddressIds`. 76ca7cdb
- 28: the settled-removal line has `reason: 'removal-already-settled'`. 1c0683e3
- 73: `BACKEND_REFUSAL_LOG_MESSAGE` is exported from `send.js` and used by the test helper. 3e45eabf
- 50 and 102: the `logRefusal` and `recoverableSave` JSDoc say where each key lands. eed37fcc

**Logging helpers**

- 57, 58 and 85: `mergeLineFields` tests prove that `url` joins one level deep and that the second argument wins a shared key. dac8d122 (its title uses the plants frontend review's item number)
- 59: one lookup holds each log format's options and destination. 0daab907 (its title uses the routing proxy review's item number)
- 64 and 98: the request logger no longer runs `ignoreFunc` a second time. af4e2344
- 66 and 97: `publishMetricsInBackground` passes the metric names as a list to `namedValuesText`. e0013a16
- 68, 69 and 100: one start line, "Server started successfully", with the port in `tenant.message`, and a start-server test that records it. 2ddca561
- 78: added `request-log-fields.test.js`. 067985dd

**Test helpers and tests**

- 6: `recordEcsLogLines` can now record a module imported after `vi.resetModules()`, and the manifest-read failure test uses it. ff843f4a
- 25: each expected fulfilment id is built from `consignor.id` or `UNKNOWN_FULFILMENT_ID`. b53ecac6, a0718050
- 27: `expectRedirectedToCommodityQuestionLogged` takes `{ reason, tenantMessage }`. b53ecac6, a0718050
- 30, 40, 46, 48, 52 and 81: one `expectedJourneyLine` in `engine/test-support.js` writes `event.reference`, `event.reason` and `tenant.id` as literal keys. Every expected journey line uses it, and test support no longer calls `eventFields` or `tenantFields`. b53ecac6, a0718050
- 33: the failed-save test no longer passes `reviewedConcurrencyToken`. 4876a7a8
- 41, 42, 43 and 84: `ANY_VALUE` is the one "any value" marker. `ANY_CORRELATION_ID` is gone, any other matcher throws, and `placeholderForMatchers` is now `refuseAsymmetricMatchers`, a guard that throws on any other matcher. 7f4a5583, 93d83fd0
- 55: the single-use `REQUEST_FAILED_MESSAGE` is gone. fd71fae1
- 56: the first `journey-log-arguments` test title says what it proves. 548901a6
- 61 and 95: the request-field test moved to `logger-options.test.js`, under `describe('loggerOptions')`. 6cfd8782
- 65 and 99: the completed-request test title says only what it asserts. f6f7c18d
- 70, 71 and 87: one JSDoc wording on the three recorders, with no exempt-field list. The names stay. 0e34e11f
- 72 and 88: the three `ecs-log-lines.test.js` titles no longer carry rationale. ba11c63c
- 54 and 103: titles and JSDoc write `tenant.message` for the field. 4b92e7a3

**Docs**

- 18: `sets/live-animals/docs/testing.md` says why the stub's body ceiling sits above the file cap, and when the stub refuses a file. 0479b1ed
- 75: `add-a-page.md` says the test fails on a line the CDP log pipeline does not index, loses a field in, or repeats a key in. 8cbbec1e

### Not changed: the code is older than this ticket (34 items)

This ticket did not change these lines. They are the same as on `main`, so they are left for a separate change: EUDPA-909

- 9: the `providerParams` test title in `auth.test.js`
- 13, 14, 15 and 16: `no-set-singletons.test.js`
- 17: module-scope literals in the cdp-uploader stub
- 21: the "WYSIWYG guarantee" test title in `real.requests.test.js`
- 29: `refreshesWithoutSaving` in the search controller
- 31 and 32: the dashboard controller test titles and assertions
- 34 and 105: the already-deleted journey test titles
- 35, 36 and 37: `add-form-session.js`
- 38 and 39: `unsaved-claim.js`
- 44: the second `escapeRegExp` in the documents tests
- 45: `renderCards` and `renderAnsweredCards` in permanent-address
- 49: `guardedJourneyPath` in the entry guard
- 51: the `pageRouteOptions` JSDoc
- 53: the two sign-in refusal lines that log only `err`
- 60 and 94: the `createLogger` name
- 67: the stub metrics logger set-up in `publish-metrics.test.js`
- 74 and 77: the stale-save line's message constant and its missing `event.reason`
- 76 and 101: the save fallback's log level
- 79: the three sign-out and organisation redirects that log nothing
- 7, 8, 92 and 93: the manifest fixture and the "Should use cache" test in `context.test.js`

### The organisation on log lines that have none: EUDPA-917 (2 items)

- 47: EUDPA-808 added the organisation to the party picker's and the transporter list's four paging lines ("page is not a page number" and "page is past the last page") and then took it out again, because we don't add an organisation where the code has none. These lines go to EUDPA-917. The transporter restart line does carry it: d69bd906
- 82: the backend refusal lines that already know the organisation now log it in `tenant.id`. "Backend refused request" and the fulfilment 403 also carry the signed-in user in `user.id`. The refusal lines that don't know the organisation go to EUDPA-917, because we don't add an organisation where the code has none. d69bd906, 6b66965f

### Not changed: decided against (4 items)

- 62, 63, 86 and 96: `isNamed` is older than this ticket here and in the plants frontend, where it came across unchanged from `message-naming.js` on `main`. Three other services have copies of it. Renaming only those three copies would give one helper two names, so the rename is left for a change that covers all five.


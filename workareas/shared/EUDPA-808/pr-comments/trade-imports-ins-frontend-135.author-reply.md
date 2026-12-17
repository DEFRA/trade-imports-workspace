@amieljemei, the fixes for your review are pushed to `chore/EUDPA-808-structured-ecs-logging-across-all`, and CI is green. The numbers below are the ones in your table. Numbers in brackets are rows you merged into that row.

Where the same code came in with this ticket in another Node service, the same fix went there too.

**Fixed: log lines and the code that writes them**

- 27: `definedOnly` now treats an empty string as no value, so `handshake-context.js` passes `notificationId` straight through. 3bfc73c, 57276a5
- 35, 36: the record id redirect line carries `tenant.id` and `user.id`, and a test asserts the whole line. 65aad7f. The test expects an empty `error.type`, because Joi's `ValidationError` class has no name: EUDPA-910
- 62: the two sign-in callback messages read the path from `authPaths.signInOidc` again. 4f52c13
- 68, 72: no IDM sign-in line carries the session id. The refusal test pins the whole line, with no absence check, and its title names the user and correlation ids. 641bc93
- 95: `mergeLineFields` uses the named `NESTED_KEYS_JOINED_ONE_LEVEL_DEEP` constant again, like the other copies. 9207077
- 102 (54, 60, 78, 98): one `loggableError(err)` in `log-fields.js`. `request-dependency.js` and the address lookup controller call it, with no `instanceof` of their own. 045b18b. Only this service keeps a parse failure's input off the line. The animals and plants frontends, INS administration and the routing proxy have no such check. Adding one changes what four services log, so it is left for a separate change: EUDPA-909
- 106 (23, 39, 48): the page lines are written through `request.logger`, so no controller builds `url.path` by hand. 9a18be8, 78c615d
- 107 (19, 28): one `handshakeLogFields(context)`, used by `logHandshakeIds` and `add.controller.js`, with no flat context object left. df20890, 5babb54
- 113 (8): the retry line writes the host and port as the options give them, and `serverAddress` is gone. 0ee7ce7
- 114 (101, 14, 56, 63): `user.id` on a sign-in line is the Defra ID contact id. On a Defra ID sign-in, `crn` holds the token's `contactId` (`plugins/auth.js:47`). One `signInIdsFields` writes the ids for the three sign-in lines. 79ece29
- 10: the message is now "Webpack manifest could not be read". 4fe73ef
- 88: the metric names go to `namedValuesText` as a list, joined with ','. 7ddca24
- 89, 90: one start line, "Server started successfully", with the port in `tenant.message`, and a test that records it. e80f8c6

**Fixed: tests**

- 3 (2): the OIDC retry test sets the discovery URLs through the real config, with no mock of `config.js`. b0f5c7c
- 4, 5, 6, 7: the discovery, token refresh, token exchange and JWKS tests compare the whole external-call line, so the action, outcome and duration are all checked. 6e20eee
- 12: the title is now "Should refuse to start when Defra ID discovery keeps failing". d24cee2
- 25, 26, 44, 49, 51, 53: the address delete, edit and view tests and the transporter delete, start and view tests record and assert each line. ccc756c, 268e74d, 2b091fd, d03972a, b0bbb84, 09a618c
- 41: the commercial and private transporter tests assert the created, refused and failed lines. c3d65c2, b3f440f
- 108 (20, 21): the add page tests assert its four lines whole. 453da94
- 29, 38: each test states the exact `tenant.message` text, with no conditional or formatting in the test. 30f1b11, bc54d03
- 57: each notification type test asserts the exact set of lines the request writes. 242d7c0
- 61: removed the `not.toContain('DOWNING')` check. 569c713
- 64: the "in full" tests assert the whole error through `ecsError(err)`. 99c57ec
- 67: the title now says "with the user's id". 12765fe
- 75: the `#catchAll` set-up has one Boom response builder, and `mockStack` is gone. 6eefc32
- 79: added tests for the `url` join and for the side that wins a shared key in `mergeLineFields`. 6714e5c
- 82: added a test that a line logged with hapi tags is written without `tags`. 14274a3
- 84: added a test that a value of 0 or false is kept. b560fd7
- 87: the completed-request test title says only what the test asserts. 652cc66
- 93: the three `ecs-log-lines.test.js` titles no longer give reasons the assertions do not prove. a845d4d
- 110 (80): the empty-input `eventFields` cases sit in one `test.each`, with a null reference and `undefined` added. 57276a5
- 112 (86): the request logger test routes share one page-shown handler. 9874258

**Fixed: test helpers**

- 103 (1, 9, 59, 66, 69, 71, 74, 85): every expected line this ticket added is built through `ecsLine`, with no `ECS_PLATFORM_FIELDS` spread by hand. bd74578, 076a10c. The Redis connection tests still spread it, but those lines are older than this ticket: EUDPA-909
- 104 (92): `organisationInfoLine` builds the address book's info lines, in the address book's `organisation-info-line.test-support.js`, and the add and transporter tests import it from there. f947e26, 00f4655
- 22, 24: the stored address type case in the add test and the address type start test build their line with `organisationInfoLine`. 00f4655
- 105 (30, 32, 42, 46, 58, 65, 70): the level-named aliases are gone. Tests call `linesWithMessage`, and the list privacy test asserts `log.level`. f6aa4f6
- 11: one `ecsError(err)` builder replaces `ANY_ECS_ERROR`. 9def418
- 91: the recorders' doc comments say what each one does, with no exempt-field list. The names stay, the same in all five services. b0e0c9f

**Fixed: docs**

- 15: `architecture.md` says which lines carry the request fields and which carry `trace.id`. 0c2af58
- 16: `features.md` names every field of the discarded-roles line. 26f78b8
- 17, 18: `testing.md` describes `ecs-log-lines.js` once, listing each export and what `recordEcsLogLines()` returns. d052500

**Not changed**

- 13, 31, 33, 34, 37, 43, 45, 47, 50, 52, 81, 99: the code is older than this ticket, so it is left for a separate change: EUDPA-909
  - 33: this ticket only changed the fields inside both copies.
  - 43, 47: the two `NO_TYPE_CHOSEN_MESSAGE` constants are on `main`.
  - 99: the animals and plants frontends' token verification and permissions failure lines are on `main`.
- 96: the property keeps the name `crn`. Renaming it to `contactId` touches the profile and session in every frontend, so it is left for a separate change: EUDPA-909
- 100 (76, 94, 97): the `eventFields` key differs between services, `journeyId` in animals and plants and `notificationReference` here and in INS administration. `pino-logging.md` section 4 says which key each service takes. Renaming is left for EUDPA-912
- 111 (109, 40, 55, 77): `tenantFields` stays as it is. `logging.md` sends a value that is not about the organisation to `tenant.message`, and these lines follow it. The name stays because it writes both tenant fields, `tenant.id` and `tenant.message`.
- 73: this service keeps the `data?.cause` fallback in `catchAll`. The countries service throws `Boom.serverUnavailable` with the reference data error as its cause, and that is the error to log. Plants, INS administration and the routing proxy have no such caller, so they dropped it.
- 83: `isNamed` is on `main` in the animals and plants frontends. Renaming it only in the three services that copied it would give one helper two names.


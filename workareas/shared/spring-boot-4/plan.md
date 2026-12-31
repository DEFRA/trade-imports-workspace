# Moving the Java services to Spring Boot 4: the plan

Ticket: "Move the Java services to Spring Boot 4" (EUDPA-852). Written 31 December 2026.

This was a read-only investigation. **Nothing has been compiled or run on Boot 4.** Findings come from our code on `main`, the official guides, library source and CI logs. "Inferred" means read from source but not run.

## 1. Summary

**It is a medium-sized job made of small, repetitive pieces.** No service needs redesigning, and nothing found blocks the move.

| Question | Answer |
|---|---|
| How big is it? | 8 services: 5 small, 3 medium. About 45 main Java files and about 170 test files, mostly import changes |
| Where do we go? | 3.5.16 to **4.1.4** in every service. Then a small, separate step to 4.2 |
| Is it urgent? | Yes, but not an emergency. Free support for 3.5 [ended on 30 June 2026](https://api.spring.io/projects/spring-boot/generations) |
| Is it gentle? | The code edits are. The danger is changes that compile and then behave differently |
| How many increments? | **18**: 1 to prepare, 8 pairs (safety tests, then the upgrade), 1 to close out |
| Which service goes first? | **The stub**, not animals-backend. Its upgrade is increment 3, so we learn early. ins-backend goes second, to prove the queue library |
| Is anything waiting? | auth waits for its own open pull request. reference-data and animals-backend wait for germinal products. The other five can go now |

**The three things that matter most**

1. A missed Mongo setting could point a service at a database called `test`.
2. A missed health setting makes `/health` depend on Mongo, and CDP restarts tasks that fail `/health`.
3. A missed JSON import can compile and then be ignored. In two services that breaks an access token.

Each has a test in this plan that goes in **before** the upgrade.

**What I need from you**

- A go to start.
- Nothing else. The ticket changes in section 10 were agreed and made on 31 December 2026.

## 2. What the November failures tell us

Very little. All seven Dependabot pull requests stopped at the same line, before any Java was compiled.

- Boot 4 renamed `spring-boot-starter-aop` to `spring-boot-starter-aspectj` ([guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)).
- plants-backend also failed because Boot 4 stopped supplying a version for `spring-retry` ([log](https://github.com/DEFRA/trade-imports-plants-backend/actions/runs/46036338269)).
- So the red builds are not evidence that the move is hard, or that it is easy.

## 3. Target versions, and why

| Boot line | [Free support ends](https://api.spring.io/projects/spring-boot/generations) | Verdict |
|---|---|---|
| 4.0 | 31 December 2026, today | Do not stop here |
| **4.1** | 31 July 2027 | **Go here now** |
| 4.2 | 31 December 2027 | Go here next |

**Why not straight to 4.2?**

- Our SQS library, Spring Cloud AWS, supports 4.2 only in version 4.3, which is still a [pre-release](https://github.com/awspring/spring-cloud-aws/releases) (4.3.0-M2).
- dynamics-gateway and ins-backend use it.
- The other six could go to 4.2 now, but we would then run two Boot lines.

**The cost of this choice:** the 4.2 step must happen before 31 July 2027.

| Dependency | Now | Target | Where |
|---|---|---|---|
| `spring-boot-starter-parent` | 3.5.16 | 4.1.4, or the newest 4.1.x on the day | All 8 |
| springdoc | 2.10.2 or 2.10.3 | [3.2.0](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0). Not later: 3.2.1 is for Boot 4.2 | All 8 |
| Spring Cloud | 2025.0.3 | [2025.1.6](https://github.com/spring-cloud/spring-cloud-release/wiki/Supported-Versions) | reference-data |
| Spring Cloud AWS | 3.4.2 | 4.2.2 | dynamics-gateway, ins-backend |
| `spring-retry` | supplied by Boot | 2.0.13, pinned by us | animals-backend, plants-backend |
| Tomcat pin 10.1.63 | pinned | Delete. Boot brings [11.0.30](https://github.com/spring-projects/spring-boot/blob/v4.1.4/gradle.properties) | 7 today. auth's open pull request adds it there too |
| Netty pin 4.1.142 | pinned | Delete. Boot brings 4.2.22 | animals-backend, dynamics-gateway, ins-backend |
| Testcontainers pin 2.0.5 | pinned | Delete. Boot brings the same version | All 8 |
| Java | 25 | Keep 25 | All 8 |

Boot 4.1.5 is [due on 21 January 2027](https://github.com/spring-projects/spring-boot/milestones). If it arrives part-way through, move everything to it at close-out.

**One gap in support:** the Spring Cloud AWS [table](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions) pairs 4.2.x with Boot 4.0.x and does not mention 4.1. That is why ins-backend goes second.

## 4. What each service needs

| Order | Service | Size | Main Java files | Test Java files | What is special about it |
|---|---|---|---|---|---|
| 1 | stub | Small | 7 | 16 | Serves the access token. Opens a second Tomcat port |
| 2 | ins-backend | Medium | 8 | 21 | SQS, Netty, Spring Security client, outgoing HTTP |
| 3 | dynamics-gateway | Medium | 9 | 31 | SQS, Netty, Azure Service Bus. No database |
| 4 | address-book | Small | 4 | 22 | Its whole OpenAPI document is compared in a test |
| 5 | plants-backend | Small | 4 | 20 | Commit retry and Lombok builders |
| 6 | auth | Small | 2 | 7, plus at least 4 from its open pull request | Sign-in. **Missing from the ticket** |
| 7 | reference-data | Small | 2 | 21 | Spring Cloud OpenFeign. Reads the access token |
| 8 | animals-backend | Medium | 8 | 34 | Most tests, stored animal weights, outbox, commit retry |

- The totals are 44 main files and 172 test files.
- Test files were counted by searching for Jackson 2 imports, moved Boot classes and old Mongo names.
- dynamics-gateway and animals-backend carry the most test work.

The counts exclude optional tidy-ups. The analysts sized plants-backend "medium" and its checker "small"; I agree with the checker.

## 5. Which service goes first

The ticket used to say animals-backend. **The evidence says the stub.**

| Test | stub | animals-backend |
|---|---|---|
| Uses the common recipe: Mongo, Jackson, Tomcat pin, springdoc, metrics | Yes | Yes |
| Data at risk if we get it wrong | None: it stores nothing | Notifications and the outbox |
| End-to-end tests on its pull request | **All suites**, by default in `config/e2e-tests-pr-scope.json` | Animals and admin-animals suites, plus tests tagged `@animals-backend` |
| Clash with work in progress | None: its checkout is on `main` | The germinal products branch changes 22 files, including 5 or more the upgrade must edit |

The clash includes `IntegrationBase`, `NotificationControllerTest`, `NotificationServiceTest`, `AdminNotificationIT` and `GbnAgMapperTest`.

**auth was also a candidate.** It has no Jackson mapper code or Tomcat pin on `main`, so it would prove less of the recipe.

**No single service needs the whole change.** So we prove it in two steps:

1. The stub proves the common recipe.
2. ins-backend proves SQS, Netty 4.2 and Spring Cloud AWS 4.

If ins-backend shows that Spring Cloud AWS 4.2.2 does not work on Boot 4.1, the other six services carry on. The two SQS services then skip 4.1 and go straight to 4.2 later ("If the queue library fails", at the end of section 8).

## 6. Silent changes, and how we prove each one safe

These compile and may pass today's tests.

### Affecting several services

| Risk | What goes wrong | Services | Proof |
|---|---|---|---|
| Mongo settings renamed from `spring.data.mongodb` to `spring.mongodb` | With nothing renamed, the service uses [a database called `test`](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java) | 7, not dynamics-gateway | New assertion in `DefaultProfileIT`: the database name is the configured one |
| Health setting renamed from `management.health.mongo` to `mongodb` | `/health` fails when Mongo is down, and CDP restarts every task (`animals-backend docs/design-notes.md:90`) | The same 7 | New test: no Mongo health bean exists |
| Old Jackson annotations are ignored | Fields change name, or are not read | stub, reference-data, dynamics-gateway, animals-backend, plants-backend | New tests on exact field names, plus a build rule (section 7, step 9) |
| Jackson defaults change | A missing `boolean` or `long` is refused, and fields are reordered | All 8 | One setting keeps the old behaviour (section 7, step 5) |
| Outgoing HTTP calls [ask for gzip](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/http/client/JdkClientHttpRequestFactory.java) | A proxy or upstream might handle it badly | auth, ins-backend | Turn it off for the move, and test that the header is absent |
| Error bodies lose `"type":"about:blank"` | A small change in two services' error bodies | stub (2 places), ins-backend (1) | Set the type explicitly, and test the full body |

animals-backend builds the same HTTP client (`RestClientConfig.java:47`), but nothing uses it (`docs/design-notes.md:158`). It needs no gzip change.

**How likely is the `test` database?** Less than the first reports said. I read the Boot source to settle it:

| Mistake | Result (inferred) | Caught today? |
|---|---|---|
| Nothing renamed | Uses `test` | Yes, by `MongoConfigIT` |
| Java renamed, `application.yml` not | Will not start | Yes |
| Only `database` missed in `application.yml` | Will not start, unless `MONGO_URI` names a database | Yes |
| **Only the test settings get the new name** | **Tests pass and the deployed service uses `test`** | **No** |

The last row is what a rushed fix of a red test looks like. The new assertion closes it.

**The health check is also heavier now.** Boot 4's version [lists every database](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/health/MongoHealthIndicator.java) first. It could fail with Mongo up if our CDP user may not do that (unconfirmed).

### Affecting one or two services

| Service | Risk | Proof |
|---|---|---|
| stub | Token reply changes from `access_token` to `accessToken` (`Token.java:3-4,12`) | New test on the exact field names |
| reference-data | Calls MDM with `Bearer null` (`client/Token.java:3-4,12`) | New test on the `Authorization` header, then a real call in the test environment |
| dynamics-gateway | An event with no `aggregateVersion` is deleted, not forwarded (`OutboxEvent.java:18`) | Existing tests catch it. The step 5 setting prevents it |
| dynamics-gateway | Dead-letter screens show a count of 0 (`DlqListResponse.java:15` and 2 more) | Existing tests, plus `deduplication_id` |
| dynamics-gateway, ins-backend | SQS client moves to Netty 4.2, which the AWS SDK [does not officially support yet](https://github.com/aws/aws-sdk-java-v2/issues/6757) | A TLS queue test and a real message in dev |
| auth | An ordinary sign-in through auth gets a 400 (`BeginSignInRequest.java:23`) | Existing tests catch it. The step 5 setting prevents it |
| animals-backend | `totalGrossWeight` is stored as a different type (`Species.java:23`) | New test on the raw stored type |
| animals-backend, plants-backend | Saves return 500 because Lombok writes old annotations | Existing tests, but **only if the settings file reaches the Docker image** (section 7, step 8) |
| animals-backend | A failed replay leaves no audit record (`OutboxReplayService.java:48-61`) | Existing tests, once moved to the new exception |

## 7. The common recipe

Every upgrade pull request follows these steps. Line numbers are from `main` on 31 December and will drift.

**1. `pom.xml` versions**

- Set the parent to 4.1.4 and springdoc to 3.2.0.
- Rename `spring-boot-starter-aop` to `-aspectj`. The timing metrics need it, so do not just delete it.
- Rename `spring-boot-starter-web` to `-webmvc`.
- Replace `spring-boot-starter-test` with `spring-boot-starter-webmvc-test`.
- Add `spring-boot-restclient` in test scope. This is enough only because the safety-test increments remove the unused `RestTemplate` beans from auth and ins-backend first.

**2. `pom.xml` pins**

- Delete the Tomcat, Netty and Testcontainers properties and their managed entries.
- Delete the `maven-dependency-plugin` pin where it is 3.9.0: stub, plants-backend, reference-data, dynamics-gateway, and auth once its open pull request merges. Boot 4.1.4 supplies 3.10.0.
- Keep that pin in animals-backend and address-book, where it is 3.11.0.
- Add the Maven groups `tools.jackson.core`, `.datatype`, `.module` and `.dataformat` to the version-clash check.

**3. Mongo and health settings, in one commit**

- Move `uri`, `database`, `ssl` and our own keys from `spring.data.mongodb` to `spring.mongodb`.
- **Leave `auto-index-creation` under `spring.data.mongodb`.**
- Rename `management.health.mongo` to `management.health.mongodb`.

| Service | `application.yml` | `-local.yml` | `-integration-test.yml` | `MongoConfig.java` | Tests that set the old name | Health |
|---|---|---|---|---|---|---|
| stub | 8-21 | 18-21 | 8-21 | 35-38, 51-54 | `IntegrationBase:23-24` | 66-67; test 69-70 |
| ins-backend | 25-38 | 28-31 | 8-21 | 28-31, 44-47 | `IntegrationBase:88-89` | 113; test 68 |
| address-book | 8-21 | 22-25 | 8-20 | 28-31, 44-47 | `IntegrationBase:123-124` | 76-78; test 56-58 |
| plants-backend | from 9 | from 23 | from 9 | 30-33, 46-49 | `IntegrationBase:61-62`, `NotificationExpiryDisabledIT:14`, `NotificationExpiryStartupIT:11`, `NotificationExpiryIT:25` | 75; test 57 |
| auth | 8-21 | 22-25 | 8-21 | 35-38, 51-54 | `IntegrationBase:56-57`, and `IdmThroughCdpProxyIT` from its open pull request | 97; test 86 |
| reference-data | 12-25 | 22-25 | 8-21 | 35-38, 51-54 | `IntegrationBase:48-49`, `MdmThroughCdpProxyIT:59` | 69-70; test 75-76 |
| animals-backend | 11-24 | 23-26 | 9-11 | 36-39, 52-55, 104 | `IntegrationBase:125-126`, `NotificationExpiryStartupIT:19`, `NotificationExpiryDisabledIT:17`, `NotificationExpiryIT:33` | 88-90; test 67 |

CDP config was checked and needs no change. Recheck it before each upgrade.

**4. Moved Spring Boot classes**

| Class | New package, after `org.springframework.boot.` |
|---|---|
| `WebMvcTest`, `AutoConfigureMockMvc` | `webmvc.test.autoconfigure` |
| `TestRestTemplate` | `resttestclient` |
| `Health`, `HealthIndicator`, `AbstractHealthIndicator` | `health.contributor` |
| `ValidationAutoConfiguration` | `validation.autoconfigure` |

Add `@AutoConfigureTestRestTemplate` to `IntegrationBase`, not to one test class. Otherwise the tests should start the application twice.

**5. Keep today's JSON behaviour**

Add this to every `application.yml`:

```yaml
spring:
  jackson:
    use-jackson2-defaults: true
    mapper:
      detect-parameter-names: true
```

- It keeps field order, missing numbers and trailing text working as now ([source](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/cfg/MapperBuilder.java)).
- Boot still [writes dates as text and ignores unknown fields](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-jackson/src/main/java/org/springframework/boot/jackson/autoconfigure/JacksonAutoConfiguration.java).
- The second setting is needed because the first turns it off, and Boot 3.5 had it on.
- It does **not** reach mappers or HTTP clients we build by hand, or fix old annotations.

**6. Main code to Jackson 3**

- Change `com.fasterxml.jackson.core` and `.databind` to `tools.jackson`.
- **Do not change `com.fasterxml.jackson.annotation`.** That package stays, so never use a blanket find and replace.
- Inject `JsonMapper` instead of `ObjectMapper`.
- Catch `JacksonException` instead of `JsonProcessingException`.
- Rename `asText()` to `asString()` in main code.

**7. Tests to Jackson 3**

- Make the same changes, with mappers built by `JsonMapper.builder()`.
- `fieldNames()` becomes `propertyNames()`. It returns a collection, so also remove `.toIterable()`.
- Remove `catch (IOException)` around JSON parsing. It no longer compiles.
- **Leave the Jackson 2 exception in `CapturingEmfEnvironment`.** The AWS metrics library still throws it.

**8. Lombok setting: animals-backend and plants-backend only**

- Add `src/lombok.config` containing `lombok.jacksonized.jacksonVersion += 3`.
- **It must be under `src`.** The Dockerfiles copy `src` but not the repo root, and build with `-DskipTests`.
- A file at the root would pass CI's tests and ship a broken image.

**9. Stop old imports coming back**

- Add a Checkstyle rule that bans `com.fasterxml.jackson.databind` and `.core`. Checkstyle also reads our tests, so exempt `CapturingEmfEnvironment` by name.
- auth has no Checkstyle on `main`. Its open pull request adds it, so this step cannot be done there until that merges.
- It is needed because springdoc 3.2.0 [keeps Jackson 2 available](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/springdoc-openapi-starter-common/pom.xml) to the compiler. **A green compile does not prove this work is finished.**

**10. Look for missed settings, then test without the helper**

- Run once with `spring-boot-properties-migrator`, which logs renamed settings.
- Remove it and run the tests again. It hides missed renames while it is present.

**11. Update the docs** that name Boot 3.5, Tomcat 10.1 or Netty 4.1 in that repo.

### Checks for every upgrade

| When | Check |
|---|---|
| Before pushing | `./mvnw clean verify` is green, and **no safety-test assertion has changed** |
| Before pushing | A search of `src/main` finds `com.fasterxml.jackson` only in `.annotation` imports |
| On the pull request | Every CI check is green, "E2E Tests" included |
| On the pull request | The description shows the diff of the safety-test files |
| After merging | Publish is green, the new version is on dev, and the dev test run passes. **auth: no dev test run is documented**, so its manual checks replace it |
| On dev | `/health` answers 200, metrics and logs arrive, and **a record created before the deployment can still be read** |

**What may change in a safety test:** imports and the mapper's type. Nothing else.

- `DefaultProfileIT` must not name the Mongo setting at all. It sets only `MONGO_URI`, as CDP does, and that is what makes its database check trustworthy.
- Boot's own mapper changes from `ObjectMapper` to `JsonMapper`.
- `WebMvcTest` and `TestRestTemplate` move package.
- If an assertion has to change, stop: the behaviour has changed.

The last check in the table proves the database name for real. The stub stores nothing, so ins-backend is the first to use it.

### Rollback for every upgrade

- Redeploy the previous version from the CDP Portal, then revert the pull request.
- Stored data should need no repair, because we keep the stored formats the same.
- The safety tests stay, because they pass on both versions.

## 8. The increments

Each service is a pair: safety tests on Boot 3.5, then its upgrade.

| Increments | Service | Waits for |
|---|---|---|
| 1 | Workspace | Nothing |
| 2, 3 | stub, **the canary** | Increment 1 |
| 4, 5 | ins-backend, the second proof | The stub healthy on dev, its safety-test assertions unchanged |
| 6, 7 | dynamics-gateway | ins-backend healthy on dev |
| 8, 9 | address-book | ins-backend's result. If the queue library failed, go here next |
| 10, 11 | plants-backend | The pair before |
| 12, 13 | auth | Its [open pull request](https://github.com/DEFRA/trade-imports-auth/pull/14), which has a merge conflict today |
| 14, 15 | reference-data | Germinal products merging |
| 16, 17 | animals-backend | Germinal products merging, and plants-backend done |
| 18 | Close out | Every service |

- **A waiting pair never holds up another.** If auth or germinal products is late or early, move that pair.
- **Do not write another service's safety tests until the stub's have survived its upgrade.** That proves the pattern before we copy it.

**Branch names**, the same in every repo:

- Safety tests: `chore/EUDPA-852-boot-4-safety-tests`
- Upgrades: `chore/EUDPA-852-spring-boot-4`

**Have only one pushed branch of each name at a time.** This applies to both names.

- The stack uses every repo's image for the branch name it is testing (`tim/src/stack/start.js:78`).
- Two pushed branches with one name are tested together, so a failure in one shows in both.
- This probably happened before: an ins-backend Dependabot pull request failed because two other repos' containers exited ([run](https://github.com/DEFRA/trade-imports-ins-backend/actions/runs/46455783268)).

Delete each branch after merging. The stack ignores images whose branch has gone (`tim/src/stack/start.js:67-78`).

### Increment 1: prepare the workspace

**Repo:** workspace, plus dynamics-gateway's generated Dependabot file.

1. Add dynamics-gateway to the `spring-cloud-aws-dependencies` hold in `config/dependency-sets.json`.
2. Remove its hold on `spring-cloud-aws-starter-sqs`, which names the wrong package.
3. Regenerate with `tim deps dependabot trade-imports-dynamics-gateway --write`.
4. Close dynamics-gateway's open [Spring Cloud AWS 4.2.2 pull request](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62).

- **Why now:** that pull request is green, and the hold does not cover it. A nightly job or a person could merge it on Boot 3.5, which the library does not list as supported.
- **Leave auth's Dependabot file alone until its open pull request merges.** auth's hold on OpenFeign 5 has gone from the config but is still in that file, so regenerating it would drop the hold.
- OpenFeign 5 on Boot 3.5 broke all 78 of reference-data's integration tests ([pull request](https://github.com/DEFRA/trade-imports-reference-data/pull/51)). auth's pull request removes OpenFeign, which ends the problem.
- If anything must regenerate auth's file sooner, put the hold back first.
- **Check:** `tim deps policy` reports the package as `held` for dynamics-gateway.
- **Rollback:** revert.

### Increments 2, 4, 6, 8, 10, 12, 14 and 16: safety tests, still on Boot 3.5

One pull request per service, each just before that service's upgrade. They are listed together because they share a pattern.

- They only add tests, plus a few removals of dead code in ins-backend and auth.
- They are worth having even if the upgrade never happens.
- Each must pass on 3.5 first.
- After the stub's upgrade, you can write several at once on your machine. Push and merge one at a time.

**All seven Mongo services**

- `DefaultProfileIT` asserts the database name.
- No Mongo health bean exists. Look for both `mongoHealthContributor` and `mongoHealthIndicator`.

**All eight services**

- Compare full 400, 404 and 500 error bodies. These are easy to miss.
- Compare content, not field order. Avoid Jackson types where you can, so the upgrade has less to edit.

| # | Service | Also add | Also remove |
|---|---|---|---|
| 2 | stub | Token reply has `access_token` and `expires_on`. `PUT /faults` without `expiresInSeconds` | |
| 4 | ins-backend | Queue client over TLS (copy the pattern in dynamics-gateway's `SqsThroughCdpProxyIT`). Message with text after the JSON. `eventType` sent as an object: assert only that the message is deleted, because the logged error will change. Automatic index creation. No `Accept-Encoding` on outgoing calls | Unused `RestTemplate` beans (`RestClientConfig:82-97`) |
| 6 | dynamics-gateway | Full PIMS payload for all 4 versions, using Boot's own mapper. `deduplication_id` in the dead-letter list. Correct the 4 numeric dates in `pims-v0.2.0` and `pims-v0.4.0` test files | |
| 8 | address-book | Nothing extra | |
| 10 | plants-backend | Commit-retry test, adapted from animals-backend with a cut-down `TransientMongoFailure` helper. Exact field list for save, list and fulfilments | |
| 12 | auth | Sign-in without `forceReselection`, named for that case. No `Accept-Encoding` on calls to IDM | **The two unused `RestTemplate` beans in `RestClientConfig`.** The open pull request keeps them |
| 14 | reference-data | MDM receives `Bearer test-token` and the token is fetched once. Unknown `resultType` | |
| 16 | animals-backend | Raw stored type of `totalGrossWeight`. Reading an old text value. Content of the SNS message | |

- **auth waits for its open pull request,** ["Make every pin one a bot moves"](https://github.com/DEFRA/trade-imports-auth/pull/14). It adds the missing `DefaultProfileIT` and removes OpenFeign.
- **Redo auth's analysis after that merges.** It changes the build, logging, HTTP client and tests. Increment 13 lists what we know so far.
- **Check:** CI green. **Rollback:** revert. No behaviour changes.

### Increment 3: upgrade the stub (first proof)

Follow the recipe, plus:

| File | Edit |
|---|---|
| `Token.java:3-4` | Import `JsonNaming` and `PropertyNamingStrategies` from `tools.jackson.databind`. **Do this first** |
| `StsSimulatorPortConfig.java:5,22,27` | Import `org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory`. Rename `addAdditionalTomcatConnectors` to `addAdditionalConnectors` |
| `FileUtils`, `CountriesController`, `PortsOfEntryController`, `ProductController` | Move to Jackson 3 together, because they pass `JsonNode` between them |
| `FaultsController.java:91,102` | Set the type to `about:blank` |

- **Extra check:** ins-backend's address lookup works end to end. It is the only thing that uses the second port.
- **Stop here and update the recipe** with anything the build found that this plan missed. Do not start ins-backend until dev is healthy.

### Increment 5: upgrade ins-backend (second proof)

Follow the recipe, plus:

| File | Edit |
|---|---|
| `pom.xml:24` | Spring Cloud AWS 4.2.2. Keep the AWS SDK list above it |
| `application.yml:18-21` | Delete the 4 security excludes, and `spring-security-config` from the pom |
| `AddressLookupConfigTest:21,47,107` | Remove `OAuth2ClientAutoConfiguration`. **Do not add `spring-boot-security-oauth2-client`**: it would put a login on every endpoint |
| `RestClientConfig:34` | `factory.enableCompression(false)` |
| `FederatedTokenConfig:99,137,148` | Use `configureMessageConverters`, `JsonMapper`, and catch only `RuntimeException` |
| `AddressLookupController:70` | Set the type to `about:blank` |
| `NotificationSqsListenerTest:126`, `AddressLookupMapperTest:101` | Expect `tools.jackson.core.exc.StreamReadException` |

- **Extra check on dev:** a real queue message is received and stored, and an address lookup works.
- **Read the index check carefully.** `AggregatedNotificationIndexMaintenance:32-57` drops an index and can delete documents at startup, so prove the database name first.
- **If the queue library fails:** close this pull request, keep the safety tests and go on to address-book. Then follow "If the queue library fails" at the end of this section.

### Increment 7: upgrade dynamics-gateway

Follow the recipe, without the Mongo step, plus:

| File | Edit |
|---|---|
| `pom.xml:29` | Spring Cloud AWS 4.2.2. Keep the AWS SDK list above it |
| `MetricsConfig.java:15`, `MetricsConfigTest.java:27` | `MetricsEndpoint` is now in `org.springframework.boot.micrometer.metrics.actuate.endpoint` |
| `DlqMessage:18`, `DlqListResponse:15`, `NotificationQueueDepth:15` | `JsonNaming` from `tools.jackson` |
| 5 catch blocks and 1 `throws` | `JacksonException`: `EventsSendController:41`, `NotificationSqsListener:137`, `PimsPayloadMapper:25,50`, `DlqService:141`, `EventEnvelope:14` |
| `PimsPayloadMapperTest`, `NotificationSqsListenerTest` | One shared mapper that refuses unknown fields and allows missing numbers |

- **Extra check on dev:** send one real event over websockets and see it arrive. No test completes that path.
- **Correction to earlier research:** the Azure send does not run on Netty, so this is an ordinary check, not a Netty risk.

### Increment 9: upgrade address-book

Follow the recipe, plus:

| File | Edit |
|---|---|
| `JacksonConfig.java` | Return a `JsonMapperBuilderCustomizer`. The date setting moves to `DateTimeFeature` |
| `IdentityHeaderFilter.java:51-56` | Use `jsonMapper.writer()` |
| `OpenApiConfig.java:51-54` | Delete the `modelResolver` bean |
| `OpenApiArtifactGeneratorIT:8-10` | New packages for the three Mongo classes |

- **Extra check:** regenerate `docs/openapi/addresses.yml` and read the difference. Question any changed field, type or required list.
- `api-contract.locked.yaml` is not regenerated. If its test fails, treat that as a contract change.

### Increment 11: upgrade plants-backend

Follow the recipe, including step 8, plus:

| File | Edit |
|---|---|
| `pom.xml:73` | `spring-retry` 2.0.13 |
| `application.yml:31` | Delete `write-dates-as-timestamps`. It should stop startup if left (inferred) |
| `application.yml:28` | **Keep** `fail-on-empty-beans: false` |
| `StrictLocalDateModule`, `NotificationView`, `TraderOrganisationHeaderFilter` | Jackson 3 |

- **Extra check:** save a draft end to end on the built image. It is the only proof that the Lombok setting reached it.
- This proves retry and Lombok before animals-backend needs them.

### Increment 13: upgrade auth

Start only when auth's open pull request has merged. Follow the recipe, plus:

| File | Edit |
|---|---|
| `RestClientConfig.java`, where it builds `JdkClientHttpRequestFactory` | `factory.enableCompression(false)` |
| `IdmProperties.java:8`, `SignInRefusal.java:11-13` | Optional: replace deprecated names |

That pull request also adds work here:

| It adds | So this increment must |
|---|---|
| A Tomcat 10.1.63 pin | Delete it (step 2) |
| `maven-dependency-plugin.version` 3.9.0 | Delete it (step 2) |
| A version-clash check that lists only Jackson 2 groups | Add the `tools.jackson` groups (step 2) |
| `IdmThroughCdpProxyIT`, which sets `spring.data.mongodb.uri` | Rename the setting (step 3) |
| `EcsEventEncoderTest`, `ExceptionWithoutInputTest` and `CapturedLogs`, which use Jackson 2 | Move them to Jackson 3 (step 7) |
| Checkstyle and `config/checkstyle/code-quality.xml` | Add the import ban (step 9) |

**Required checks on dev.** No test run is documented for auth after a deployment (`docs/testing/e2e-tests-cdp.md`), so these are not optional:

1. An ordinary sign-in works.
2. A session created before the deployment still works.

- On the pull request, "E2E Tests" runs the INS suite with IDM sign-in switched on, against our IDM stub.
- Dev and test use our own IDM stub. Check again when auth first points at the real IDM.

### Increment 15: upgrade reference-data

Wait for germinal products to merge. Follow the recipe, plus:

| File | Edit |
|---|---|
| `pom.xml:25` | Spring Cloud 2025.1.6, **in the same pull request as Boot**. Spring Cloud checks the Boot version at startup |
| `client/Token.java:3-4` | `JsonNaming` from `tools.jackson` |
| `ExceptionWithoutInputTest` | Check that the new parse error still quotes its input |

- **Extra check in the test environment:** one real MDM call. Our stub does not check the token, so dev cannot prove this.

### Increment 17: upgrade animals-backend

Wait for germinal products to merge. Follow the recipe, including step 8, plus:

| File | Edit |
|---|---|
| `pom.xml:89-90` | `spring-retry` 2.0.13 |
| `application.yml:27-31` | Delete `write-dates-as-timestamps` |
| `MongoConfig`, `mongoCustomConversions` | Use `MongoCustomConversions.create(...)`. Register the two date converters and set `bigDecimal(STRING)` |
| `CdpScanResultForm.java:23,48` | `ValueDeserializer`. If missed, scanned files are not recorded |
| `StrictLocalDateModule.java:27` | Extend `JacksonModule` |
| `OutboxPublishService:100,123`, `OutboxReplayService:48` | Catch `JacksonException`. Remove the old `throws`, so the compiler finds any catch you miss |
| `NotificationView`, `OutboxService`, `TraderOrganisationHeaderFilter` | Jackson 3 |

- **Extra check on dev:** save, upload a document, submit, and see the message reach dynamics-gateway.
- Watch `AdminNotificationIT:422,445`, which read events back from JSON.

### Increment 18: close out

**Repo:** workspace, plus each service's generated Dependabot file.

1. Move any service that is behind to the newest 4.1.x.
2. Change the holds and version lines in section 9.
3. Regenerate and check all eight Dependabot files.
4. Update `docs/dependency-updates.md`, `docs/best-practices/java/` and `docs/repos/`.
5. Raise the follow-ups below as their own tickets.

- **Check:** `tim deps policy` reports Boot 4.2 as `held` for all eight, and a 4.1 patch as allowed.
- **Rollback:** revert.

### If the queue library fails

This applies only if ins-backend shows that Spring Cloud AWS 4.2.2 does not work on Boot 4.1.

**ins-backend and dynamics-gateway then go from 3.5 straight to 4.2.** Spring Cloud AWS 4.3 is [paired with Boot 4.2](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions), not 4.1. They wait for 4.3.0 to be final, and no date is published.

Their recipe is the same, except:

| Item | On 4.1 | On 4.2 |
|---|---|---|
| Spring Boot | 4.1.4 | The newest 4.2.x |
| Spring Cloud AWS | 4.2.2 | 4.3.0 |
| springdoc | 3.2.0 | [3.2.1 or later](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.1). Check ins-backend's `OpenApiDateFormatTest`, because springdoc's Swagger library moves to Jackson 3 |
| Error bodies | Keep `instance` | Lose it. The safety tests should go red, so set `instance` in code to keep it |
| Logs and metrics | No change expected | Logback 1.6, and one request metric stops |

**Close-out for a split fleet:**

1. Change tim so one package can have two holds, if they name different repos. Today it refuses (`tim/src/deps/dependency-sets.js:370-382`), and `tim/src/deps/holds.js` replaces and lifts by package name alone.
2. Narrow the Boot and springdoc holds for the six moved services. Keep today's wide holds on the two still on 3.5.
3. Narrow reference-data's Spring Cloud hold. Leave the Spring Cloud AWS hold as it is.
4. Leave the Tomcat and Netty lines at 10.1 and 4.1. The six moved services no longer name either, so the lines should not affect them (inferred).
5. Finish the close-out when the last two move.

**Do not leave the two services without a Boot hold.** The nightly changelog job looks for major Maven upgrades itself, so closing Dependabot's pull request would not stop it (`.claude/skills/nightly-changelog-driven/SKILL.md:68`).

### Later, as separate work

| Work | When |
|---|---|
| **Move to Boot 4.2** | When Spring Cloud AWS 4.3.0 is final, and before 31 July 2027 |
| Replace `spring-retry` with Spring's own | After 4.1. It is [archived](https://github.com/spring-projects/spring-retry), counts attempts differently and protects Mongo transactions |
| Remove `use-jackson2-defaults` | After 4.1, one service at a time |
| Store weights as `DECIMAL128` | After 4.1. `STRING` is deprecated |

**What 4.2 adds:** error bodies lose `instance`, one request metric stops, and Logback moves to 1.6. auth has a test that will catch the first.

## 9. Dependabot holds

**Leave the Boot holds in place until the last service has moved.** This differs from the research, which lifted them one service at a time.

- Boot 4.1 to 4.2 counts as a minor upgrade. With no hold, our policy lets a nightly job merge it on green.
- That could move a finished service to 4.2 halfway through the programme.
- **What we lose:** Dependabot will not offer 4.1.5 meanwhile. Take it by hand if it fixes a vulnerability.

At close-out, **narrow** the holds. Do not lift them. This table assumes all eight services reached 4.1; if not, use "If the queue library fails" in section 8.

| Package | Now | At close-out |
|---|---|---|
| Spring Boot parent | `[4.0.0,5.0.0)` | `[4.2.0,5.0.0)` |
| springdoc | `[3.0.0,4.0.0)` | `[3.2.1,4.0.0)` |
| Spring Cloud, reference-data | `[2025.1.0,2027.0.0)` | `[2026.0.0,2027.0.0)` |
| Spring Cloud AWS, both SQS services | `[4.0.0,5.0.0)` | `[4.3.0,5.0.0)` |
| Tomcat line | `10.1` | `11.0` |
| Netty line | `4.1` | `4.2` |

The Tomcat and Netty lines cover every service at once. Changing them early would offer Tomcat 11 to a service still on Boot 3.5.

## 10. Corrections made to the ticket

| The ticket said | It now says |
|---|---|
| Seven Java services | **Eight. Add `trade-imports-auth`** |
| Upgrade animals-backend first | The stub first, then ins-backend |
| "Spring Boot 4" | 4.1.4, with 4.2 as a follow-up |
| "springdoc-openapi 3" | springdoc 3.2.0 |
| Lift the springdoc 3 hold | Narrow it to `[3.2.1,4.0.0)`, with the others in section 9 |
| Check the CDP Java base image | Not needed. All eight use Amazon Corretto, and Java 25 is supported |
| Nothing on data, health or tokens | Add: each service uses its configured database, `/health` does not depend on Mongo, and the safety tests pass with their assertions unchanged |

## 11. Fitting around other work

| Work | What to do |
|---|---|
| **Germinal products** (in progress in animals-backend and reference-data) | Those two go last, **safety tests included**. We work in the shared checkouts, so they are not free until it merges |
| **auth's open pull request** | Resolve its conflict and merge it before either auth increment |
| **Open Dependabot pull requests on `pom.xml`** | Merge or close them in a service before starting it |
| **Java 27 image pull requests** (open in most services) | Do not mix in. Boot 3.5 [supports up to Java 25](https://github.com/spring-projects/spring-boot/blob/v3.5.16/spring-boot-project/spring-boot-docs/src/docs/antora/modules/ROOT/pages/system-requirements.adoc) |
| **Mongo 9 test image pull requests** | Do not mix in. Decide them separately |
| **Nightly jobs**, 21:00 to 07:00 and weekends | Merge upgrades in the working day. Leave no uncommitted changes overnight |

- **Who merges:** under your standing instruction, once you say go, whoever runs this merges each pull request when it is green.
- **One merge at a time.** Wait for publish, the dev deployment and its test run before the next, in any deploying repo.
- The nightly jobs do not merge pull requests a person raised, so they will leave these alone.
- The stub and auth have no working SonarCloud check, so review those two more carefully.
- auth has no checkout in this workspace's `repos/` yet. It needs cloning.

## 12. What is still unknown

| Unknown | Cheapest way to find out |
|---|---|
| Whether anything compiles, starts or passes on Boot 4 | The stub's upgrade. Its first build gives the first real error list |
| Whether Spring Cloud AWS 4.2.2 works on Boot 4.1 | ins-backend's queue tests |
| Whether SQS works over TLS on Netty 4.2 | The new TLS test, then one message in dev |
| Whether the version-clash check finds new clashes | The same first builds |
| Whether `spring-retry` 2.0.13 works on Spring Framework 7 | plants-backend's new retry test |
| How much the OpenAPI documents change | Compare them in each pull request, starting with address-book |
| Whether PIMS or others rely on JSON field order | Not needed for the move, because step 5 keeps the order |
| Whether any log alert uses the old Jackson class names | Search OpenSearch for `com.fasterxml` before ins-backend merges |
| Whether our CDP Mongo user may list databases | Not needed if the health setting is renamed |
| Whether the real IDM or CDP proxy handles gzip | Not needed while compression is off |
| When Spring Cloud AWS 4.3.0 will be final | Watch its [releases](https://github.com/awspring/spring-cloud-aws/releases). No date is published |
| What auth looks like once its open pull request merges | Redo its analysis then. The list in increment 13 comes from the pull request's diff |
| Whether auth has a test run after deployment that the docs miss | Look at auth's test runs in the CDP Portal |
| Whether a scanner will flag the Mongo driver | See below |

**The Mongo driver has two known advisories that Boot 4.1.4 does not fix.** It brings [5.8.1](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle).

| Advisory | Fixed in | Do we use the feature? |
|---|---|---|
| Proxy passwords written to logs | [5.9.2](https://github.com/mongodb/mongo-java-driver/releases/tag/r5.9.2) | No sign of a Mongo proxy in our main code |
| GridFS deletes can remove too much | [5.11.1](https://github.com/mongodb/mongo-java-driver/releases/tag/r5.11.1) | No sign of GridFS in our main code |

This is not a new risk: Boot 3.5.16 brings [5.5.2](https://github.com/spring-projects/spring-boot/blob/v3.5.16/spring-boot-project/spring-boot-dependencies/build.gradle), which both advisories also cover.

## 13. Calls I made

| Call | Why |
|---|---|
| 4.1.4, not 4.2.1 | No finished SQS library for 4.2 |
| Stub first, ins-backend second | Nothing to lose, then the biggest unknown |
| Pair each service's safety tests with its upgrade | The first Boot 4 build comes at increment 3, and no service waits on another's blocker |
| If the queue library fails, take those two to 4.2 and teach tim to hold a package twice | Keeps the other six patched without exposing the two to a nightly upgrade |
| Keep the old JSON behaviour with one setting | Fewest changes at once |
| Store weights as text for now | Stored data stays the same, so rollback is clean |
| Pin `spring-retry` | It protects transactions, so change it separately |
| Turn gzip off in auth and ins-backend | Keeps requests the same. The ins-backend case was missed by its analyst and checker |
| Keep the holds wide until the end | Stops a nightly job moving a service to 4.2 |
| Do it by hand, not with OpenRewrite | It stops at 4.0, would remove the AspectJ starter we need, and misses settings set in tests |
| Keep the unused Mongo connection in the stub and reference-data | Removing it is a separate decision |

### Where the reports disagreed

| Question | Settled as | From |
|---|---|---|
| Does missing only the `database` key use `test`? | No, it should fail to start, unless the address names a database | [Boot 4.1.4 source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java) |
| Where does `lombok.config` go? | Under `src`, in both services | `animals-backend/Dockerfile:20-33,88-93` |
| Merge Spring Cloud AWS 4.2.2 early? | No, move it with Boot | The library's version table |
| Is a gateway event with no version dead-lettered? | No, it is deleted | `docs/notification-pipeline.md`, "Not retryable" |
| In a split fleet, can the two services on 3.5 go without a Boot hold? | No. The final review suggested closing Dependabot's offers by hand, but a nightly job finds majors itself | `.claude/skills/nightly-changelog-driven/SKILL.md:68` |

## 14. Sources

- [Boot 4.0 migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide), the main one to read
- [Boot 4.0 setting changes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog)
- [Boot 4.1](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.1-Release-Notes) and [4.2](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes) release notes
- [Spring Framework 7.0 notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.0-Release-Notes)
- [Jackson 3 migration guide](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md)
- Per-service detail: `repo-<service>.md` and its check, `verify-<service>.md`, in this folder

Where this plan and those files differ, this plan is the later view.

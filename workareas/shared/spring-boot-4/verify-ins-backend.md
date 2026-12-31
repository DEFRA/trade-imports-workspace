# Check of the ins-backend report

Checked 31 December 2026 against the clone at `da96526` and library source at the release tags. Nothing was compiled or run.

`MAIN` = `src/main/java/uk/gov/defra/trade/imports/ins/backend/`, `TEST` = the same under `src/test/java`.

## Result

- 15 findings confirmed, 5 corrected, none refuted. Size stays **medium**.
- The biggest correction is the Mongo one. The route to a database called `test` is much narrower than the report says, and today's tests catch most of it.
- Two of the report's unknowns are settled from source: `about:blank` does go, and malformed JSON throws `StreamReadException`.

## Corrections

### ins-backend-08: the Mongo keys

The key names, the 13 places and the `test` fallback are right. This claim is wrong: "today's tests pass if only application.yml is missed".

`MongoConfig:28-31,44-47` reads the keys with `@Value` and no default. If those lines are renamed and `application.yml` is not, Spring cannot fill them in. The service does not start, and `DefaultProfileIT` goes red because it runs on the real `application.yml`.

| Mistake | Result on Boot 4.1.4 | Caught today? |
|---|---|---|
| Nothing renamed | Uses `test` | Yes, `MongoConfigIT:29` |
| Everything renamed except `application.yml` | Does not start | Yes, `DefaultProfileIT` |
| `uri` renamed in `application.yml`, `database` missed | Does not start if `MONGO_URI` names no database ("Database name must not be empty"). If it does name one, that one is used | Yes, `DefaultProfileIT`: its URI names none |
| Only the test yml gets the new `database` key; `application.yml`, `MongoConfig` and `IntegrationBase` stay on the old names | Tests pass, production uses `test` | **No** |

The last row is the real silent case. It is what a quick fix of a red `MongoConfigIT` would look like, so the proposed `DefaultProfileIT` database-name test is still worth adding.

Sources:
- https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java
- https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/PropertiesMongoConnectionDetails.java
- https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java#L161-L182

### ins-backend-16: error bodies

- `type`: 1 place, not 6. The five `GlobalExceptionHandler` methods all set their own `type` through `ProblemDetailsFactory`. Only `AddressLookupController:68` leaves it unset.
- It is not a "may". Framework 6.2 defaulted `type` to `about:blank`; 7.0.12 leaves it null, and the JSON rule drops empty fields. So that one 400 loses it.
- `instance`: 6 places is right, on Boot 4.2 only.
- To keep today's body, set `type` in `AddressLookupController`.

Sources: `ProblemDetail.java` at https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/http/ProblemDetail.java, and `ProblemDetailJacksonMixin.java` in the same repo.

### ins-backend-15: exception names

- The unknown is settled. Both test inputs throw `tools.jackson.core.exc.StreamReadException`. JSON that is cut short throws `UnexpectedEndOfInputException`.
- `JsonParseException` no longer exists, so `AddressLookupMapperTest:11,101` fails to compile rather than going red. `NotificationSqsListenerTest:126` is a string, so it compiles and then fails.

Source: https://github.com/FasterXML/jackson-core/tree/jackson-core-3.1.9/src/main/java/tools/jackson/core/exc and `JsonParser._constructReadException` in the same tag.

### ins-backend-02: Jackson 3 imports

The 22 files (6 main, 16 test) are right. Two details need changing:

- `EcsEventEncoderTest:125,342` needs more than a rename. `propertyNames()` returns a `Collection`, not an `Iterator`, so `.toIterable()` must go too.
- `CapturedConsole:69` and `CapturedLogs:159` will not compile, rather than "may" not: nothing in the `try` throws the checked `IOException` any more. The same applies to the first catch in `CapturingEmfEnvironment:37`.

### ins-backend-20: docs and holds

The 6 lines and 3 holds exist. It misses:

- `docs/architecture.md:111`, which lists the `tomcat.version` and `netty.version` properties.
- The `line` settings for Tomcat (`10.1`) and Netty (`4.1`) in the workspace's `config/dependency-sets.json:137,145`. See the first miss below.

## What it missed

1. **Dependabot would be blind to Tomcat 11 and Netty 4.2.** `.github/dependabot.yml` ignores Tomcat `[10.2,)` and Netty `[4.2,)`. The workspace's own rules say a `versions` ignore also blocks security fixes. After the move, both libraries sit inside the ignored range. Remove or raise both lines when the pins go. This affects every service with those pins, so it can only be changed once per repo is dealt with, or when all have moved.
2. **`.toIterable()` in `EcsEventEncoderTest:125,342`**, as above.
3. **`docs/architecture.md:15` describes a guard that changes meaning.** It says `NoWebSecurityIT` guards the exclude list. Once the list is deleted, the test guards against someone adding a Boot security module. The report lists the line, but not that the reason needs rewriting.

## Checked and not a problem

| Worry | Result |
|---|---|
| `http.server.requests.active` in `EmfMeterRegistryIT:110` (research item P9) | Not affected. The test only uses the name to prove an unlisted meter is refused |
| JUnit 6's stricter `@CsvSource` | The 3 uses have no text after a closing quote |
| Security 7 turns on proof keys by default | `ClientRegistration` switches it off for client credentials |
| `aggregateVersion` sent as text | `asLong(-1)` still parses it |
| `xCoordinate` name handling | `AddressLookupMapperTest:159,181` covers it |
| `StepTimer` constructor used by `ValueRecordingTimer` | Still in Micrometer 1.17.4 |
| Mongo keys in CDP config | None found |

## Still not confirmed

- Whether it compiles, starts or passes on Boot 4.
- Spring Cloud AWS 4.2.2 on Boot 4.1. Its README on `main` lists Boot 4.0.x only.
- SQS over TLS on Netty 4.2.
- New clashes under the enforcer rule.
- Whether CDP's `MONGO_URI` names a database.

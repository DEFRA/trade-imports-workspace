# Architecture overview

How the trade imports services fit together and what each is responsible for.
Per-repo detail (stack, ports, how to run) is in the sibling pages; the repo map
with roles is in the root [`CLAUDE.md`](../../CLAUDE.md). This page is about the
**boundaries between services**: who calls whom, and who owns which data.

Everything here was checked against the repos. Where a link is unproven the
per-repo page says "Unclear from code".

## Journeys and the INS

There are two journeys today, and the INS, which is not a journey.

| Journey | Frontend | Backend | Notes |
|---|---|---|---|
| Live animals | `trade-imports-animals-frontend` | `trade-imports-animals-backend` | The most complete journey; the only one with an outbox to PIMS. |
| High-risk plants | `trade-imports-plants-frontend` | `trade-imports-plants-backend` | Persists notifications only. No outbox, no gateway. |

The **INS** (`trade-imports-ins-frontend`, `trade-imports-ins-backend`,
`trade-imports-auth` and `trade-imports-routing-proxy`, with
`trade-imports-address-book`) is the front door and holds the capabilities shared
across journeys. Today that is the notifications dashboard (a read model over
notification events), the address-book UI and sign-in. It does not create
notifications itself.

`trade-imports-ins-administration` is the internal administration UI for every
journey, so each of its journey pages carries the journey it acts on.

## Service map

```mermaid
flowchart LR
  user([Browser]) --> AF[animals-frontend]
  user --> PF[plants-frontend]
  user --> IF[ins-frontend]
  user --> RP[routing-proxy]
  RP -->|every unmatched path| IF
  RP -->|/administration/* as /*| IA
  IF -->|/auth/next/* sign-in| AU[auth]
  AU -.->|OIDC| IDM[IDM or IDM stub]
  staff([Internal user]) --> IA[ins-administration]
  IA -->|/sessions/checks| AU

  AF --> AB[animals-backend]
  IA --> AB
  PF --> PB[plants-backend]
  IF --> IB[ins-backend]

  AF --> RD[reference-data]
  PF --> RD
  IF --> RD
  AF -.->|address handshake| IF
  IF -.->|browser redirect: start a notification| AF
  IF -.->|browser redirect: start a notification| PF
  IF --> AD[address-book]
  PF --> AD
  AF --> AD

  AB -->|outbox| SNS{{SNS FIFO topic}}
  SNS --> SQS1{{SQS: gateway queue}}
  SNS --> SQS2{{SQS: ins-backend queue}}
  SQS1 --> GW[dynamics-gateway]
  SQS2 --> IB
  GW --> ASB{{Azure Service Bus}}
  IA -->|DLQ operations| GW

  RD --> MDM[MDM via stub locally]
  AF & IA & IF & PF -.->|OIDC| DID[Defra ID or defra-id-stub]
```

## Responsibilities at a glance

| Service | Owns | Does not own |
|---|---|---|
| animals-frontend | Live-animals UI, journey flow, validation, session | Persistence, reference data, addresses |
| animals-backend | Animals notification aggregate and lifecycle, audit trail, the outbox and its publishing | UI, reference data, address records |
| ins-administration | Internal views over every journey's notifications, DLQ operator UI | Business rules (delegates to each backend and the gateway) |
| plants-frontend | High-risk plants UI, journey flow, validation, session | Persistence, reference data, addresses |
| plants-backend | Plants notification aggregate and lifecycle, reference numbers, audit | Identity. No outbox or PIMS routing yet — planned, not yet built |
| ins-frontend | Sign-in front door, notifications dashboard, address-book UI (a backend-for-frontend) | Any database |
| routing-proxy | INS public entry point: routes each request as CDP's nginx would, from its committed `cdp-nginx/<environment>` config. In local, dev and test, every unmatched path goes to the INS front door (ins-frontend) and `/administration/...` to INS administration (ins-administration) with the prefix stripped. The other environments have no default backend yet, so an unmatched path gets the not-found page. Each upstream's address is derived from its service name on `cdp-int`; `UPSTREAM_<SERVICE>_URL` overrides it, and `local`, the workspace stack included, needs the override for every upstream. It answers `/health` and its own error pages. See [`trade-imports-routing-proxy.md`](trade-imports-routing-proxy.md) | Signing users in, sessions, any database |
| auth | INS sign-in with IDM, as its only OpenID Connect client, and the session it keeps and checks for a page: today ins-administration's `/next/session` | Cookies, redirects and pages (the front door's) |
| ins-backend | Cross-journey notification read model, built from events | Writes to notifications; it is read-only over REST |
| address-book | Organisation-scoped address records (system of record) | Authentication; trusts the `Trade-Imports-Organisation-Id` header |
| reference-data | Read API for countries, ports of entry and live-animal commodity search and species checks, MDM token handling, caching | Holding data itself; it fetches from MDM |
| dynamics-gateway | Forwarding submitted and amended notification events to Azure Service Bus; DLQ operator API | Any database; retries rely on SQS redelivery |
| schemas | JSON Schema and JSON-LD contracts for payloads | Runtime enforcement; consumers reference it, not depend on it |
| stub | Fake Trade platform token endpoint and MDM countries, ports, product search, commodities and commodity species | Any real logic |
| defra-id-stub | Fake Defra ID OIDC sign-in | Real identity; still a work in progress |
| idm-stub | Fake IDM (Defra Customer Identity) OIDC sign-in and Admin API: our copy of the IDM team's stub, holding its accounts in memory from a seed file and its sign-in sessions in Redis, in place of MongoDB | Real identity |
| ins-tests | End-to-end, accessibility and security tests for the stack, one test directory (domain) per frontend | Application code |
| performance-tests | k6 performance-test suites for the stack, run against it rather than in it | Application code |

## Data flows worth knowing

**Notification submission (animals).** The animals frontend calls the animals
backend. For a live animals notification the backend writes the notification and
an outbox event together. A germinal products notification is stored and writes
no outbox event, so nothing is published for it. A poller publishes outbox
events to an SNS FIFO topic, with the aggregate id as the message group so
events for one notification stay in order.

**Fan-out from the topic.** Two SQS FIFO queues subscribe:

- The **gateway** queue. The gateway forwards only `NotificationSubmitted` and
  `NotificationSubmissionAmended`, mapped to a `PimsEventV1` payload, to an Azure
  Service Bus session queue. Other event types are dropped.
- The **ins-backend** queue. ins-backend upserts a flattened summary per
  notification into its own Mongo collection, guarded by `aggregateVersion`.

**The gateway is not called by the backend.** The backend has no gateway client;
the only path is SNS then SQS. The gateway's `POST /events` is a diagnostic
endpoint. The admin service does call the gateway, but only for dead-letter queue
operations (list, replay-all, delete-all).

**Addresses.** address-book is the only owner of address records. ins-frontend
calls it directly. The animals and plants frontends call it too, and copy the
chosen record onto the notification at pick time; their backends never call it.
In plants, the user changes a copied address through its Edit details link,
which changes the notification only, not the address-book record. The animals frontend sends the user to ins-frontend for
address management and back again (the handshake, journey type `gbn-ag` only).

**Reference data.** Frontends call reference-data for countries and ports of
entry, and the animals frontend also for commodity search and species checks. reference-data calls MDM, which locally is `trade-imports-stub`. The
animals backend does not use it.

**Sign-in.** The four UIs use Defra ID OIDC, or `trade-imports-defra-id-stub`
locally, and keep their sessions in Redis. The IDM stub,
`trade-imports-idm-stub`, our copy of the IDM team's stub, runs in the stack
only under `--profile idm`, and only `trade-imports-auth` signs in through it. The INS
auth service, `trade-imports-auth`, is the INS design's only OpenID Connect
client of IDM: the front door's `/auth/next/*` sign-in calls it to begin and
complete each sign-in. It keeps its own sessions in MongoDB, and checks one for
a page that shows it: ins-administration's unlinked `/next/session`, which the
routing proxy serves at `/administration/next/session`, stripping
`/administration`. The stack runs it under the opt-in `auth` profile; start it
with `--with idm --with auth`.

**Outbound calls on CDP.** On CDP, the Java services and the template Node
services send every outbound call through the CDP proxy that `HTTP_PROXY`
names, calls to other services on `*.cdp-int` hosts included. That is CDP's
design: its template says internal CDP URLs are routed by the proxy. So no
service keeps a list of hosts that bypass the proxy, and a call to a
`cdp-int` host going through the proxy is not a leak. ins-frontend is the
exception: it sends only the IDM hosts through the proxy, by design (see its
`architecture.md`).

## Target direction

The sections above describe the code **as it is today**. This section records the
intended direction, stated by the team, and is not yet reflected in the code.

- **No repositories are being removed or replaced.**
- **The INS is the front door for all journeys.** Eventually a trader answers a
  few routing questions in the INS, which sends them to the right journey to
  create an import.
- **The journeys stay separate services** (animals, plants, and any later ones)
  behind the INS.
- **The INS owns the capabilities shared across journeys.** The dashboard and the
  address book stay in the INS. Anything used by more than one journey belongs
  there rather than being rebuilt in each journey.
- **Journeys may call the address-book API, but must not build their own
  address-book screens.** A journey can read and write addresses through the
  address-book API (for example to offer a saved address in a form). Any screen
  for managing addresses (list, add, edit, delete) belongs in `ins-frontend`, and
  a journey that needs one sends the user there, as the animals frontend does
  with the address handshake.

What this means for agents working today: put new cross-journey behaviour in the
INS repos (`ins-frontend`, `ins-backend`, `auth`, `routing-proxy`,
`address-book`), not in a single
journey's frontend or backend. Do not add address-management pages to a journey
frontend. Where today's code differs from this direction (for example the routing
questions not existing yet), treat the code as the current state, not as the
pattern to copy.

## Known gaps and inconsistencies

Each item says whether it is intended, planned, or an unresolved gap.

- **Azure Service Bus consumer: PIMS.** PIMS consumes the queue the gateway
  publishes to. PIMS is outside the scope of this workspace and its team, so no
  repo here shows the consumer. This is expected, not a gap to close here.
- **plants-backend publishes no events: intended for now, an outbox is planned.**
  The plants journey is new and no events have been defined for it yet. An
  outbox is planned for plants-backend on the same pattern as animals-backend
  (SNS FIFO, aggregate id as message group), so treat this as build order, not
  as a design difference between the two backends. Until it exists, plants
  notifications do not reach the INS read model or PIMS.
- **No authentication on ins-backend and address-book: known gap, to fix later.**
  Today they rely on the caller and CDP ingress. Do not treat this as the
  intended design.
- **`trade-imports-plants-prototype`: known gap.** It is a prototype for the
  design team, and its page is thin. Do not treat it as a copy of the plants
  frontend for architecture purposes.
- **`trade-imports-prototype`: a design tool, not a service.** It runs the
  content-driven Prototype Kit, and runs neither real frontend. Nothing in
  the stack calls it, and it calls no backend.
- **Unused Mongo config in `trade-imports-stub` and `reference-data`: template
  leftover.** No code uses it, and it can be ignored.
- **The Node frontends share no package: intended.** `animals-frontend`,
  `plants-frontend` and `ins-frontend` each keep their own copy of the
  server set-up, clients and feature folders. A shared package would tie
  their releases together. The cost is drift, so keep the copies aligned in
  folder structure and conventions, and fix a rule in every twin in the same
  change. Never propose extracting a shared package. The journey-only
  folders (`model`, `bridge`, `engine`, `flow`, `sets`) are compared between
  animals and plants only, because `ins-frontend` is not a journey.

Related: [`README.md`](README.md) in this folder for the per-repo pages,
[`../local-setup.md`](../local-setup.md) for running the stack.

# trade-imports-auth: API contract (draft)

[`api-contract.locked.yaml`](api-contract.locked.yaml) is the API the INS auth service,
`trade-imports-auth`, will offer the INS front door, for [EUDPA-879](https://eaflood.atlassian.net/browse/EUDPA-879).
It is written before the service exists, so the front door, the routing proxy and
their tests can be built against it while the service's repo is set up.

It follows the INS contract-testing approach for HTTP calls between our services
([`ins-contract-testing-approach.md`](../../contract-testing/ins-contract-testing-approach.md)):
the backend's saved OpenAPI description is the contract. When `trade-imports-auth`
exists, this file moves into its repo as `docs/openapi/api-contract.locked.yaml`,
as `trade-imports-address-book` keeps its own, and its tests check its responses
against it. This copy is then deleted.

## What it covers

Signing a user in, from the INS auth sequence diagrams:
[Scenario 0, John signs in](https://eaflood.atlassian.net/wiki/spaces/EUDP/pages/6619005520).

| Call                         | Diagram steps                       | Answers                                                                                                                                     |
| ---------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /sign-ins`             | 6 and 7                             | 201 with the authorize URL and binding value                                                                                                |
| `POST /sign-ins/completions` | 13 to 16, and the refused callbacks | 201 with the sealed session value and return path; 404 `sign-in-unknown`; 422 `sign-in-refused`, `access-refused` or `sign-in-inconsistent` |

`sign-in-inconsistent` is not in the diagrams yet. It refuses a token whose
`currentRelationshipId` is not one of its `relationships`, which the IDM stub
can issue today ([IDM questions](../../EUDPA-855-idm-contract-tests/questions.md),
Q9).

The session assertion (Scenario 1) comes in a later step of the spike.

## Choices it makes

- `state` travels in the body, not the path, so it never reaches an access log.
- No version prefix on the paths, as `trade-imports-address-book` has none.
- Port 8092, the workspace stack's next free port.
- `Authorization` is meant to carry a CDP service token, but this version does
  not check it: service tokens are out of the spike's scope.

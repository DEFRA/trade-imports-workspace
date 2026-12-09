# Probe: does the stub act on `forceReselection`?

A throwaway contract test, run once against the IDM stub and then deleted.
It backs [questions.md](questions.md) Q6.

- **Run:** 8 December 2026, `npm run test:contract` in `trade-imports-ins-frontend`, against the stub at `bd74cc0dc333f4c5806fcd05dedd41a59fe488a3` (the suite's `IDM_STUB_COMMIT`), set up as `contract/README.md` describes.
- **User:** the suite's employee of two organisations (`stubEmployeeOfTwoOrganisations`): INS Contract Test Ltd, then INS Contract Second Ltd, both with roles for the service.
- **Result:** the stub ignores `forceReselection`. Every sign-in with it returns the same token as the same sign-in without it.

## What each test compared

| Test | Compared | Result |
|---|---|---|
| 1 | A fresh sign-in, with and without `forceReselection=true` | Same relationships, roles and `currentRelationshipId` |
| 2 | A fresh sign-in with `relationshipId`, with and without `forceReselection=true` | Same: only that organisation |
| 3 | A second sign-in in the same browser with `forceReselection=true`, after signing in for the first organisation | Logged below. No login page and no picker; both organisations returned, the first still current. Its title says "returns the first sign-in organisations unchanged", but it asserted only `currentRelationshipId`: the log shows the relationships did change |
| 4 | The same second sign-in in the same browser, with and without `forceReselection=true` | Same token. Both sign in straight away, with no login page |

Test 3 alone could be read as reselection adding an organisation. Test 4
shows the same token comes back without `forceReselection`: the stub
returns every organisation whenever no `relationshipId` is sent
([questions.md](questions.md) Q4).

## Output

```text
 ✓ … > forceReselection=true on a fresh sign-in returns the same organisations as no forceReselection 86ms
stdout | … > a second sign-in in the same browser with forceReselection=true shows no picker and returns the first sign-in organisations unchanged
{
  "first": {
    "relationships": [
      "c0a1b2c3-0005-4000-8000-0000000000a5:c0a1b2c3-0005-4000-8000-0000000000b5:INS Contract Test Ltd:1:Employee:1"
    ],
    "roles": [
      "c0a1b2c3-0005-4000-8000-0000000000a5:Notifier:3",
      "c0a1b2c3-0005-4000-8000-0000000000a5:Reader:3"
    ],
    "currentRelationshipId": "c0a1b2c3-0005-4000-8000-0000000000a5"
  },
  "reselected": {
    "relationships": [
      "c0a1b2c3-0005-4000-8000-0000000000a5:c0a1b2c3-0005-4000-8000-0000000000b5:INS Contract Test Ltd:1:Employee:1",
      "c0a1b2c3-0005-4000-8000-0000000000a6:c0a1b2c3-0005-4000-8000-0000000000b6:INS Contract Second Ltd:1:Employee:1"
    ],
    "roles": [
      "c0a1b2c3-0005-4000-8000-0000000000a5:Notifier:3",
      "c0a1b2c3-0005-4000-8000-0000000000a5:Reader:3",
      "c0a1b2c3-0005-4000-8000-0000000000a6:Notifier:3"
    ],
    "currentRelationshipId": "c0a1b2c3-0005-4000-8000-0000000000a5"
  },
  "reselectedWithoutLogIn": true
}
 ✓ … > forceReselection=true with a relationshipId returns the same organisations as the relationshipId alone 75ms
 ✓ … > a second sign-in in the same browser with forceReselection=true shows no picker and returns the first sign-in organisations unchanged 84ms
 ✓ … > a second sign-in in the same browser returns the same organisations with or without forceReselection=true 138ms

 Test Files  1 passed (1)
      Tests  4 passed (4)
```

## The test

It sat at `contract/idm/force-reselection.contract.test.js` for the run. To
run it again, put it back there, start the stub, and run
`npm run test:contract -- contract/idm/force-reselection.contract.test.js --reporter=verbose`.

```js
import { createHash, randomBytes, randomUUID } from 'node:crypto'

import { openBrowserSession } from './browser-session.test-support.js'
import { claimsOf } from './idm-claims.test-support.js'
import {
  exchangeCode,
  fetchOidcDiscoveryDocument
} from './idm-sign-in.test-support.js'
import { describeForUser, idmUnderTest } from './idm-under-test.test-support.js'

const idm = idmUnderTest()

const authorizeUrl = (discoveryDocument, codeVerifier, extraParams) => {
  const url = new URL(discoveryDocument.authorization_endpoint)
  for (const [name, value] of Object.entries(extraParams)) {
    url.searchParams.set(name, value)
  }
  url.searchParams.set('client_id', idm.clientId)
  url.searchParams.set('redirect_uri', idm.redirectUrl)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('response_mode', 'query')
  url.searchParams.set('scope', `openid offline_access ${idm.clientId}`)
  url.searchParams.set('p', idm.policy)
  url.searchParams.set('serviceId', idm.serviceId)
  url.searchParams.set('state', randomUUID())
  url.searchParams.set('nonce', randomUUID())
  url.searchParams.set(
    'code_challenge',
    createHash('sha256').update(codeVerifier).digest('base64url')
  )
  url.searchParams.set('code_challenge_method', 'S256')
  return url
}

const signInInBrowser = async (browser, user, extraParams = {}) => {
  const discoveryDocument = await fetchOidcDiscoveryDocument(idm)
  const codeVerifier = randomBytes(32).toString('base64url')
  const landing = await browser.visit(
    authorizeUrl(discoveryDocument, codeVerifier, extraParams)
  )
  const loginLanding = landing.callbackUrl
    ? landing
    : await idm.logIn(browser, landing, user.credentials)
  const tokenResponse = await exchangeCode(idm, discoveryDocument, {
    code: loginLanding.callbackUrl.searchParams.get('code'),
    codeVerifier
  })
  const tokens = await tokenResponse.json()
  return {
    claims: claimsOf(tokens.id_token),
    signedInWithoutLogIn: Boolean(landing.callbackUrl)
  }
}

const organisationClaimsOf = ({ relationships, roles, currentRelationshipId }) => ({
  relationships,
  roles,
  currentRelationshipId
})

describeForUser(
  idm,
  'employeeOfTwoOrganisations',
  'an employee of two organisations',
  (employee) => {
    beforeAll(() => employee.setUp())

    test('forceReselection=true on a fresh sign-in returns the same organisations as no forceReselection', async () => {
      const plain = await signInInBrowser(openBrowserSession(idm), employee)
      const forced = await signInInBrowser(openBrowserSession(idm), employee, {
        forceReselection: 'true'
      })

      expect(organisationClaimsOf(forced.claims)).toEqual(
        organisationClaimsOf(plain.claims)
      )
    })

    test('forceReselection=true with a relationshipId returns the same organisations as the relationshipId alone', async () => {
      const relationshipId = employee.chosenOrganisation.relationshipId
      const plain = await signInInBrowser(openBrowserSession(idm), employee, {
        relationshipId
      })
      const forced = await signInInBrowser(openBrowserSession(idm), employee, {
        relationshipId,
        forceReselection: 'true'
      })

      expect(organisationClaimsOf(forced.claims)).toEqual(
        organisationClaimsOf(plain.claims)
      )
    })

    test('a second sign-in in the same browser with forceReselection=true shows no picker and returns the first sign-in organisations unchanged', async () => {
      const browser = openBrowserSession(idm)
      const first = await signInInBrowser(browser, employee, {
        relationshipId: employee.relationships[0].relationshipId
      })
      const reselected = await signInInBrowser(browser, employee, {
        forceReselection: 'true'
      })

      console.log(
        JSON.stringify(
          {
            first: organisationClaimsOf(first.claims),
            reselected: organisationClaimsOf(reselected.claims),
            reselectedWithoutLogIn: reselected.signedInWithoutLogIn
          },
          null,
          2
        )
      )
      expect(reselected.claims.currentRelationshipId).toBe(
        employee.relationships[0].relationshipId
      )
    })

    test('a second sign-in in the same browser returns the same organisations with or without forceReselection=true', async () => {
      const firstOrganisation = {
        relationshipId: employee.relationships[0].relationshipId
      }
      const plainBrowser = openBrowserSession(idm)
      await signInInBrowser(plainBrowser, employee, firstOrganisation)
      const plainSecond = await signInInBrowser(plainBrowser, employee)

      const forcedBrowser = openBrowserSession(idm)
      await signInInBrowser(forcedBrowser, employee, firstOrganisation)
      const forcedSecond = await signInInBrowser(forcedBrowser, employee, {
        forceReselection: 'true'
      })

      expect(plainSecond.signedInWithoutLogIn).toBe(true)
      expect(forcedSecond.signedInWithoutLogIn).toBe(true)
      expect(organisationClaimsOf(forcedSecond.claims)).toEqual(
        organisationClaimsOf(plainSecond.claims)
      )
    })
  }
)
```

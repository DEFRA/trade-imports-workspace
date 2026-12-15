import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

const fixtureCheckout = (name) =>
  join(here, '..', 'prototype-page', 'export', '__fixtures__', name)

export const FIXTURE_CHECKOUT = fixtureCheckout('frontend')

export const FIXTURE_SET = 'demo-set'
export const FIXTURE_PIN = 'a'.repeat(40)

const choice = (label, value) => ({ label, value, hint: '', checked: false })

export const ARRIVAL_STATUS_FORM = {
  title:
    'Has the consignment arrived in Great Britain? - Notification - GOV.UK',
  heading: 'Has the consignment arrived in Great Britain?',
  fields: [
    {
      name: 'arrivalStatus',
      kind: 'radios',
      label: 'Has the consignment arrived in Great Britain?',
      hint: '',
      options: [
        choice('Yes, it has already arrived', 'already-arrived'),
        choice('No, it has not arrived yet', 'not-yet-arrived')
      ],
      controls: ['arrivalStatus']
    }
  ],
  submitControls: [{ name: null, value: null, text: 'Continue' }]
}

export const ORIGIN_FORM = {
  title: 'Where did the consignment come from? - Notification - GOV.UK',
  heading: 'Where did the consignment come from?',
  fields: [
    {
      name: 'originCountry',
      kind: 'select',
      label: 'Country',
      hint: 'Start typing a country name',
      options: [choice('Spain', 'ES'), choice('France', 'FR')],
      controls: ['originCountry']
    }
  ],
  submitControls: [{ name: null, value: null, text: 'Save and continue' }]
}

export const DASHBOARD_FORM = {
  title: 'Your notifications - Notification - GOV.UK',
  heading: 'Your notifications',
  fields: [],
  submitControls: []
}

export const REPEATED_WORDS_FORM = {
  title: 'Tell us about the consignment - Notification - GOV.UK',
  heading: 'Tell us about the consignment',
  fields: [
    {
      name: 'contactName',
      kind: 'text',
      label: 'Your name',
      hint: '',
      controls: ['contactName']
    },
    {
      name: 'contactEmail',
      kind: 'text',
      label: 'Your email address',
      hint: '',
      controls: ['contactEmail']
    }
  ],
  submitControls: [{ name: null, value: null, text: 'Continue' }]
}

export const FIXTURE_CHECKOUT_NEWER = fixtureCheckout('frontend-newer')
export const FIXTURE_PIN_NEWER = 'c'.repeat(40)

export const ARRIVAL_STATUS_FORM_NEWER = {
  ...ARRIVAL_STATUS_FORM,
  heading: 'Has the consignment reached Great Britain?',
  fields: [
    {
      ...ARRIVAL_STATUS_FORM.fields[0],
      options: [
        ...ARRIVAL_STATUS_FORM.fields[0].options,
        choice('I do not know', 'unknown')
      ]
    }
  ]
}

export const DASHBOARD_FORM_NEWER = {
  ...DASHBOARD_FORM,
  heading: 'Your notifications today'
}

export const ORIGIN_FORM_NEWER = {
  ...ORIGIN_FORM,
  heading: 'Which country did the consignment come from?',
  fields: [
    {
      ...ORIGIN_FORM.fields[0],
      options: [...ORIGIN_FORM.fields[0].options, choice('Italy', 'IT')]
    }
  ]
}

const PINS = {
  [FIXTURE_PIN]: {
    checkoutDir: FIXTURE_CHECKOUT,
    forms: {
      'arrival-status': ARRIVAL_STATUS_FORM,
      origin: ORIGIN_FORM,
      dashboard: DASHBOARD_FORM,
      'repeated-words': REPEATED_WORDS_FORM
    },
    pageIds: ['arrival-status', 'origin', 'dashboard']
  },
  [FIXTURE_PIN_NEWER]: {
    checkoutDir: FIXTURE_CHECKOUT_NEWER,
    forms: {
      'arrival-status': ARRIVAL_STATUS_FORM_NEWER,
      origin: ORIGIN_FORM_NEWER,
      dashboard: DASHBOARD_FORM_NEWER
    },
    pageIds: ['arrival-status', 'origin', 'declaration', 'dashboard']
  }
}

const pageFormPath =
  /^\/tools\/real-journeys\/([^/]+)\/pages\/([^/]+)\/form\.json$/
const adoptRoute = /^\/tools\/real-journeys\/([^/]+)\/adopt\/([^/]+)\.json$/
const overlayRoute =
  /^\/tools\/real-journeys\/([^/]+)\/(inventory|status|kit-only-fields)\.json$/

export const REFUSED_EXPORT_PAGE_ID = 'blocked'

const formAnswerFor = ({ url, pin, failingPageIds }) => {
  const [, overlay, page] = pageFormPath.exec(url) ?? []
  if (page === REFUSED_EXPORT_PAGE_ID) {
    return { status: 422, body: { status: 302 } }
  }
  if (failingPageIds.has(page)) return { status: 500, body: {} }
  const form = PINS[pin].forms[page]
  if (!form) return { status: 404, body: {} }
  return {
    status: 200,
    body: {
      overlay,
      set: FIXTURE_SET,
      pin,
      checkoutDir: PINS[pin].checkoutDir,
      page: { id: page, slug: page },
      form
    }
  }
}

const overlayAnswerFor = ({
  url,
  pin,
  failedMove,
  kitOnlyFields,
  inventoryFails
}) => {
  const [, overlay, route] = overlayRoute.exec(url) ?? []
  if (route === 'inventory' && inventoryFails) return { status: 500, body: {} }
  if (route === 'inventory') {
    return {
      status: 200,
      body: PINS[pin].pageIds.map((id) => ({ id, slug: id }))
    }
  }
  if (route === 'kit-only-fields') return { status: 200, body: kitOnlyFields }
  return {
    status: 200,
    body: {
      overlay,
      pin: failedMove ? FIXTURE_PIN : pin,
      move: failedMove ? { to: pin, failure: failedMove } : null
    }
  }
}

const manifestPinOf = (manifestFile) => {
  const pin = manifestFile
    ? JSON.parse(readFileSync(manifestFile, 'utf8')).pin
    : FIXTURE_PIN
  return PINS[pin] ? pin : FIXTURE_PIN
}

const answerFor = ({
  request,
  pin,
  failedMove,
  kitOnlyFields,
  inventoryFails,
  failingPageIds,
  contentJourneys,
  gitIsUnreadable
}) => {
  if (adoptRoute.test(request.url)) {
    return adoptAnswerFor({
      url: request.url,
      contentJourneys,
      gitIsUnreadable
    })
  }
  return overlayRoute.test(request.url)
    ? overlayAnswerFor({
        url: request.url,
        pin,
        failedMove: pin === FIXTURE_PIN ? undefined : failedMove,
        kitOnlyFields,
        inventoryFails
      })
    : formAnswerFor({ url: request.url, pin, failingPageIds })
}

const adoptAnswerFor = ({ url, contentJourneys, gitIsUnreadable }) => {
  const [, , journeyId] = adoptRoute.exec(url)
  if (gitIsUnreadable) return { status: 503, body: {} }
  const journey = contentJourneys[journeyId]
  return journey ? { status: 200, body: journey } : { status: 404, body: {} }
}

export const startPrototypeStandIn = async ({
  manifestFile,
  failedMove,
  kitOnlyFields = {},
  contentJourneys = {}
} = {}) => {
  const failingPageIds = new Set()
  let inventoryFails = false
  let gitIsUnreadable = false
  const server = createServer((request, response) => {
    const pin = manifestPinOf(manifestFile)
    const { status, body } = answerFor({
      request,
      pin,
      failedMove,
      kitOnlyFields,
      inventoryFails,
      failingPageIds,
      contentJourneys,
      gitIsUnreadable
    })
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(body))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    failInventory: () => {
      inventoryFails = true
    },
    makeGitUnreadable: () => {
      gitIsUnreadable = true
    },
    failPage: (pageId) => failingPageIds.add(pageId),
    recoverPage: (pageId) => failingPageIds.delete(pageId),
    stop: () => new Promise((resolve) => server.close(resolve))
  }
}

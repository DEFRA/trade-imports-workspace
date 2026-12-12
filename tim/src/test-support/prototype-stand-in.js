import { createServer } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

export const FIXTURE_CHECKOUT = join(
  here,
  '..',
  'prototype-page',
  'export',
  '__fixtures__',
  'frontend'
)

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

const FORMS = { 'arrival-status': ARRIVAL_STATUS_FORM, origin: ORIGIN_FORM }

const pageFormPath =
  /^\/tools\/real-journeys\/([^/]+)\/pages\/([^/]+)\/form\.json$/

const answerFor = (url) => {
  const [, overlay, page] = pageFormPath.exec(url) ?? []
  if (page === 'blocked') return { status: 422, body: { status: 302 } }
  const form = FORMS[page]
  if (!form) return { status: 404, body: {} }
  return {
    status: 200,
    body: {
      overlay,
      set: FIXTURE_SET,
      pin: FIXTURE_PIN,
      checkoutDir: FIXTURE_CHECKOUT,
      page: { id: page, slug: page },
      form
    }
  }
}

/**
 * A local HTTP server that answers the prototype's form route for the
 * fixture frontend, so a spawned `tim` has something to talk to.
 *
 * @returns {Promise<{ url: string, stop: () => Promise<void> }>}
 */
export const startPrototypeStandIn = async () => {
  const server = createServer((request, response) => {
    const { status, body } = answerFor(request.url)
    response.writeHead(status, { 'content-type': 'application/json' })
    response.end(JSON.stringify(body))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    stop: () => new Promise((resolve) => server.close(resolve))
  }
}

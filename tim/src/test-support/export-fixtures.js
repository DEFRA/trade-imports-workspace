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
    }
  },
  [FIXTURE_PIN_NEWER]: {
    checkoutDir: FIXTURE_CHECKOUT_NEWER,
    forms: {
      'arrival-status': ARRIVAL_STATUS_FORM_NEWER,
      origin: ORIGIN_FORM_NEWER,
      dashboard: DASHBOARD_FORM_NEWER
    }
  }
}

export const realPageReadOf = ({ pin = FIXTURE_PIN, pageId }) => {
  const fixturePin = PINS[pin]
  if (!fixturePin) {
    throw new Error(`No fixture pin named ${pin}`)
  }
  return {
    set: FIXTURE_SET,
    pin,
    checkoutDir: fixturePin.checkoutDir,
    page: { id: pageId, slug: pageId },
    form: fixturePin.forms[pageId]
  }
}

import * as yaml from 'js-yaml'
import { describe, expect, test } from 'vitest'
import {
  adoptedPageFile,
  carriedLinksOf,
  newEntryOf,
  takenEntryOf
} from './designer-page.js'

const RADIOS_FILE = `---
type: radios
field: arrival-status
hint: Choose the one that fits
options:
  - label: Arrived
    value: here
  - label: Not yet
    value: later
  - label: Maybe
    value: maybe
errors:
  required: Tell us
button: Go on
---

# Has it got here?
Some words under the heading.
`

const frontOf = (text) => yaml.load(text.split('---')[1])

describe('#adoptedPageFile', () => {
  test('Should rename the field and the paired option values and keep every word the designer wrote', () => {
    const text = adoptedPageFile({
      text: RADIOS_FILE,
      renames: { 'arrival-status': 'arrivalStatus' },
      optionValues: { here: 'already-arrived', later: 'not-yet-arrived' }
    })

    expect(frontOf(text)).toEqual({
      type: 'radios',
      field: 'arrivalStatus',
      hint: 'Choose the one that fits',
      options: [
        { label: 'Arrived', value: 'already-arrived' },
        { label: 'Not yet', value: 'not-yet-arrived' },
        { label: 'Maybe', value: 'maybe' }
      ],
      errors: { required: 'Tell us' },
      button: 'Go on'
    })
    expect(text).toContain(
      '# Has it got here?\nSome words under the heading.\n'
    )
  })

  test('Should rename the fields of a form page', () => {
    const text = adoptedPageFile({
      text: '---\ntype: form\nfields:\n  - name: full-name\n    label: Name\n---\n\n# Who?\n',
      renames: { 'full-name': 'contactName' },
      optionValues: {}
    })

    expect(frontOf(text).fields).toEqual([
      { name: 'contactName', label: 'Name' }
    ])
  })

  test('Should return the file exactly as written when nothing is renamed', () => {
    const text = adoptedPageFile({
      text: RADIOS_FILE,
      renames: {},
      optionValues: { here: 'here' }
    })

    expect(text).toBe(RADIOS_FILE)
  })
})

describe('#carriedLinksOf', () => {
  test('Should keep only links to pages the adoption writes', () => {
    const links = [
      { goto: 'extra', text: 'Extra' },
      { goto: 'gone', text: 'Gone' }
    ]

    expect(carriedLinksOf({ links, writtenPageIds: ['extra'] })).toEqual([
      { goto: 'extra', text: 'Extra' }
    ])
  })
})

describe('#takenEntryOf', () => {
  const radios = {
    type: 'radios',
    controls: [{ name: 'arrival-status' }],
    links: []
  }

  test('Should write the designer type with the real field name and the stated placeholders', () => {
    const entry = takenEntryOf({
      page: radios,
      realId: 'arrival-status',
      overlayId: 'demo-set',
      realFieldName: 'arrivalStatus',
      placeholders: { commodityType: 'PLACEHOLDER-VALUE' },
      writtenPageIds: []
    })

    expect(entry).toEqual({
      id: 'arrival-status',
      type: 'radios',
      field: 'arrivalStatus',
      placeholders: { commodityType: 'PLACEHOLDER-VALUE' }
    })
  })

  test('Should point a custom page at its moved template and keep its links to written pages', () => {
    const entry = takenEntryOf({
      page: {
        type: 'custom',
        controls: [],
        links: [
          { goto: 'extra', text: 'Extra' },
          { goto: 'gone', text: 'Gone' }
        ]
      },
      realId: 'origin',
      overlayId: 'demo-set',
      placeholders: {},
      writtenPageIds: ['extra']
    })

    expect(entry).toEqual({
      id: 'origin',
      type: 'custom',
      template: 'demo-set/views/origin',
      links: [{ goto: 'extra', text: 'Extra' }]
    })
  })

  test('Should give a form page a session key from the real page id', () => {
    const entry = takenEntryOf({
      page: { type: 'form', controls: [{ name: 'full-name' }], links: [] },
      realId: 'contact',
      overlayId: 'demo-set',
      placeholders: {},
      writtenPageIds: []
    })

    expect(entry).toEqual({
      id: 'contact',
      type: 'form',
      sessionKey: 'contactAnswers'
    })
  })
})

describe('#newEntryOf', () => {
  test('Should keep the content entry, drop its rules and add the page it follows', () => {
    const entry = newEntryOf({
      page: {
        id: 'extra',
        type: 'radios',
        links: [],
        entry: {
          id: 'extra',
          field: 'extra',
          next: 'summary',
          guard: { when: 'x', redirect: 'start' }
        }
      },
      overlayId: 'demo-set',
      after: 'origin',
      writtenPageIds: ['extra']
    })

    expect(entry).toEqual({ id: 'extra', field: 'extra', after: 'origin' })
  })

  test('Should point a custom new page at the overlay template', () => {
    const entry = newEntryOf({
      page: {
        id: 'hub',
        type: 'custom',
        links: [{ goto: 'x', text: 'X' }],
        entry: { id: 'hub', template: 'old/hub', next: 'summary' }
      },
      overlayId: 'demo-set',
      after: 'origin',
      writtenPageIds: ['hub']
    })

    expect(entry).toEqual({
      id: 'hub',
      template: 'demo-set/views/hub',
      links: [],
      after: 'origin'
    })
  })
})

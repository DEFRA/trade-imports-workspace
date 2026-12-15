export const OLD_JOURNEY = 'old-journey'

const WHERE_FILE = `---
type: select
field: origin-country
hint: Start typing a country
options:
  - label: Spain
    value: ES
  - label: Atlantis
    value: XX
errors:
  required: Choose a country
button: Go on
---

# Where did the consignment come from?
`

const EXTRA_FILE = `---
type: radios
field: extra
options:
  - label: Yes
    value: yes
  - label: No
    value: no
---

# Anything else to tell us?
`

const MORE_FILE = '---\ntype: custom\ntext: {}\n---\n\n# Tell us more\n'

const ARRIVED_FILE = `---
type: radios
field: arrival-status
options:
  - label: Here
    value: here
---

# Has the consignment arrived in Great Britain?
`

export const MORE_TEMPLATE = `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
{{ govukInput({ id: "moreInfo", name: "moreInfo", label: { text: "More" } }) }}
{% endblock %}
`

const HOOKS_FILE = 'module.exports = {}\n'

export const contentJourneyFiles = () => ({
  [`content/${OLD_JOURNEY}/journey.yaml`]: `id: ${OLD_JOURNEY}\nname: ${OLD_JOURNEY}\n`,
  [`content/${OLD_JOURNEY}/pages/where.md`]: WHERE_FILE,
  [`content/${OLD_JOURNEY}/pages/extra.md`]: EXTRA_FILE,
  [`content/${OLD_JOURNEY}/pages/more.md`]: MORE_FILE,
  [`content/${OLD_JOURNEY}/pages/arrived.md`]: ARRIVED_FILE,
  [`app/views/${OLD_JOURNEY}/more.html`]: MORE_TEMPLATE,
  [`app/views/${OLD_JOURNEY}/plain.html`]: '<p>Plain</p>\n',
  [`app/lib/${OLD_JOURNEY}/hooks.js`]: HOOKS_FILE
})

const pageFileOf = (pageId) => `content/${OLD_JOURNEY}/pages/${pageId}.md`

export const contentJourneyBody = ({
  arrivedChanged = false,
  isRoundOpen = false
} = {}) => ({
  journey: OLD_JOURNEY,
  researchRoundOpen: isRoundOpen,
  pages: [
    {
      id: 'where',
      pageFile: pageFileOf('where'),
      entry: { id: 'where', field: 'origin-country', next: 'extra' },
      type: 'select',
      heading: 'Where did the consignment come from?',
      controls: [{ name: 'origin-country', kind: 'select' }],
      options: [
        { value: 'ES', label: 'Spain' },
        { value: 'XX', label: 'Atlantis' }
      ],
      hint: 'Start typing a country',
      button: 'Go on',
      template: null,
      links: [],
      next: [{ goto: 'extra' }],
      changedSincePort: true
    },
    {
      id: 'extra',
      pageFile: pageFileOf('extra'),
      entry: { id: 'extra', field: 'extra', next: 'more' },
      type: 'radios',
      heading: 'Anything else to tell us?',
      controls: [{ name: 'extra', kind: 'radios' }],
      options: [
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' }
      ],
      hint: null,
      button: 'Continue',
      template: null,
      links: [],
      next: [{ goto: 'more' }],
      changedSincePort: true
    },
    {
      id: 'more',
      pageFile: pageFileOf('more'),
      entry: {
        id: 'more',
        template: `${OLD_JOURNEY}/more`,
        links: [],
        next: 'arrived'
      },
      type: 'custom',
      heading: 'Tell us more',
      controls: [{ name: 'moreInfo', kind: null }],
      options: [],
      hint: null,
      button: 'Continue',
      template: `app/views/${OLD_JOURNEY}/more.html`,
      links: [],
      next: [{ goto: 'arrived' }],
      changedSincePort: true
    },
    {
      id: 'arrived',
      pageFile: pageFileOf('arrived'),
      entry: { id: 'arrived', field: 'arrival-status' },
      type: 'radios',
      heading: 'Has the consignment arrived in Great Britain?',
      controls: [{ name: 'arrival-status', kind: 'radios' }],
      options: [{ value: 'here', label: 'Here' }],
      hint: null,
      button: 'Continue',
      template: null,
      links: [],
      next: null,
      changedSincePort: arrivedChanged
    }
  ],
  ownFiles: {
    hooks: [`app/lib/${OLD_JOURNEY}/hooks.js`],
    views: [
      `app/views/${OLD_JOURNEY}/more.html`,
      `app/views/${OLD_JOURNEY}/plain.html`
    ]
  },
  keysThatDoNotCarry: ['session']
})

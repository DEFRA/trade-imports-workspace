const SHORT_PIN_LENGTH = 7

const shortOf = (pin) => pin.slice(0, SHORT_PIN_LENGTH)

const quoted = (value) =>
  typeof value === 'string' ? `"${value}"` : JSON.stringify(value)

const SHAPE_WORDS = {
  'kind-changed': ({ was, now }) =>
    `The page type changed from ${was} to ${now}.`,
  'heading-changed': ({ was, now }) =>
    `The real heading changed from ${quoted(was)} to ${quoted(now)}.`,
  'submit-controls-changed': () => 'The buttons changed.',
  'field-added': ({ field }) => `The real page asks a new question, ${field}.`,
  'field-removed': ({ field }) => `The real page no longer asks ${field}.`,
  'field-mandatory-changed': ({ field, now }) =>
    now ? `${field} is now required.` : `${field} is no longer required.`,
  'field-gate-read-changed': ({ field, now }) =>
    now
      ? `${field} now decides which page comes next.`
      : `${field} no longer decides which page comes next.`,
  'option-added': ({ field, label }) =>
    `${field} has a new option, ${quoted(label)}.`,
  'option-removed': ({ field, label }) =>
    `${field} no longer has the option ${quoted(label)}.`,
  'option-relabelled': ({ field, was, now }) =>
    `The ${field} option ${quoted(was)} is now worded ${quoted(now)}.`
}

const wordChangeWords = ({ key, change, was, now }) => {
  if (change === 'added') return `New real words at ${key}: ${quoted(now)}.`
  if (change === 'removed') {
    return `The real words at ${key} went: ${quoted(was)}.`
  }
  return `The real words at ${key} changed from ${quoted(was)} to ${quoted(now)}.`
}

const clashWords = ({ where, mine, engineering }) =>
  `You and engineering both changed ${where}. Yours is kept: ${quoted(mine)}. Engineering's is ${quoted(engineering)}.`

const pageWords = (page) => [
  `${page.page} changed since you took it:`,
  ...page.words.map((change) => `- ${wordChangeWords(change)}`),
  ...page.shape.map((change) => `- ${SHAPE_WORDS[change.change](change)}`),
  ...(page.templateChanged ? ["- The page's template changed."] : []),
  ...page.clashes.map((clash) => `- ${clashWords(clash)}`),
  ...(page.templateNeedsPerson
    ? [
        '- You changed your template and the real one changed too. Your template is kept and needs a person to bring the two together.'
      ]
    : [])
]

const builtDifferentlyWords = ({ overlay, page, fields, reason }) => [
  `${page}: ${reason}`,
  ...(fields.length > 0
    ? [`  Your page asks ${fields.join(', ')}, which the real page does not.`]
    : []),
  `  Let go: tim prototype let-go ${overlay} ${page}`,
  `  Re-take: let go, then tim prototype take ${overlay} ${page}`
]

const listWords = (heading, items) =>
  items.length > 0 ? [`${heading} ${items.join(', ')}.`, ''] : []

export const wordsOf = (data) =>
  [
    `Moved ${data.overlay} from ${shortOf(data.from)} to ${shortOf(data.to)}.`,
    'The old real frontend stopped, so the notifications in its stub were lost. Start new ones to try the changes.',
    '',
    ...listWords('The real journey has new pages:', data.gainedPages),
    ...listWords('The real journey no longer has these pages:', data.lostPages),
    ...data.pages.flatMap((page) => [...pageWords(page), '']),
    ...(data.builtDifferently.length > 0
      ? [
          'Engineering built these differently from your design. Let go of the page or take it again:',
          ...data.builtDifferently.flatMap((entry) =>
            builtDifferentlyWords({ overlay: data.overlay, ...entry })
          ),
          ''
        ]
      : []),
    ...listWords(
      'Take these pages again, because they were taken before the pin bump kept a base:',
      data.needsRetake
    ),
    ...(data.pages.length === 0 &&
    data.builtDifferently.length === 0 &&
    data.needsRetake.length === 0
      ? ['None of the pages you took changed.']
      : [])
  ]
    .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
    .join('\n')
    .trimEnd()

export const builtDifferentlyEntryOf = ({ page, diff, kitOnlyFields }) => {
  const reason =
    'the real page changed shape where you ask for something it does not.'
  return kitOnlyFields.length > 0 && diff.changesWhatTheRealPageAsks
    ? { page, fields: kitOnlyFields, reason }
    : null
}

export const builtDifferentlyNewPageEntryOf = ({ page }) => ({
  page,
  fields: [],
  reason: 'the real journey now has a page with this name.'
})

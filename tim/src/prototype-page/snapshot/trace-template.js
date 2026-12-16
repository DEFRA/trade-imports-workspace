import { normalisedText, soleAnswerKeyOf, STATES } from './answer-forms.js'
import { pageIdAt } from './page-patterns.js'
import { rewriteListGroups } from './reference-lists.js'
import { statusCellsOf } from './status-cells.js'
import { SURROUNDING_SPACE, textNodesOf } from './text-nodes.js'

const NOT_SHOWN = 'script, style, noscript, input[name="crumb"]'

const VIEW = 'data.snapshotView'

const submitTextOf = ({ $, main }) => {
  const submitButton = 'button:not([type="button"]):not([aria-hidden])'
  return (
    main
      .find(submitButton)
      .toArray()
      .map((button) => $(button).text().trim())
      .find(Boolean) ?? null
  )
}

const copyStringsOf = (words, path = []) =>
  Object.entries(words ?? {}).flatMap(([key, value]) => {
    if (typeof value === 'string') {
      return [{ copyKey: [...path, key].join('.'), value }]
    }
    return value && typeof value === 'object'
      ? copyStringsOf(value, [...path, key])
      : []
  })

const textNameOf = (copyKey) =>
  copyKey.replace(/[^A-Za-z0-9]+(.)?/g, (_, next = '') => next.toUpperCase())

const journeyHrefOf = ({ href, loadUrl, patterns }) => {
  if (href.startsWith('#')) return { href }
  const pageId = pageIdAt({ url: new URL(href, loadUrl).href, patterns })
  return pageId
    ? { href: `{{ journey.basePath }}/${pageId}`, pageId }
    : { href: '#' }
}

const rewriteLinks = ({ $, main, loadUrl, patterns, pageId }) => {
  const links = new Map()
  main.find('a[href]').each((_, element) => {
    const link = $(element)
    const target = journeyHrefOf({ href: link.attr('href'), loadUrl, patterns })
    link.attr('href', target.href)
    if (
      target.pageId &&
      target.pageId !== pageId &&
      !links.has(target.pageId)
    ) {
      links.set(target.pageId, normalisedText(link.text()))
    }
  })
  main.find('form').attr('action', '{{ page.path }}')
  main.find('[formaction]').removeAttr('formaction')
  return [...links].map(([goto, text]) => ({ goto, text }))
}

const lifter = ({ words, answerKeysByText, log, pageId }) => {
  const copyByText = new Map(
    copyStringsOf(words)
      .map((copy) => [normalisedText(copy.value), copy])
      .reverse()
  )
  const text = {}
  const strings = []
  const sampleView = {}
  const sampleKeyByText = new Map()

  const wordNameOf = ({ copyKey, value }) => {
    const name = textNameOf(copyKey)
    if (!(name in text)) {
      text[name] = value
      strings.push({ name, copyKey })
    }
    return name
  }

  const sampleReference = (shown) => {
    if (!sampleKeyByText.has(shown)) {
      const key = `value${sampleKeyByText.size + 1}`
      sampleKeyByText.set(shown, key)
      sampleView[key] = shown
    }
    return `{{ ${VIEW}.${sampleKeyByText.get(shown)} }}`
  }

  const referenceTo = (shown) => {
    const copy = copyByText.get(shown)
    if (copy) return `{{ content.text.${wordNameOf(copy)} }}`
    const answerKey = soleAnswerKeyOf(answerKeysByText, shown)
    if (answerKey) return `{{ ${VIEW}.answers.${answerKey} }}`
    if (answerKeysByText.has(shown)) {
      log(
        'Kept an answer as sample view data, it shows the answers of two questions',
        {
          page: pageId,
          keys: [...answerKeysByText.get(shown)]
        }
      )
    }
    return sampleReference(shown)
  }

  return {
    text,
    strings,
    sampleView,
    referenceTo,
    wordNameOf,
    copyFor: (shown) => copyByText.get(shown)
  }
}

const liftText = ({ main, lift, keptNodes }) => {
  textNodesOf(main[0])
    .filter((node) => node.data.trim() !== '' && !keptNodes.has(node))
    .forEach((node) => {
      const [, leading, shown, trailing] = SURROUNDING_SPACE.exec(node.data)
      node.data = `${leading}${lift.referenceTo(normalisedText(shown))}${trailing}`
    })
}

const workedOutStatesOf = ({ cell, lift }) =>
  Object.fromEntries(
    Object.entries(cell.words).flatMap(([state, word]) => {
      const copy = lift.copyFor(word.text)
      return copy
        ? [[state, { textName: lift.wordNameOf(copy), classes: word.classes }]]
        : []
    })
  )

const referencedStatusCellOf = ({ cell, lift, log, pageId }) => {
  const sampleWord = cell.words[cell.sampleState]
  if (!sampleWord || !lift.copyFor(sampleWord.text)) {
    log(
      'Kept a status cell as sample view data, its words could not be worked out',
      {
        page: pageId,
        cell: cell.name,
        state: cell.sampleState
      }
    )
    return { ...cell, referenced: false, states: {} }
  }
  const states = workedOutStatesOf({ cell, lift })
  const statesNotWorkedOut = STATES.filter((state) => !(state in states))
  if (statesNotWorkedOut.length > 0) {
    log('Left states of a status cell with no word', {
      page: pageId,
      cell: cell.name,
      states: statesNotWorkedOut
    })
  }
  return { ...cell, referenced: true, states, statesNotWorkedOut }
}

const showStatusReference = ({ name, statusElements }) =>
  statusElements.forEach((element) => {
    element.attr('class', `{{ ${VIEW}.statuses.${name}.classes }}`)
    element.text(`{{ ${VIEW}.statuses.${name}.text }}`)
  })

const recordedStatusCellOf = (cell) => ({
  name: cell.name,
  kind: cell.kind,
  keys: cell.keys,
  ...(cell.partPageIds && { partPageIds: cell.partPageIds }),
  referenced: cell.referenced,
  ...(cell.referenced && { sampleState: cell.sampleState }),
  states: cell.states,
  statesNotWorkedOut: cell.statesNotWorkedOut ?? STATES
})

/**
 * The real page as a load of it rendered, written as the template of a custom
 * page. Each text equal to a string of the page's copy becomes a reference to
 * that string in the page file's `text:`; each text equal to the answer to
 * exactly one question becomes a reference to that answer, and a text equal
 * to a laid-out picker's list label becomes a reference to that picker's
 * answer; every other text becomes a reference into the page's sample view
 * data. Each hub row's status and the participant's status tag become
 * references to a status cell whose words are all copy strings. Each group of
 * elements that shows a whole reference list becomes one item looped over the
 * journey's list. Each link to a journey page becomes that page's path and
 * any other link `#`; each form posts to the page itself.
 *
 * @param {object} args
 * @param {{$: Function, main: object}} args.rendered - The page's rendered load, parsed; the template is made by rewriting it
 * @param {string} args.loadUrl - The address the HTML was loaded from
 * @param {string} args.pageId
 * @param {object} args.words - The page's English copy as data
 * @param {Array<{id: string, pattern: RegExp}>} args.patterns - The journey pages' address patterns
 * @param {Map<string, Set<string>>} [args.answerKeysByText] - The answer keys each shown answer text was stored under, a list-backed field's among them
 * @param {object[]} [args.listGroups] - The groups of the page that show a whole reference list, from `referenceListGroupsOf`
 * @param {object} [args.statuses] - What finds status cells: `plan`, `flowPages`, `sectionPageIds`, `observedLoads` and `laidOutSteps`
 * @param {Function} [args.log]
 * @returns {{
 *   template: string,
 *   text: Record<string, string>,
 *   strings: Array<{name: string, copyKey: string}>,
 *   sampleView: Record<string, string>,
 *   links: Array<{goto: string, text: string}>,
 *   statusCells: Array<object>,
 *   listLoops: string[]
 * }}
 */
export const traceTemplateOf = ({
  rendered,
  loadUrl,
  pageId,
  words,
  patterns,
  answerKeysByText = new Map(),
  listGroups = [],
  statuses,
  log = () => {}
}) => {
  const { $, main } = rendered
  main.find(NOT_SHOWN).remove()
  const submitText = submitTextOf({ $, main })
  const lift = lifter({ words, answerKeysByText, log, pageId })
  const cells = (
    statuses
      ? statusCellsOf({
          rendered,
          loadUrl,
          patterns,
          answerKeysByText,
          ...statuses
        })
      : []
  ).map((cell) => referencedStatusCellOf({ cell, lift, log, pageId }))
  const referencedCells = cells.filter(({ referenced }) => referenced)
  const loopNodes = rewriteListGroups({ $, matched: listGroups })
  const links = rewriteLinks({ $, main, loadUrl, patterns, pageId })
  liftText({
    main,
    lift,
    keptNodes: new Set([
      ...loopNodes,
      ...referencedCells.flatMap(({ statusElements }) =>
        statusElements.flatMap((element) => textNodesOf(element[0]))
      )
    ])
  })
  referencedCells.forEach(showStatusReference)
  return {
    template: `{% extends "journey-engine/_page.html" %}\n{% block pageBody %}\n${main.html()}\n{% endblock %}\n`,
    text: lift.text,
    strings: lift.strings,
    sampleView: lift.sampleView,
    links,
    statusCells: cells.map(recordedStatusCellOf),
    listLoops: listGroups.map(({ listName }) => listName),
    submitText
  }
}

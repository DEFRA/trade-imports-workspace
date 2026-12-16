import { renderedPageOf } from '../export/rendered-page.js'
import { pageIdAt } from './page-patterns.js'

const NOT_SHOWN = 'script, style, noscript, input[name="crumb"]'
const SURROUNDING_SPACE = /^(\s*)([\s\S]*?)(\s*)$/

const normalised = (text) => text.replace(/\s+/g, ' ').trim()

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

const textNodesOf = (node) =>
  (node.children ?? []).flatMap((child) =>
    child.type === 'text' ? [child] : textNodesOf(child)
  )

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
      links.set(target.pageId, normalised(link.text()))
    }
  })
  main.find('form').attr('action', '{{ page.path }}')
  return [...links].map(([goto, text]) => ({ goto, text }))
}

const lifter = ({ words }) => {
  const copyByText = new Map(
    copyStringsOf(words)
      .map((copy) => [normalised(copy.value), copy])
      .reverse()
  )
  const text = {}
  const strings = []
  const sampleView = {}
  const sampleKeyByText = new Map()

  const wordReference = ({ copyKey, value }) => {
    const name = textNameOf(copyKey)
    if (!(name in text)) {
      text[name] = value
      strings.push({ name, copyKey })
    }
    return `{{ content.text.${name} }}`
  }

  const sampleReference = (shown) => {
    if (!sampleKeyByText.has(shown)) {
      const key = `value${sampleKeyByText.size + 1}`
      sampleKeyByText.set(shown, key)
      sampleView[key] = shown
    }
    return `{{ data.sampleView.${sampleKeyByText.get(shown)} }}`
  }

  const referenceTo = (shown) => {
    const copy = copyByText.get(shown)
    return copy ? wordReference(copy) : sampleReference(shown)
  }

  return { text, strings, sampleView, referenceTo }
}

const liftText = ({ main, lift }) => {
  textNodesOf(main[0])
    .filter((node) => node.data.trim() !== '')
    .forEach((node) => {
      const [, leading, shown, trailing] = SURROUNDING_SPACE.exec(node.data)
      node.data = `${leading}${lift.referenceTo(normalised(shown))}${trailing}`
    })
}

/**
 * The real page as a load of it rendered, written as the template of a custom
 * page. Each text equal to a string of the page's copy becomes a reference to
 * that string in the page file's `text:`; every other text becomes a reference
 * into the page's sample view data; each link to a journey page becomes that
 * page's path and any other link `#`; each form posts to the page itself.
 *
 * @param {object} args
 * @param {string} args.html - The page's rendered HTML
 * @param {string} args.loadUrl - The address the HTML was loaded from
 * @param {string} args.pageId
 * @param {object} args.words - The page's English copy as data
 * @param {Array<{id: string, pattern: RegExp}>} args.patterns - The journey pages' address patterns
 * @returns {{
 *   template: string,
 *   text: Record<string, string>,
 *   strings: Array<{name: string, copyKey: string}>,
 *   sampleView: Record<string, string>,
 *   links: Array<{goto: string, text: string}>
 * }}
 */
export const traceTemplateOf = ({ html, loadUrl, pageId, words, patterns }) => {
  const { $, main } = renderedPageOf(html)
  main.find(NOT_SHOWN).remove()
  const links = rewriteLinks({ $, main, loadUrl, patterns, pageId })
  const lift = lifter({ words })
  liftText({ main, lift })
  return {
    template: `{% extends "journey-engine/_page.html" %}\n{% block pageBody %}\n${main.html()}\n{% endblock %}\n`,
    text: lift.text,
    strings: lift.strings,
    sampleView: lift.sampleView,
    links
  }
}

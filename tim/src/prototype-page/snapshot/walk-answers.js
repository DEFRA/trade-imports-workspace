import {
  asksOneQuestion,
  sessionKeyOf,
  storedAnswerOf
} from './answer-forms.js'
import { nextRulesOf } from './branching.js'

const answeredStepsOf = ({ exported, steps }) =>
  steps
    .filter(({ pageId }) => pageId === exported.page.id)
    .map(({ formBody, nextPageId }) => ({
      answer: storedAnswerOf({ exported, formBody }),
      nextPageId
    }))
    .filter(({ answer }) => answer !== undefined)

const walkOf = ({ exported, steps }) => {
  const answeredSteps = answeredStepsOf({ exported, steps })
  const sessionKey = sessionKeyOf(exported)
  return {
    pageId: exported.page.id,
    sessionKey,
    sampleAnswer: answeredSteps.at(-1)?.answer,
    ...nextRulesOf({ sessionKey, kind: exported.kind, steps: answeredSteps })
  }
}

export const walkAnswersOf = ({ exportedPages, steps }) => {
  const walks = exportedPages
    .filter(asksOneQuestion)
    .map((exported) => walkOf({ exported, steps }))
  return {
    sampleAnswers: Object.fromEntries(
      walks
        .filter(({ sampleAnswer }) => sampleAnswer !== undefined)
        .map(({ sessionKey, sampleAnswer }) => [sessionKey, sampleAnswer])
    ),
    nextRulesByPageId: Object.fromEntries(
      walks
        .filter(({ rules }) => rules.length > 0)
        .map(({ pageId, rules }) => [pageId, rules])
    ),
    undecidedPages: walks
      .filter(({ undecidedBetween }) => undecidedBetween.length > 0)
      .map(({ pageId, undecidedBetween }) => ({
        pageId,
        between: undecidedBetween
      }))
  }
}

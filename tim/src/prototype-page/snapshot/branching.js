const distinctOf = (values) => [...new Set(values)]

const answerKeyOf = (answer) => JSON.stringify(answer)

const ruleOf = ({ sessionKey, kind, answer, goto }) => ({
  when: {
    key: sessionKey,
    ...(kind === 'checkboxes' ? { includes: answer } : { equals: answer })
  },
  goto
})

const destinationsOf = (steps, answerKey) =>
  distinctOf(
    steps
      .filter(({ answer }) => answerKeyOf(answer) === answerKey)
      .map(({ nextPageId }) => nextPageId)
  )

const answersOverlapAcrossPages = (steps) =>
  steps.some((step, index) =>
    steps
      .slice(index + 1)
      .some(
        (other) =>
          other.nextPageId !== step.nextPageId &&
          other.answer.some((value) => step.answer.includes(value))
      )
  )

export const nextRulesOf = ({ sessionKey, kind, steps }) => {
  const nextPageIds = distinctOf(steps.map(({ nextPageId }) => nextPageId))
  if (nextPageIds.length < 2) return { rules: [], undecidedBetween: [] }
  const answers = distinctOf(steps.map(({ answer }) => answerKeyOf(answer)))
  const undecided = { rules: [], undecidedBetween: nextPageIds }
  if (kind === 'checkboxes' && answersOverlapAcrossPages(steps)) {
    return undecided
  }
  if (
    answers.some((answerKey) => destinationsOf(steps, answerKey).length > 1)
  ) {
    return undecided
  }
  return {
    rules: answers.map((answerKey) =>
      ruleOf({
        sessionKey,
        kind,
        answer: JSON.parse(answerKey),
        goto: destinationsOf(steps, answerKey)[0]
      })
    ),
    undecidedBetween: []
  }
}

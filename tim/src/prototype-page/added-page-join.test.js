import { describe, expect, test } from 'vitest'
import {
  addedPageJoinsOf,
  danglingAddedNextsOf,
  withAddedPagesJoined,
  withFollowedPagesLeadingTo
} from './added-page-join.js'

describe('#addedPageJoinsOf', () => {
  test('Should join an added page to the page whose next string leads to it', () => {
    const base = [{ id: 'a', next: 'b' }, { id: 'b' }]
    const next = [{ id: 'a', next: 'c' }, { id: 'c' }]
    const mine = [
      { id: 'a', next: 'added' },
      { id: 'added', next: 'b' },
      { id: 'b' }
    ]

    expect(addedPageJoinsOf({ base, next, mine })).toEqual([
      {
        pageId: 'added',
        followedPageId: 'a',
        isLedToByFollowed: true,
        nextTarget: 'c'
      }
    ])
  })

  test('Should join an added page by the goto of the rule with no when', () => {
    const base = [{ id: 'a', next: [{ when: 'x', goto: 'p' }, { goto: 'b' }] }]
    const next = [{ id: 'a', next: [{ when: 'x', goto: 'p' }, { goto: 'c' }] }]
    const mine = [
      { id: 'a', next: [{ when: 'x', goto: 'p' }, { goto: 'added' }] },
      { id: 'added', next: [{ goto: 'b' }] }
    ]

    const [join] = addedPageJoinsOf({ base, next, mine })

    expect(join).toEqual({
      pageId: 'added',
      followedPageId: 'a',
      isLedToByFollowed: true,
      nextTarget: 'c'
    })
  })

  test('Should join an added page by list position when no next leads to it, with its next left as written', () => {
    const base = [{ id: 'a' }]
    const next = [{ id: 'a' }]
    const mine = [{ id: 'a' }, { id: 'added', next: 'z' }]

    expect(addedPageJoinsOf({ base, next, mine })).toEqual([
      {
        pageId: 'added',
        followedPageId: 'a',
        isLedToByFollowed: false,
        nextTarget: undefined
      }
    ])
  })

  test('Should walk back to the nearest page the new snapshot has when engineering removed the page it followed', () => {
    const base = [{ id: 'a', next: 'b' }, { id: 'b' }]
    const next = [{ id: 'a', next: 'c' }, { id: 'c' }]
    const mine = [
      { id: 'a', next: 'b' },
      { id: 'b', next: 'added' },
      { id: 'added' }
    ]

    const [join] = addedPageJoinsOf({ base, next, mine })

    expect(join.followedPageId).toBe('a')
    expect(join.isLedToByFollowed).toBe(false)
  })

  test('Should leave the next of an added page that is not the target the followed page led to in base', () => {
    const base = [{ id: 'a', next: 'b' }, { id: 'b' }]
    const next = [{ id: 'a', next: 'c' }, { id: 'c' }]
    const mine = [
      { id: 'a', next: 'added' },
      { id: 'added', next: 'elsewhere' },
      { id: 'b' }
    ]

    const [join] = addedPageJoinsOf({ base, next, mine })

    expect(join.nextTarget).toBeUndefined()
  })

  test('Should join several added pages after one page in the designer order', () => {
    const base = [{ id: 'a' }]
    const next = [{ id: 'a' }]
    const mine = [{ id: 'a' }, { id: 'first' }, { id: 'second' }]

    const joins = addedPageJoinsOf({ base, next, mine })

    expect(joins.map(({ pageId }) => pageId)).toEqual(['first', 'second'])
    expect(joins.map(({ followedPageId }) => followedPageId)).toEqual([
      'a',
      'a'
    ])
  })
})

describe('#withFollowedPagesLeadingTo', () => {
  test('Should give a followed page that leads to its added page the default next it has in base and leave its when rules', () => {
    const base = [
      { id: 'a', next: [{ when: 'X', goto: 'p' }, { goto: 'b' }] },
      { id: 'c', next: 'd' }
    ]
    const mine = [
      { id: 'a', next: [{ when: 'X', goto: 'p' }, { goto: 'added' }] },
      { id: 'c', next: 'added-two' }
    ]
    const joins = [
      { pageId: 'added', followedPageId: 'a', isLedToByFollowed: true },
      { pageId: 'added-two', followedPageId: 'c', isLedToByFollowed: false }
    ]

    expect(withFollowedPagesLeadingTo({ mine, base, joins })).toEqual([
      { id: 'a', next: [{ when: 'X', goto: 'p' }, { goto: 'b' }] },
      { id: 'c', next: 'added-two' }
    ])
  })

  test('Should leave a followed page that base lacks as the designer has it', () => {
    const mine = [{ id: 'a', next: 'added' }]
    const joins = [
      { pageId: 'added', followedPageId: 'a', isLedToByFollowed: true }
    ]

    expect(withFollowedPagesLeadingTo({ mine, base: [], joins })).toEqual(mine)
  })
})

describe('#danglingAddedNextsOf', () => {
  test('Should list an added page whose default next names a page the pages lack', () => {
    const pages = [
      { id: 'a', next: 'added' },
      { id: 'added', next: 'b' }
    ]
    const joins = [{ pageId: 'added', followedPageId: 'a' }]

    expect(danglingAddedNextsOf({ pages, joins })).toEqual([
      { path: ['pages', 'added', 'next'], next: 'b' }
    ])
  })

  test('Should list nothing where the added page leads to a page the pages hold', () => {
    const pages = [{ id: 'added', next: 'b' }, { id: 'b' }]
    const joins = [{ pageId: 'added', followedPageId: undefined }]

    expect(danglingAddedNextsOf({ pages, joins })).toEqual([])
  })
})

describe('#addedPageJoinsOf retargeting', () => {
  test('Should give no next target where the new snapshot page has no default next', () => {
    const base = [{ id: 'a', next: 'b' }, { id: 'b' }]
    const next = [{ id: 'a' }]
    const mine = [
      { id: 'a', next: 'added' },
      { id: 'added', next: 'b' },
      { id: 'b' }
    ]

    expect(addedPageJoinsOf({ base, next, mine })[0].nextTarget).toBeUndefined()
  })
})

describe('#withAddedPagesJoined', () => {
  test('Should put added pages after the page they follow in the designer order and set the next they take', () => {
    const pages = [
      { id: 'a', next: 'added-one' },
      { id: 'c' },
      { id: 'added-one', next: 'b' },
      { id: 'added-two' }
    ]
    const joins = [
      {
        pageId: 'added-one',
        followedPageId: 'a',
        isLedToByFollowed: true,
        nextTarget: 'c'
      },
      { pageId: 'added-two', followedPageId: 'a' }
    ]

    expect(withAddedPagesJoined({ pages, joins })).toEqual([
      { id: 'a', next: 'added-one' },
      { id: 'added-one', next: 'c' },
      { id: 'added-two' },
      { id: 'c' }
    ])
  })

  test('Should set the default goto of a rule list and keep its other rules', () => {
    const pages = [
      { id: 'added', next: [{ when: 'x', goto: 'p' }, { goto: 'b' }] }
    ]
    const joins = [
      { pageId: 'added', followedPageId: undefined, nextTarget: 'c' }
    ]

    expect(withAddedPagesJoined({ pages, joins })[0].next).toEqual([
      { when: 'x', goto: 'p' },
      { goto: 'c' }
    ])
  })

  test('Should leave an added page that follows no page where it is', () => {
    const pages = [{ id: 'a' }, { id: 'added' }]
    const joins = [{ pageId: 'added', followedPageId: undefined }]

    expect(withAddedPagesJoined({ pages, joins })).toEqual(pages)
  })
})

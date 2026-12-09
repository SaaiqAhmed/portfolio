import { expect, PAGES, test } from './helpers'

// Every width the site has to work at, each with a height a real screen of that width has,
// and the phones and the tablet once more on their sides.
const SCREENS = [
  [360, 640],
  [390, 844],
  [640, 360],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const

/**
 * What a page has lost off the side of the screen: how far it scrolls sideways, and any text
 * that sticks out past an edge. Rows that are meant to scroll sideways are left out, and so
 * is text that is not showing, such as a timeline event waiting for its turn.
 */
function lost() {
  const root = document.documentElement
  const text = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const clipped = new Set<string>()
  while (text.nextNode()) {
    const element = text.currentNode.parentElement!
    const words = text.currentNode.textContent!.trim()
    const showing = element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    if (!words || !showing || element.closest('.sr-only')) continue

    let inRow = false
    for (let parent = element.parentElement; parent; parent = parent.parentElement)
      inRow ||= /auto|scroll/.test(getComputedStyle(parent).overflowX)
    const range = document.createRange()
    range.selectNodeContents(text.currentNode)
    const { left, right, width } = range.getBoundingClientRect()
    if (!inRow && width && (left < -1 || right > root.clientWidth + 1)) clipped.add(words)
  }
  return { sideways: root.scrollWidth - root.clientWidth, clipped: [...clipped] }
}

for (const path of PAGES) {
  test(`${path} keeps everything within the width of the screen`, async ({
    page,
    visit,
    isMobile,
  }) => {
    const { width, height } = page.viewportSize()!
    // The phone and tablet projects check their own screen, upright and on its side. The
    // desktop projects go through every size, which a mouse-driven browser can take.
    const screens = isMobile
      ? ([
          [width, height],
          [height, width],
        ] as const)
      : SCREENS

    for (const [across, down] of screens) {
      await page.setViewportSize({ width: across, height: down })
      await visit(path)
      expect(await page.evaluate(lost), `at ${across} by ${down}`).toEqual({
        sideways: 0,
        clipped: [],
      })
    }
  })
}

import { expect, test } from "@playwright/test"

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  test(`Word Break boundary ruler fits and displays valid intervals at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto("/lessons/word-break")
    const board = page.getByTestId("sequence-boundary-track")
    await expect(board).toBeVisible()
    await expect(board.getByText("abc", { exact: true })).toBeVisible()
    const next = page.getByRole("button", { name: "Next frame", exact: true })
    for (let i = 0; i < 5; i++) await next.click()

    const interval = board.getByTestId("track-interval-0")
    await expect(interval).toHaveAttribute(
      "aria-label",
      'Interval 0 to 2: "ab"'
    )
    await expect(board.getByTestId("track-boundary-2")).toHaveAttribute(
      "data-boundary-status",
      "reachable"
    )
    await expect(board.getByTestId("track-boundary-1")).toHaveAttribute(
      "data-boundary-status",
      "blocked"
    )
    await expect(board.getByTestId("track-boundary-3")).toHaveAttribute(
      "data-boundary-status",
      "pending"
    )
    await expect(board.getByText("Origin dp[0]")).toBeInViewport()
    const [bound0, symbol0, bound1, segment] = await Promise.all([
      board.getByTestId("track-boundary-0").boundingBox(),
      board.getByTestId("track-symbol-0").boundingBox(),
      board.getByTestId("track-boundary-1").boundingBox(),
      interval.boundingBox(),
    ])
    expect(bound0!.x).toBeLessThan(symbol0!.x)
    expect(symbol0!.x).toBeLessThan(bound1!.x)
    expect(Math.abs(segment!.x - (bound0!.x + bound0!.width / 2))).toBeLessThan(
      3
    )
    const dimensions = await page
      .getByTestId("boundary-track-scroll")
      .evaluate((element) => ({
        scroll: element.scrollWidth,
        width: element.clientWidth,
        documentWidth: document.documentElement.scrollWidth,
      }))
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1)
    expect(dimensions.documentWidth).toBe(viewport.width)

    for (let i = 0; i < 7; i++) await next.click()
    await expect(
      board.getByText("Split: ab | cd", { exact: true })
    ).toBeInViewport()
    await expect(board.getByTestId("track-interval-0")).toHaveAttribute(
      "aria-label",
      "Interval 0 to 2: ab"
    )
    await expect(board.getByTestId("track-interval-1")).toHaveAttribute(
      "aria-label",
      "Interval 2 to 4: cd"
    )
  })
}

test("a ten-character custom ruler scrolls inside its phone board without clipping final pointer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/lessons/word-break")
  await page.getByRole("button", { name: "Workspace actions" }).click()
  await page.getByRole("option", { name: /Open custom input/i }).click()
  const dialog = page.getByRole("dialog", { name: "Preset Studio" })
  await dialog
    .getByLabel("Custom input editor")
    .fill(JSON.stringify({ s: "abcdefghij", wordDict: ["abcdefghij"] }))
  await dialog.getByRole("button", { name: "Apply custom input", exact: true }).click()
  const scroller = page.getByTestId("boundary-track-scroll")
  await expect(scroller).toBeVisible()
  expect(await scroller.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(
    true
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  )
  const timeline = page.getByRole("slider", { name: "Timeline" })
  await timeline.focus()
  await page.keyboard.press("End")
  // The actual result pointer is attached at the far-right boundary.
  await scroller.evaluate((e) => {
    e.scrollLeft = e.scrollWidth
  })
  await expect(page.getByTestId("track-boundary-10")).toBeInViewport()
  await expect(page.getByTestId("pointer-stack-top-boundary-10").locator('span[aria-label="end"]')).toBeInViewport()
})

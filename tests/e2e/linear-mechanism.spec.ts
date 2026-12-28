import { expect, test } from "@playwright/test"

test("binary search uses large primary cells and visibly renders the authored decision", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/lessons/binary-search")
  const cells = page.locator('[data-primitive-kind="array"] .mechanism-cell')
  await expect(cells.first()).toBeVisible()
  expect((await cells.first().boundingBox())!.width).toBeGreaterThanOrEqual(60)
  const next = page.getByRole("button", { name: "Next frame", exact: true })
  for (let i = 0; i < 5; i++) await next.click()
  // The actual annotation is authored by the trace, not recreated by the UI.
  await expect(
    page
      .locator('[data-primitive-kind="array"]')
      .getByText("go right", { exact: true })
  ).toBeVisible()
  // The existing pointer contract and stable anchors are preserved.
  await expect(
    page.locator(
      '[data-testid^="pointer-stack-bottom-"] span[aria-label="mid"]'
    )
  ).toBeVisible()
})

test("sliding-window mechanism renders the window and deque simultaneously with legible cell geometry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/lessons/sliding-window-maximum")
  const next = page.getByRole("button", { name: "Next frame", exact: true })
  for (let i = 0; i < 12; i++) await next.click()
  const array = page.getByTestId("primitive-window-array")
  const deque = page.getByTestId("primitive-monotonic-deque")
  await expect(array.locator(".mechanism-cell").first()).toBeInViewport()
  await expect(deque.locator(".mechanism-cell").first()).toBeInViewport()
  expect(
    (await array.locator(".mechanism-cell").first().boundingBox())!.width
  ).toBeGreaterThanOrEqual(60)
  expect(
    (await deque.locator(".mechanism-cell").first().boundingBox())!.width
  ).toBeGreaterThanOrEqual(46)
  await expect(deque.getByText("push", { exact: true })).toBeVisible()
})

test("linear diagrams keep dense phone input scrolling local to the primitive", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/lessons/binary-search")
  const cells = page.locator('[data-primitive-kind="array"] .mechanism-cell')
  await expect(cells.first()).toBeVisible()
  expect((await cells.first().boundingBox())!.width).toBeGreaterThanOrEqual(44)
  const scroller = page.locator(
    '[data-primitive-kind="array"] .mechanism-scroll'
  )
  const metrics = await scroller.evaluate((el) => ({
    width: el.clientWidth,
    scroll: el.scrollWidth,
    doc: document.documentElement.scrollWidth,
  }))
  expect(metrics.width).toBeGreaterThan(200)
  expect(metrics.doc).toBe(390)
})

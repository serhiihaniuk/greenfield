import { expect, test, type Page } from "@playwright/test"

async function activeSourceVisible(page: Page) {
  return page.locator(".studio-code-pane").evaluate((pane) => {
    const row = pane.querySelector('[aria-current="step"]')
    if (!row) return false
    const viewport = pane.getBoundingClientRect()
    const active = row.getBoundingClientRect()
    return (
      active.top >= viewport.top - 1 && active.bottom <= viewport.bottom + 1
    )
  })
}

test("source line remains visible as real frames change in a compact desktop inspector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/word-break")
  const navigation = page.getByRole("navigation", { name: "Curriculum" })
  const toggleRail = page.getByRole("button", {
    name: "Toggle curriculum rail",
    exact: true,
  })
  await expect(navigation).toBeHidden()
  await expect(toggleRail).toHaveAttribute("aria-expanded", "false")
  await toggleRail.click()
  await expect(navigation).toBeVisible()
  await expect(
    navigation.getByRole("button", { name: /Word Break, not practiced/ })
  ).toHaveAttribute("aria-current", "page")
  await toggleRail.click()
  await expect(navigation).toBeHidden()
  await expect(
    page.getByRole("button", { name: "Explain", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Next frame", exact: true }).click()
  const inspector = page.getByRole("complementary", {
    name: "Execution inspector",
  })
  await expect(inspector.locator('[aria-current="step"]')).toHaveAttribute(
    "data-code-line",
    "L6"
  )
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  await page.getByRole("button", { name: "Last frame", exact: true }).click()
  await expect(inspector.locator('[aria-current="step"]')).toHaveAttribute(
    "data-code-line",
    "L12"
  )
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  await page.getByRole("button", { name: "First frame", exact: true }).click()
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
})

test("mobile source view preserves the actual current line, practice choices, and map access", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/lessons/word-break")
  await expect(
    page.getByRole("navigation", { name: "Curriculum" })
  ).not.toBeVisible()
  const instruction = page.locator(".field-instruction [data-active-source]")
  await expect(instruction).toBeVisible()
  const line = await instruction.getAttribute("data-active-source")
  expect(line).toBeTruthy()
  await page.getByRole("button", { name: "Code & state", exact: true }).click()
  await expect(
    page.getByRole("complementary", { name: "Execution inspector" })
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "Full source", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(
    page.locator('.studio-code-pane [aria-current="step"]')
  ).toHaveAttribute("data-code-line", line!)
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  const toggle = page.getByRole("button", { name: "Wrap source lines" })
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute("aria-pressed", "true")
  await toggle.click()
  await expect(
    page.getByText("Scroll horizontally for full lines")
  ).toBeVisible()
  await toggle.click()
  await expect(toggle).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Explain", exact: true }).click()
  await expect(
    page.getByRole("region", { name: "Current step", exact: true })
  ).toBeVisible()
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  await page.getByRole("button", { name: "State", exact: true }).click()
  await expect(page.getByTestId("support-primitives-region")).toBeVisible()
  await page.getByRole("button", { name: "Predict", exact: true }).click()
  await expect(
    page.getByRole("group", { name: "Choose a prediction" })
  ).toBeVisible()
  await expect(
    page.getByRole("group", { name: "Choose a prediction" }).getByRole("button")
  ).toHaveCount(4)
  await page.getByRole("button", { name: "Exit practice", exact: true }).click()
  await page.getByRole("button", { name: "Study map", exact: true }).click()
  await expect(page.getByRole("dialog", { name: "Study map" })).toBeVisible()
})

test("long Word Break and graph source lines wrap by default and keep the gutter pinned without wrapping", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  for (const lesson of ["word-break", "graph-bfs"]) {
    await page.goto(`/lessons/${lesson}`)
    const toggle = page.getByRole("button", { name: "Wrap source lines" })
    const code = page.getByRole("region", { name: "Source listing" })
    await expect(toggle).toHaveAttribute("aria-pressed", "true")
    await expect(code).toHaveAttribute("data-wrap", "true")
    await expect
      .poll(() => code.evaluate((pane) => pane.scrollWidth - pane.clientWidth))
      .toBeLessThanOrEqual(1)
    await toggle.click()
    await expect(code).toHaveAttribute("data-wrap", "false")
    await expect(
      page.getByText("Scroll horizontally for full lines")
    ).toBeVisible()
    await expect
      .poll(() => code.evaluate((pane) => pane.scrollWidth - pane.clientWidth))
      .toBeGreaterThan(0)
    const pinned = await code.evaluate((pane) => {
      const gutter = pane.querySelector<HTMLElement>(
        '[aria-current="step"] .studio-code-number'
      )!
      const before = gutter.getBoundingClientRect().left
      pane.scrollLeft = pane.scrollWidth
      return {
        moved: pane.scrollLeft > 0,
        shift: Math.abs(gutter.getBoundingClientRect().left - before),
      }
    })
    expect(pinned.moved).toBe(true)
    expect(pinned.shift).toBeLessThanOrEqual(2)
    await toggle.click()
    await expect(code).toHaveAttribute("data-wrap", "true")
    await expect.poll(() => code.evaluate((pane) => pane.scrollLeft)).toBe(0)
    await expect.poll(() => activeSourceVisible(page)).toBe(true)
  }
})

test("recursion memory summary stays on Trace and native detailed calls remain accessible on desktop and phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/coin-change")
  const summary = page.getByRole("group", {
    name: "Working memory summary",
    exact: true,
  })
  const context = page.getByTestId("stage-secondary-region")
  const memory = page.getByRole("button", {
    name: "Working memory",
    exact: true,
  })
  await expect(summary).toBeVisible()
  await expect(summary).toContainText("Stack")
  await expect(summary).toContainText("Memo")
  await expect(context).toBeHidden()
  await memory.click()
  await expect(context).toBeVisible()
  await expect(
    context.getByRole("heading", { name: "Call Stack", exact: true })
  ).toBeVisible()
  await expect(
    context.getByRole("heading", { name: "Memo Table", exact: true })
  ).toBeVisible()
  await page
    .getByRole("button", { name: "Hide working memory", exact: true })
    .click()
  await expect(context).toBeHidden()
  await page.getByRole("button", { name: "Last frame", exact: true }).click()
  await expect(summary).toContainText(/\d+:/)
  const canvas = page.getByTestId("execution-tree-canvas")
  await expect(canvas).toHaveAttribute("data-call-view", "overview")
  const node = canvas.locator("[data-spatial-node]").first()
  const overviewWidth = (await node.boundingBox())!.width
  await page
    .getByRole("button", { name: "Detailed calls", exact: true })
    .click()
  await expect(canvas).toHaveAttribute("data-call-view", "detail")
  await expect
    .poll(async () => (await node.boundingBox())!.width)
    .toBeGreaterThan(overviewWidth)
  expect(
    await canvas.evaluate(
      (port) =>
        port.scrollWidth > port.clientWidth + 1 ||
        port.scrollHeight > port.clientHeight + 1
    )
  ).toBe(true)
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(canvas).toHaveAttribute("data-call-view", "overview")
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(summary).toBeVisible()
  await expect(summary).toContainText(/\d+:/)
  await page.getByRole("button", { name: "Context", exact: true }).click()
  await expect(context).toBeVisible()
  await expect(
    context.getByRole("heading", { name: "Call Stack", exact: true })
  ).toBeVisible()
  await expect(
    context.getByRole("heading", { name: "Memo Table", exact: true })
  ).toBeVisible()
  await page.getByRole("button", { name: "Trace", exact: true }).click()
  await expect(context).toBeHidden()
  await expect(summary).toBeVisible()
  await expect(canvas).toHaveAttribute("data-call-view", "overview")
})

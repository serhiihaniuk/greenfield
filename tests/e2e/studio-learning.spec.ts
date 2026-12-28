import { expect, test, type Page } from "@playwright/test"

async function activeSourceVisible(page: Page) {
  return page.locator(".studio-code-pane").evaluate((pane) => {
    const row = pane.querySelector('[aria-current="step"]')
    if (!row) return false
    const viewport = pane.getBoundingClientRect()
    const rail = pane.closest(".studio-inspector")!.getBoundingClientRect()
    const active = row.getBoundingClientRect()
    return (
      active.top >= Math.max(viewport.top, rail.top, 0) - 1 &&
      active.bottom <=
        Math.min(viewport.bottom, rail.bottom, window.innerHeight) + 1
    )
  })
}

test("source line remains visible as real frames change in a compact desktop inspector", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/word-break")
  // The debugger has one compact algorithm switcher, not a second rail.
  await expect(
    page.getByRole("navigation", { name: "Curriculum" })
  ).toHaveCount(0)
  const toolbar = page.locator(".debug-toolbar")
  await expect(toolbar).toHaveAttribute("aria-label", "Debugger toolbar")
  expect((await toolbar.boundingBox())!.height).toBeLessThanOrEqual(52)
  const finderButton = page.getByRole("button", {
    name: "Find algorithm",
    exact: true,
  })
  await expect(finderButton).toHaveCount(1)
  await finderButton.click()
  const finder = page.getByRole("dialog", {
    name: "Find algorithm",
    exact: true,
  })
  const search = finder.getByRole("combobox", {
    name: "Find algorithm",
    exact: true,
  })
  const options = finder
    .getByRole("listbox", { name: "Algorithms" })
    .getByRole("option")
  await expect(options).toHaveCount(10)
  await expect(
    finder.getByRole("option", { name: "Word Break", exact: true })
  ).toHaveAttribute("aria-current", "page")
  await search.fill("no such algorithm xyz")
  await expect(finder.getByRole("status")).toContainText(
    "No matching algorithms"
  )
  await expect(options).toHaveCount(0)
  await search.fill("")
  await expect(options).toHaveCount(10)
  const selected = await search.getAttribute("aria-activedescendant")
  await search.press("ArrowDown")
  await expect(search).not.toHaveAttribute("aria-activedescendant", selected!)
  await search.press("Escape")
  await expect(finder).toBeHidden()
  await page.keyboard.press("e")
  await expect(finder).toBeVisible()
  await search.fill("word break")
  await expect(options).toHaveCount(1)
  await search.press("Enter")
  await expect(finder).toBeHidden()
  await expect(page).toHaveURL(/\/lessons\/word-break$/)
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

test("mobile source view preserves the actual current line, practice choices, and algorithm finder access", async ({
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
  await page
    .getByRole("button", { name: "Find algorithm", exact: true })
    .click()
  await expect(
    page.getByRole("dialog", { name: "Find algorithm" })
  ).toBeVisible()
})

test("long Word Break and graph source lines wrap by default and keep the gutter pinned without wrapping", async ({
  page,
}) => {
  for (const lesson of ["word-break", "graph-bfs"]) {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.goto(`/lessons/${lesson}`)
    const toggle = page.getByRole("button", { name: "Wrap source lines" })
    const code = page.getByRole("region", { name: "Source listing" })
    await expect(toggle).toHaveAttribute("aria-pressed", "true")
    await expect(code).toHaveAttribute("data-wrap", "true")
    await expect
      .poll(() => code.evaluate((pane) => pane.scrollWidth - pane.clientWidth))
      .toBeLessThanOrEqual(1)
    // The widened desktop debugger may fit these lines even unwrapped.
    // Use a real narrow source viewport to exercise horizontal scrolling.
    await page.setViewportSize({ width: 320, height: 844 })
    await page
      .getByRole("button", { name: "Code & state", exact: true })
      .click()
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
  await expect(canvas).toHaveAttribute("data-call-view", "branch")
  await expect(
    page.getByRole("button", { name: "Active branch", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await expect(canvas.locator("[data-call-focus=true]")).toBeVisible()
  const branchCount = await canvas.locator("[data-spatial-node]").count()
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(canvas).toHaveAttribute("data-call-view", "overview")
  await expect
    .poll(() => canvas.locator("[data-spatial-node]").count())
    .toBeGreaterThanOrEqual(branchCount)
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
  await page.getByRole("button", { name: "Active branch", exact: true }).click()
  await expect(canvas).toHaveAttribute("data-call-view", "branch")
  await expect(canvas.locator("[data-call-focus=true]")).toBeVisible()
})

test("wide recent-instruction history preserves geometry and replays the exact earlier frame", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto("/lessons/binary-search")
  const history = page.getByRole("region", {
    name: "Previous executed instructions",
    exact: true,
  })
  const adjacent = page.locator(".studio-adjacent-steps")
  const source = page.getByRole("region", {
    name: "Source listing",
    exact: true,
  })
  await expect(history).toContainText("The trace starts here.")
  const anchors = [history, adjacent, source]
  const baseline = await Promise.all(anchors.map((item) => item.boundingBox()))
  for (let i = 0; i < 5; i++)
    await page.getByRole("button", { name: "Next frame", exact: true }).click()
  await expect(history.getByRole("button")).toHaveCount(4)
  for (const [i, anchor] of anchors.entries()) {
    const current = await anchor.boundingBox()
    expect(current).not.toBeNull()
    for (const key of ["x", "y", "width", "height"] as const)
      expect(Math.abs(current![key] - baseline[i]![key])).toBeLessThanOrEqual(1)
  }
  const earlier = history.getByTitle("Revisit step 3", { exact: true })
  const line = await earlier.locator("code").innerText()
  await earlier.click()
  await expect(page.getByRole("slider", { name: "Timeline" })).toHaveValue("2")
  await expect(source.locator('[aria-current="step"]')).toHaveAttribute(
    "data-code-line",
    line
  )
  await expect.poll(() => activeSourceVisible(page)).toBe(true)
  await expect(history.getByRole("button")).toHaveCount(2)
})

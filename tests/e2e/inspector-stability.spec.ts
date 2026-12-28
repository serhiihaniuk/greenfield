import { expect, test, type Page } from "@playwright/test"

const lessons = [
  "binary-search",
  "house-robber",
  "maximum-depth",
  "coin-change",
  "word-break",
  "tree-dfs-traversal",
  "graph-bfs",
  "rotting-oranges",
  "heap-top-k",
  "sliding-window-maximum",
] as const

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 390, height: 844 },
]

/** A stable inspector implies both absolute position and dimensions of its
 * sections. The active source line may scroll inside its own viewport. */
async function measureAllFrames(page: Page) {
  return page.evaluate(async () => {
    const inspector = document.querySelector<HTMLElement>(".studio-inspector")!
    const timeline = document.querySelector<HTMLInputElement>(
      'input[aria-label="Timeline"]'
    )!
    const next = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Next frame"]'
    )!
    const anchors = [
      ".studio-rail-head",
      ".studio-inspector-step",
      ".studio-inspector-step-label",
      ".studio-step-content",
      ".studio-inspector-invariant",
      ".studio-inspector-source",
      ".studio-code-toolbar",
      ".studio-code-pane",
      ".studio-inspector-state",
      ".studio-adjacent-steps",
    ]
    const snapshot = () =>
      anchors.map((selector) => {
        const node = inspector.querySelector<HTMLElement>(selector)
        if (!node) return null
        const bounds = node.getBoundingClientRect()
        return [bounds.x, bounds.y, bounds.width, bounds.height]
      })
    const settle = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
    await settle()
    const baseline = snapshot()
    const violations: string[] = []
    let maxDrift = 0
    const count = Number(timeline.max) + 1
    for (let index = 0; index < count; index += 1) {
      if (index) {
        next.click()
        await settle()
      }
      if (Number(timeline.value) !== index) {
        violations.push(`Expected frame ${index}, visited ${timeline.value}`)
        break
      }
      snapshot().forEach((current, position) => {
        const previous = baseline[position]
        if (!current || !previous) {
          if (current !== previous)
            violations.push(
              `Frame ${index}: ${anchors[position]} appeared/disappeared`
            )
          return
        }
        const drift = Math.max(
          ...current.map((value, i) => Math.abs(value - previous[i]))
        )
        maxDrift = Math.max(drift, maxDrift)
        if (drift > 1)
          violations.push(
            `Frame ${index}: ${anchors[position]} drifted ${drift.toFixed(2)}px`
          )
      })
      const pane = inspector.querySelector<HTMLElement>(".studio-code-pane")!
      const active = pane.querySelector<HTMLElement>('[aria-current="step"]')!
      if (!active) violations.push(`Frame ${index}: no active source line`)
      else {
        const line = active.getBoundingClientRect()
        const port = pane.getBoundingClientRect()
        if (
          line.top < port.top - 1 ||
          line.top > port.bottom - Math.min(line.height, port.height) + 1
        ) {
          violations.push(
            `Frame ${index}: active source line scrolled out of pane`
          )
        }
      }
    }
    return { count, maxDrift, violations }
  })
}

for (const viewport of viewports) {
  test(`execution regions stay anchored through all flagship default frames at ${viewport.width}px`, async ({
    page,
  }) => {
    test.setTimeout(150_000)
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "reduce" })
    let frames = 0
    for (const lesson of lessons) {
      await page.goto(`/lessons/${lesson}`)
      if (viewport.width === 390)
        await page
          .getByRole("button", { name: "Code & state", exact: true })
          .click()
      await expect(
        page.getByRole("region", { name: "Source listing" })
      ).toBeVisible()
      await expect(
        page.locator('.studio-code-pane [aria-current="step"]')
      ).toBeVisible()
      // Shiki loads once in the background. Await font metrics before using
      // the initial frame as the reference rectangle.
      await page.evaluate(() => document.fonts.ready)
      const result = await measureAllFrames(page)
      frames += result.count
      expect(
        result.violations,
        `${lesson}: max drift ${result.maxDrift}px`
      ).toEqual([])
    }
    expect(frames).toBeGreaterThan(200)
  })
}

for (const viewport of [viewports[0], viewports[3]]) {
  test(`practice question, evidence, and results preserve strip geometry at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport)
    await page.goto("/lessons/word-break")
    await page.getByRole("button", { name: "Predict", exact: true }).click()
    const coach = page.getByRole("region", { name: "Prediction practice" })
    const baseline = await coach.boundingBox()
    expect(baseline).not.toBeNull()
    const compare = async () => {
      const box = await coach.boundingBox()
      expect(box).not.toBeNull()
      for (const key of ["x", "y", "width", "height"] as const)
        expect(Math.abs(box![key] - baseline![key])).toBeLessThanOrEqual(1)
    }
    for (let i = 0; i < 10; i += 1) {
      await coach
        .getByRole("group", { name: "Choose a prediction" })
        .getByRole("button")
        .first()
        .click()
      await compare()
      const finish = coach.getByRole("button", { name: "See results" })
      if (await finish.count()) {
        await finish.click()
        await compare()
        await expect(
          coach.getByRole("heading", { name: /of .* correct/i })
        ).toBeVisible()
        break
      }
      await coach.getByRole("button", { name: "Next prediction" }).click()
      await compare()
    }
  })
}

test("long explanations and adjacent-step disclosure remain accessible without moving the editor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/graph-bfs")
  const next = page.getByRole("button", { name: "Next frame", exact: true })
  for (let i = 0; i < 25; i += 1)
    await next.evaluate((button) => (button as HTMLButtonElement).click())
  const explanation = page.getByRole("group", {
    name: "Step explanation",
    exact: true,
  })
  const editor = page.getByRole("region", {
    name: "Source listing",
    exact: true,
  })
  const baseline = await editor.boundingBox()
  const more = page.getByRole("button", {
    name: "Scroll step explanation",
    exact: true,
  })
  await expect(more).toBeVisible()
  await expect(explanation).toHaveAttribute("data-scroll-state", "more")
  expect(
    await explanation.evaluate((node) => getComputedStyle(node).maskImage)
  ).not.toBe("none")
  await more.click()
  await expect
    .poll(() => explanation.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(0)
  const disclosure = page.locator(".studio-adjacent-steps summary")
  await disclosure.click()
  await expect(page.locator(".studio-adjacent-steps[open] dl")).toBeVisible()
  const current = await editor.boundingBox()
  expect(baseline).not.toBeNull()
  expect(current).not.toBeNull()
  for (const key of ["x", "y", "width", "height"] as const)
    expect(Math.abs(current![key] - baseline![key])).toBeLessThanOrEqual(1)
  await next.click()
  await expect
    .poll(() => explanation.evaluate((node) => node.scrollTop))
    .toBe(0)
})

// The reported desktop fixture must show complete state rows, and a long
// explanation visibly fades into the local overflow rather than bisecting
// a line at the edge of the next section.
test("reported BFS step26 has no hard-cropped state row and accessible narrative overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto("/lessons/graph-bfs")
  await page.getByLabel("Timeline", { exact: true }).fill("25")
  const state = page.getByTestId("support-primitives-region")
  await expect(state).toBeVisible()
  const fits = await state.evaluate((node) => {
    const port = node.getBoundingClientRect()
    return [...node.querySelectorAll(".telemetry-state-row")].every((row) => {
      const r = row.getBoundingClientRect()
      return r.top >= port.top - 1 && r.bottom <= port.bottom + 1
    })
  })
  expect(fits).toBe(true)
  const explanation = page.getByRole("group", {
    name: "Step explanation",
    exact: true,
  })
  if (
    await explanation.evaluate(
      (node) => node.scrollHeight > node.clientHeight + 1
    )
  ) {
    await expect(explanation).toHaveAttribute("data-scroll-state", "more")
    await expect(
      page.getByRole("button", { name: "Scroll step explanation", exact: true })
    ).toBeVisible()
    expect(
      await explanation.evaluate((node) => getComputedStyle(node).maskImage)
    ).not.toBe("none")
  }
})

import { expect, test, type Page } from "@playwright/test"

const cases = [
  "binary-search",
  "house-robber",
  "graph-bfs",
  "rotting-oranges",
  "sliding-window-maximum",
  "tree-dfs-traversal",
  "heap-top-k",
  "maximum-depth",
  "coin-change",
  "word-break",
] as const

// Geometry relative to the owning primitive, not a moving viewport caused by
// intentionally scrolling a phone stage. Include empty stages and every
// pointer, mutation and result frame. The parent shell has its own tests.
async function measure(page: Page) {
  return page.evaluate(() => {
    const metrics: Record<string, number[]> = {}
    const selectors = [
      ".mechanism-track",
      ".mechanism-scroll",
      ".mechanism-legend",
      ".mechanism-direction",
      ".telemetry-stack-scroll",
      ".telemetry-state-row",
      ".telemetry-map-row",
      ".boundary-ruler",
      ".boundary-grid",
      ".boundary-status",
      ".boundary-observation",
      ".boundary-evidence-grid",
      ".boundary-witness",
    ]
    for (const primitive of document.querySelectorAll<HTMLElement>(
      '[data-primitive-role="primary"], [data-primitive-role="secondary"]'
    )) {
      if (!primitive.getClientRects().length || !primitive.clientHeight)
        continue
      const base = primitive.getBoundingClientRect()
      const id = primitive.dataset.testid
      for (const selector of selectors) {
        const nodes = primitive.querySelectorAll<HTMLElement>(selector)
        nodes.forEach((node, index) => {
          if (!node.getClientRects().length || !node.clientHeight) return
          const box = node.getBoundingClientRect()
          metrics[id + selector + index] = [
            box.top - base.top,
            node.clientHeight,
          ]
        })
      }
      const cell = primitive.querySelector<HTMLElement>(".mechanism-cell")
      if (cell && !primitive.querySelector(".boundary-grid")) {
        const slot = cell.closest<HTMLElement>(".mechanism-slot")
        if (slot)
          metrics[id + ".slot-cell-size"] = [
            cell.offsetWidth,
            cell.offsetHeight,
            slot.offsetHeight,
          ]
      }
    }
    return metrics
  })
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]) {
  for (const lesson of cases) {
    test(`stable mechanism lanes: ${lesson}, ${viewport.width}px`, async ({
      page,
    }) => {
      test.setTimeout(120000)
      await page.setViewportSize(viewport)
      await page.emulateMedia({ reducedMotion: "reduce" })
      await page.goto(`/lessons/${lesson}`)
      const next = page.getByRole("button", { name: "Next frame", exact: true })
      await expect(next).toBeVisible()
      if (lesson === "maximum-depth" || lesson === "coin-change") {
        await expect(
          page.getByRole("group", { name: "Working memory summary" })
        ).toBeVisible()
        const disclosure = page.getByRole("button", {
          name: "Working memory",
          exact: true,
        })
        if (viewport.width === 390)
          await page
            .getByRole("button", { name: "Context", exact: true })
            .click()
        else await disclosure.click()
        await expect(page.getByTestId("primitive-call-stack")).toBeVisible()
      } else if (viewport.width !== 390) {
        const state = page.getByRole("button", { name: "State", exact: true })
        if (await state.isVisible()) await state.click()
      }
      const timeline = page.getByRole("slider", { name: "Timeline" })
      await expect(timeline).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      const first: Record<string, number[]> = {}
      let count = 0
      while (true) {
        await page.evaluate(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve())
              )
            )
        )
        const current = await measure(page)
        for (const [label, values] of Object.entries(current)) {
          if (!first[label]) first[label] = values
          else
            for (const [axis, value] of values.entries()) {
              expect(
                Math.abs(value - first[label][axis]),
                `${lesson} frame ${count + 1} ${label} axis ${axis}: ${first[label][axis]} → ${value}`
              ).toBeLessThanOrEqual(2)
            }
        }
        count++
        if (await next.isDisabled()) break
        const value = Number(await timeline.inputValue())
        await next.evaluate((button) => (button as HTMLButtonElement).click())
        await expect(timeline).toHaveValue(String(value + 1))
        expect(count).toBeLessThan(400)
      }
      expect(count).toBeGreaterThan(1)
      expect(Object.keys(first).length).toBeGreaterThan(0)
    })
  }
}

// Normal motion moves the actual queue members, never the lane. This is the
// reported singleton ↔ multi-member regression; test settled geometry, then
// trace backward without rebuilding the case.
test("BFS queue keeps its lane while normal-motion members dequeue", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/lessons/graph-bfs")
  const queue = page.getByTestId("primitive-frontier-queue")
  const track = queue.locator(".mechanism-track")
  const next = page.getByRole("button", { name: "Next frame", exact: true })
  const previous = page.getByRole("button", {
    name: "Previous frame",
    exact: true,
  })
  await expect(track).toBeVisible()
  const height = await track.evaluate((node) => node.clientHeight)
  for (let i = 0; i < 27; i++) {
    await next.evaluate((button) => (button as HTMLButtonElement).click())
    await expect
      .poll(() => track.evaluate((node) => node.clientHeight))
      .toBe(height)
  }
  await expect
    .poll(() => queue.locator(".mechanism-cell").count())
    .toBeGreaterThan(0)
  await page.waitForTimeout(300)
  for (let i = 0; i < 2; i++) {
    await previous.click()
    await expect
      .poll(() => track.evaluate((node) => node.clientHeight))
      .toBe(height)
  }
})

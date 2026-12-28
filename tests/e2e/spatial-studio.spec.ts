import { expect, test, type Page } from "@playwright/test"

async function openDfsVisit(page: Page) {
  await page.goto("/lessons/tree-dfs-traversal")
  const nodes = page.locator('[data-testid="tree-canvas"] [data-spatial-node]')
  await expect(nodes).toHaveCount(6)
  // Balanced Six, exact authored step after visiting 12 and before visiting 10.
  for (let frame = 0; frame < 20; frame++) {
    await page.getByRole("button", { name: "Next frame", exact: true }).click()
  }
  await expect(page.getByLabel("Node 12: Committed, visit #5")).toBeVisible()
  await expect(page.getByLabel("Node 10: Pending")).toBeVisible()
  return nodes
}

test("DFS expands native labels and use of the world on a wide desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  const nodes = await openDfsVisit(page)
  const metrics = () =>
    nodes.evaluateAll((items) => {
      const boxes = items.map((item) => item.getBoundingClientRect())
      const scene = items[0].closest(".studio-spatial-scene")!
      return {
        diameter: boxes[0].width,
        font: Number.parseFloat(getComputedStyle(items[0]).fontSize),
        spread:
          Math.max(...boxes.map((box) => box.right)) -
          Math.min(...boxes.map((box) => box.left)),
        width: scene.clientWidth,
        height: scene.clientHeight,
        allLabelsInside: [
          ...boxes,
          ...Array.from(scene.querySelectorAll(".studio-spatial-label")).map(
            (label) => label.getBoundingClientRect()
          ),
        ].every(
          (box) =>
            box.left >= scene.getBoundingClientRect().left - 1 &&
            box.right <= scene.getBoundingClientRect().right + 1 &&
            box.top >= scene.getBoundingClientRect().top - 1 &&
            box.bottom <= scene.getBoundingClientRect().bottom + 1
        ),
        scrollHeight: scene.scrollHeight,
      }
    })
  const base = await metrics()
  expect(base.diameter).toBeGreaterThanOrEqual(52)
  expect(base.allLabelsInside).toBe(true)
  expect(base.scrollHeight).toBeLessThanOrEqual(base.height + 1)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await expect
    .poll(async () => (await metrics()).width)
    .toBeGreaterThan(base.width)
  const wide = await metrics()
  expect(wide.diameter).toBeGreaterThanOrEqual(64)
  expect(wide.font).toBeGreaterThanOrEqual(20)
  expect(wide.height).toBeGreaterThan(240)
  expect(wide.spread / wide.width).toBeGreaterThan(0.6)
  expect(wide.allLabelsInside).toBe(true)
  expect(wide.scrollHeight).toBeLessThanOrEqual(wide.height + 1)
  await page.setViewportSize({ width: 2560, height: 1440 })
  await expect
    .poll(async () => (await metrics()).width)
    .toBeGreaterThan(wide.width)
  expect((await metrics()).spread).toBeGreaterThanOrEqual(wide.spread)

  // Two frames later the actual projector labels node 10 as the next node.
  await page.getByRole("button", { name: "Next frame", exact: true }).click()
  await page.getByRole("button", { name: "Next frame", exact: true }).click()
  const next = page.getByLabel("Node 10: Active, next")
  await expect(next).toHaveAttribute("data-spatial-status", "active")
  await expect(next).toHaveAttribute("data-spatial-cue", "next")
  await expect(next).toHaveCSS("border-top-style", "dashed")
  await expect(page.getByLabel("Node 12: Active, #5")).toHaveCSS(
    "border-top-style",
    "solid"
  )
})

test("DFS keeps the actual pending and visited nodes reachable on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const nodes = await openDfsVisit(page)
  const metrics = await page.getByTestId("tree-canvas").evaluate((scene) => ({
    viewport: window.innerWidth,
    pageWidth: document.documentElement.scrollWidth,
    canvasWidth: scene.clientWidth,
    drawingWidth: scene.scrollWidth,
    allNodesInside: [
      ...scene.querySelectorAll("[data-spatial-node], .studio-spatial-label"),
    ].every((node) => {
      const box = node.getBoundingClientRect()
      const port = scene.getBoundingClientRect()
      return (
        box.left >= port.left - 1 &&
        box.right <= port.right + 1 &&
        box.top >= port.top - 1 &&
        box.bottom <= port.bottom + 1
      )
    }),
  }))
  expect(metrics.pageWidth).toBeLessThanOrEqual(metrics.viewport + 1)
  expect(metrics.canvasWidth).toBeLessThanOrEqual(metrics.viewport)
  expect(metrics.drawingWidth).toBeGreaterThanOrEqual(metrics.canvasWidth)
  expect(metrics.allNodesInside).toBe(true)
  expect(
    await nodes.first().evaluate((item) => item.getBoundingClientRect().width)
  ).toBeGreaterThanOrEqual(52)
})

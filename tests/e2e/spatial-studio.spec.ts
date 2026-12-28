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

// A short desktop must show the complete default mechanism and its queue at
// the same time. A nonzero rectangle alone is not visibility: intersect the
// actual native scene/queue scrollports with the visible stage, and inspect
// every authored frame instead of just the initial graph/grid.
for (const fixture of [
  { slug: "graph-bfs", nodes: 6, frames: 43, reportedFrame: 24 },
  { slug: "rotting-oranges", nodes: 9, frames: 50, reportedFrame: 28 },
] as const) {
  test(`all ${fixture.slug} nodes, annotations and queue entries physically fit on a short laptop throughout the default trace`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 1366, height: 768 })
    await page.emulateMedia({ reducedMotion: "reduce" })
    await page.goto(`/lessons/${fixture.slug}`)
    await expect(page.getByLabel("Timeline", { exact: true })).toHaveValue("0")
    await expect(
      page.getByRole("heading", { name: "Frontier Queue", exact: true })
    ).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const result = await page.evaluate(
      async ({ nodeCount, reportedFrame }) => {
        const timeline = document.querySelector<HTMLInputElement>(
          'input[aria-label="Timeline"]'
        )!
        const next = document.querySelector<HTMLButtonElement>(
          'button[aria-label="Next frame"]'
        )!
        const failures: string[] = []
        const frames = Number(timeline.max) + 1
        let maxQueue = 0
        let reported: unknown
        const settle = () =>
          new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
        const outside = (mark: Element, port: HTMLElement) => {
          const a = mark.getBoundingClientRect()
          const b = port.getBoundingClientRect()
          const left = b.left + port.clientLeft
          const top = b.top + port.clientTop
          return (
            a.width <= 0 ||
            a.height <= 0 ||
            a.left < left - 1 ||
            a.right > left + port.clientWidth + 1 ||
            a.top < top - 1 ||
            a.bottom > top + port.clientHeight + 1
          )
        }
        const box = (el: HTMLElement) => [
          el.clientWidth,
          el.clientHeight,
          el.scrollWidth,
          el.scrollHeight,
        ]
        const clipped = (
          marks: Element[],
          region: HTMLElement,
          stage: HTMLElement
        ) =>
          marks
            .filter((mark) => outside(mark, region) || outside(mark, stage))
            .map(
              (mark) =>
                mark.getAttribute("aria-label") ??
                mark.textContent?.trim() ??
                ""
            )
        for (let frame = 0; frame < frames; frame++) {
          if (frame) next.click()
          await settle()
          if (Number(timeline.value) !== frame)
            failures.push(`Wrong frame ${timeline.value}, expected ${frame}`)
          const scene = document.querySelector<HTMLElement>(
            ".studio-world .studio-spatial-scene"
          )!
          const queue = document.querySelector<HTMLElement>(
            ".studio-after .mechanism-scroll"
          )!
          const stage = document.querySelector<HTMLElement>(
            '[data-testid="stage-scroll-region"]'
          )!
          const nodes = [
            ...scene.querySelectorAll(".studio-grid-cell,[data-spatial-node]"),
          ]
          const diagramMarks = [
            ...scene.querySelectorAll(
              ".studio-grid-cell,[data-spatial-node],.studio-spatial-label,.studio-spatial-token,.studio-grid-annotation,.studio-grid-token"
            ),
          ]
          const queueMarks = [
            ...queue.querySelectorAll(
              ".mechanism-cell,[data-queue-end],.mechanism-queue-annotation,.mechanism-empty"
            ),
          ].filter((mark) => mark.textContent?.trim())
          const queueCount = queue.querySelectorAll(
            "[data-queue-item-id]"
          ).length
          maxQueue = Math.max(maxQueue, queueCount)
          const diagramClips = clipped(diagramMarks, scene, stage)
          const queueClips = clipped(queueMarks, queue, stage)
          if (nodes.length !== nodeCount)
            failures.push(
              `Frame ${frame + 1}: ${nodes.length}/${nodeCount} nodes`
            )
          if (!queueMarks.length)
            failures.push(`Frame ${frame + 1}: no visible queue or empty state`)
          if (diagramClips.length)
            failures.push(
              `Frame ${frame + 1}: clipped diagram marks: ${diagramClips.join(", ")}`
            )
          if (queueClips.length)
            failures.push(
              `Frame ${frame + 1}: clipped queue marks: ${queueClips.join(", ")}`
            )
          if (
            scene.scrollWidth > scene.clientWidth + 1 ||
            scene.scrollHeight > scene.clientHeight + 1
          )
            failures.push(
              `Frame ${frame + 1}: default diagram scrollport overflows ${box(scene).join("/")}`
            )
          if (
            queue.scrollWidth > queue.clientWidth + 1 ||
            queue.scrollHeight > queue.clientHeight + 1
          )
            failures.push(
              `Frame ${frame + 1}: default queue scrollport overflows ${box(queue).join("/")}`
            )
          if (
            document.documentElement.scrollWidth > innerWidth + 1 ||
            document.documentElement.scrollHeight > innerHeight + 1
          )
            failures.push(`Frame ${frame + 1}: document scrolls`)
          if (frame + 1 === reportedFrame)
            reported = {
              frame: frame + 1,
              nodes: nodes.length,
              diagramMarks: diagramMarks.length,
              queueCount,
              queueMarks: queueMarks.length,
              scene: box(scene),
              queue: box(queue),
              diagramClips,
              queueClips,
            }
        }
        return { frames, maxQueue, reported, failures }
      },
      { nodeCount: fixture.nodes, reportedFrame: fixture.reportedFrame }
    )
    await info.attach("short laptop physical coverage", {
      body: JSON.stringify(result, null, 2),
      contentType: "application/json",
    })
    expect(result.frames).toBe(fixture.frames)
    expect(result.maxQueue).toBeGreaterThan(0)
    expect(result.reported).toBeDefined()
    expect(result.failures).toEqual([])
  })
}

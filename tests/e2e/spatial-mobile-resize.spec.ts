import { expect, test, type Page } from "@playwright/test"

async function readCamera(page: Page) {
  return page
    .locator(".studio-spatial-scene")
    .first()
    .evaluate((scene) => {
      const port = scene.getBoundingClientRect()
      const stage = document
        .querySelector('[data-testid="stage-scroll-region"]')!
        .getBoundingClientRect()
      const visible = (box: DOMRect) =>
        box.left >= Math.max(port.left, stage.left, 0) - 1 &&
        box.right <= Math.min(port.right, stage.right, innerWidth) + 1 &&
        box.top >= Math.max(port.top, stage.top, 0) - 1 &&
        box.bottom <= Math.min(port.bottom, stage.bottom, innerHeight) + 1
      const items = [
        ...scene.querySelectorAll(
          "[data-spatial-node],[data-spatial-grid-cell],.studio-spatial-label,.studio-spatial-token"
        ),
      ]
      const hidden = items
        .filter((node) => !visible(node.getBoundingClientRect()))
        .map((node) => node.getAttribute("aria-label") ?? node.textContent)
      const gridCollisions: string[] = []
      for (const cell of scene.querySelectorAll("[data-spatial-grid-cell]")) {
        const rows = [
          ...cell.querySelectorAll(
            ".studio-grid-value,.studio-grid-annotation,.studio-grid-token"
          ),
        ]
        const boxes = rows.map((node) => node.getBoundingClientRect())
        const face = cell.getBoundingClientRect()
        for (let i = 0; i < boxes.length; i++) {
          const a = boxes[i]
          if (
            a.top < face.top - 1 ||
            a.bottom > face.bottom + 1 ||
            a.left < face.left - 1 ||
            a.right > face.right + 1
          )
            gridCollisions.push("row outside cell")
          for (let j = i + 1; j < boxes.length; j++) {
            const b = boxes[j]
            if (
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1 &&
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1
            )
              gridCollisions.push("overlapping cell rows")
          }
        }
      }
      return {
        width: scene.clientWidth,
        height: scene.clientHeight,
        scrollWidth: scene.scrollWidth,
        scrollHeight: scene.scrollHeight,
        documentWidth: document.documentElement.scrollWidth,
        nodes: scene.querySelectorAll(
          "[data-spatial-node],[data-spatial-grid-cell]"
        ).length,
        hidden,
        gridCollisions,
      }
    })
}

for (const sample of [
  { lesson: "tree-dfs-traversal", frame: 22, nodes: 6 },
  { lesson: "graph-bfs", frame: 12, nodes: 6 },
  { lesson: "heap-top-k", frame: 12, nodes: 3 },
  { lesson: "rotting-oranges", frame: 10, nodes: 9 },
]) {
  test(`live 2560 to phone resize keeps ${sample.lesson} visible like a fresh phone`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: "no-preference" })
    async function openStep() {
      await page.goto(`/lessons/${sample.lesson}`)
      await expect(page.locator(".studio-spatial-scene").first()).toBeVisible()
      for (let frame = 0; frame < sample.frame; frame++)
        await page
          .getByRole("button", { name: "Next frame", exact: true })
          .click()
      await expect(page.getByLabel("Timeline", { exact: true })).toHaveValue(
        String(sample.frame)
      )
    }
    await page.setViewportSize({ width: 1366, height: 768 })
    await openStep()
    await page.setViewportSize({ width: 1920, height: 1080 })
    await page.setViewportSize({ width: 2560, height: 1440 })
    await expect
      .poll(async () => (await readCamera(page)).height)
      .toBeGreaterThan(500)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect
      .poll(async () => (await readCamera(page)).height)
      .toBeLessThanOrEqual(340)
    await expect.poll(async () => (await readCamera(page)).hidden).toEqual([])
    await expect
      .poll(async () => (await readCamera(page)).gridCollisions)
      .toEqual([])
    await page.waitForTimeout(250)
    const resized = await readCamera(page)
    expect(resized.nodes).toBe(sample.nodes)
    expect(resized.hidden).toEqual([])
    expect(resized.gridCollisions).toEqual([])
    expect(resized.documentWidth).toBe(390)
    expect(resized.scrollWidth).toBeLessThanOrEqual(resized.width + 1)
    expect(resized.scrollHeight).toBeLessThanOrEqual(resized.height + 1)
    await page.screenshot({ path: info.outputPath("resized.png") })

    await openStep()
    await expect.poll(async () => (await readCamera(page)).hidden).toEqual([])
    await page.waitForTimeout(250)
    const fresh = await readCamera(page)
    expect(fresh).toEqual(resized)
    await page.screenshot({ path: info.outputPath("fresh.png") })
  })
}

test("whole call-tree overview survives desktop-to-phone resize, with native detail as an explicit opt-in", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.setViewportSize({ width: 2560, height: 1440 })
  await page.goto("/lessons/coin-change")
  const scene = page.getByTestId("execution-tree-canvas")
  const timeline = page.getByLabel("Timeline", { exact: true })
  await expect(scene).toHaveAttribute("data-call-view", "branch")
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(scene).toHaveAttribute("data-call-view", "overview")
  await timeline.fill("140")
  await expect(timeline).toHaveValue("140")
  await expect.poll(async () => (await readCamera(page)).nodes).toBe(19)
  await expect.poll(async () => (await readCamera(page)).hidden).toEqual([])
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(async () => (await readCamera(page)).height)
    .toBeLessThanOrEqual(340)
  await expect.poll(async () => (await readCamera(page)).hidden).toEqual([])
  const overview = await readCamera(page)
  expect(overview.nodes).toBe(19)
  expect(overview.scrollWidth).toBeLessThanOrEqual(overview.width + 1)
  expect(overview.scrollHeight).toBeLessThanOrEqual(overview.height + 1)
  expect(overview.documentWidth).toBe(390)
  await page.screenshot({ path: info.outputPath("phone-whole-tree.png") })

  await page
    .getByRole("button", { name: "Detailed calls", exact: true })
    .click()
  await expect(scene).toHaveAttribute("data-call-view", "detail")
  await expect(timeline).toHaveValue("140")
  const detail = await readCamera(page)
  expect(detail.nodes).toBe(19)
  expect(
    detail.scrollWidth > detail.width + 1 ||
      detail.scrollHeight > detail.height + 1
  ).toBe(true)
  await expect
    .poll(async () =>
      scene.evaluate((port) => {
        const node = port.querySelector('[data-spatial-node="call-19"]')!
        const a = node.getBoundingClientRect(),
          b = port.getBoundingClientRect()
        return (
          a.left >= b.left - 1 &&
          a.right <= b.right + 1 &&
          a.top >= b.top - 1 &&
          a.bottom <= b.bottom + 1 &&
          a.width >= 132
        )
      })
    )
    .toBe(true)
  await page.screenshot({ path: info.outputPath("phone-detail.png") })
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(scene).toHaveAttribute("data-call-view", "overview")
  await expect(timeline).toHaveValue("140")
  await expect.poll(async () => (await readCamera(page)).hidden).toEqual([])
  expect(await readCamera(page)).toEqual(overview)
})

test("active branch keeps the causal dfs(1) and returned dfs(0) together through a normal-motion laptop/wide/phone resize and mode roundtrip", async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/coin-change")
  const scene = page.getByTestId("execution-tree-canvas")
  const slider = page.getByLabel("Timeline", { exact: true })
  await expect(scene).toHaveAttribute("data-call-view", "branch")
  await slider.fill("24")
  await expect(slider).toHaveValue("24")
  const branch = () =>
    scene.evaluate((port) => {
      const camera = port.getBoundingClientRect()
      const stage = document
        .querySelector('[data-testid="stage-scroll-region"]')!
        .getBoundingClientRect()
      const actual = (id: string) => {
        const n = port.querySelector<HTMLElement>(`[data-spatial-node="${id}"]`)
        if (!n) return undefined
        const r = n.getBoundingClientRect()
        return {
          visible:
            r.top >= Math.max(0, camera.top, stage.top) - 1 &&
            r.bottom <=
              Math.min(innerHeight, camera.bottom, stage.bottom) + 1 &&
            r.left >= Math.max(0, camera.left, stage.left) - 1 &&
            r.right <= Math.min(innerWidth, camera.right, stage.right) + 1,
          x: r.x,
          w: r.width,
          h: r.height,
          font: Number.parseFloat(
            getComputedStyle(n.querySelector(".notebook-call-argument")!)
              .fontSize
          ),
          label: n.getAttribute("aria-label"),
        }
      }
      return {
        focus: actual("call-6"),
        child: actual("call-7"),
        count: document
          .querySelector(".notebook-call-count")
          ?.getAttribute("aria-label"),
        edge: Boolean(port.querySelector('[data-edge-id="call-6->call-7"]')),
        viewW: innerWidth,
        viewH: innerHeight,
        documentW: document.documentElement.scrollWidth,
        documentH: document.documentElement.scrollHeight,
      }
    })
  async function check(width: number) {
    await expect
      .poll(async () => {
        const r = await branch()
        return r.focus?.visible && r.child?.visible
      })
      .toBe(true)
    const r = await branch()
    expect(r.count).toBe("Showing 7 of 7 calls")
    expect(r.edge).toBe(true)
    expect(r.focus!.label).toMatch(/dfs rem 1: Current/)
    expect(r.child!.label).toMatch(/dfs rem 0: Base case, return 0/)
    expect(Math.abs(r.child!.x - r.focus!.x)).toBeLessThanOrEqual(1)
    expect(r.focus!.w).toBeGreaterThanOrEqual(92)
    expect(r.focus!.font).toBeGreaterThanOrEqual(16)
    if (width === 2560)
      expect([r.focus!.w, r.focus!.h, r.focus!.font]).toEqual([210, 72, 24])
    expect(r.documentW).toBeLessThanOrEqual(r.viewW + 1)
    expect(r.documentH).toBeLessThanOrEqual(r.viewH + 1)
    await page.screenshot({
      path: info.outputPath(`active-branch-${width}-step25.png`),
    })
    return r
  }
  await check(1366)
  await page.setViewportSize({ width: 2560, height: 1440 })
  await expect.poll(async () => (await branch()).focus?.w).toBe(210)
  await check(2560)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect.poll(async () => (await branch()).focus?.font).toBe(16)
  const phone = await check(390)
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(scene).toHaveAttribute("data-call-view", "overview")
  await expect(scene.locator("[data-spatial-node]")).toHaveCount(7)
  await expect(slider).toHaveValue("24")
  await page
    .getByRole("button", { name: "Detailed calls", exact: true })
    .click()
  await expect(scene).toHaveAttribute("data-call-view", "detail")
  await expect(slider).toHaveValue("24")
  await page.getByRole("button", { name: "Active branch", exact: true }).click()
  await expect(scene).toHaveAttribute("data-call-view", "branch")
  await expect(slider).toHaveValue("24")
  const restored = await check(390)
  expect(restored.focus!.w).toBe(phone.focus!.w)
  expect(restored.focus!.font).toBe(phone.focus!.font)
})

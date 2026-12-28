import { expect, test, type Page } from "@playwright/test"

async function inspectCalls(page: Page) {
  return page.getByTestId("execution-tree-canvas").evaluate((scene) => {
    const port = scene.getBoundingClientRect()
    const drawing = scene
      .querySelector(".studio-spatial-drawing")!
      .getBoundingClientRect()
    const nodes = [
      ...scene.querySelectorAll<HTMLElement>("[data-spatial-node]"),
    ].map((node) => ({
      node,
      id: node.dataset.spatialNode,
      status: node.dataset.spatialStatus,
      rect: node.getBoundingClientRect(),
    }))
    const inside = (inner: DOMRect, outer: DOMRect) =>
      inner.left >= outer.left - 1 &&
      inner.right <= outer.right + 1 &&
      inner.top >= outer.top - 1 &&
      inner.bottom <= outer.bottom + 1
    const overlaps: string[] = []
    for (let i = 0; i < nodes.length; i++)
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i].rect,
          b = nodes[j].rect
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        )
          overlaps.push(`${nodes[i].id}/${nodes[j].id}`)
      }
    const labelClips = nodes.flatMap((node) =>
      [
        ...node.node.querySelectorAll<HTMLElement>(
          ".studio-call-heading,.studio-call-heading > *, .studio-call-state, .studio-call-result, .studio-call-result > *"
        ),
      ]
        .filter(
          (label) =>
            !inside(label.getBoundingClientRect(), node.rect) ||
            label.scrollWidth > label.clientWidth + 1
        )
        .map((label) => `${node.id} ${label.textContent}`)
    )
    const current = nodes.find((node) => node.status === "current")
    const root = nodes[0]
    return {
      count: nodes.length,
      nativeWidth: root.rect.width,
      width: scene.clientWidth,
      height: scene.clientHeight,
      drawingWidth: scene.scrollWidth,
      drawingHeight: scene.scrollHeight,
      documentWidth: document.documentElement.scrollWidth,
      overlaps,
      labelClips,
      outsideDrawing: nodes
        .filter((node) => !inside(node.rect, drawing))
        .map((node) => node.id),
      current: current?.id,
      currentVisible: current
        ? inside(current.rect, port) && current.rect.bottom <= innerHeight
        : false,
      rootVisible: inside(root.rect, port) && root.rect.bottom <= innerHeight,
      rootLabel: root.node.getAttribute("aria-label"),
    }
  })
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 390, height: 844 },
]) {
  for (const sample of [
    {
      preset: "Reuse Six",
      late: 140,
      final: 151,
      expected: 19,
      current: "call-19",
    },
    {
      preset: "Blocked Seven",
      late: 52,
      final: 61,
      expected: 9,
      current: "call-9",
    },
  ]) {
    test(`dense ${sample.preset} call tree at ${viewport.width}px`, async ({
      page,
    }, info) => {
      await page.setViewportSize(viewport)
      await page.emulateMedia({ reducedMotion: "reduce" })
      await page.goto("/lessons/coin-change")
      await expect(page.getByTestId("execution-tree-canvas")).toBeVisible()
      if (sample.preset === "Blocked Seven") {
        await page.getByRole("button", { name: "Open preset studio" }).click()
        const dialog = page.getByRole("dialog", { name: "Preset Studio" })
        await dialog.getByRole("button", { name: /Blocked Seven/i }).click()
        await dialog.getByRole("button", { name: /run preset/i }).click()
        await expect(dialog).toBeHidden()
      }
      const timeline = page.getByLabel("Timeline", { exact: true })
      await page.keyboard.press("End")
      await expect(timeline).toHaveValue(String(sample.final))
      for (let i = sample.final; i > sample.late; i--)
        await page
          .getByRole("button", { name: "Previous frame", exact: true })
          .click()
      await expect(timeline).toHaveValue(String(sample.late))
      await expect
        .poll(async () => (await inspectCalls(page)).currentVisible)
        .toBe(true)
      const late = await inspectCalls(page)
      expect(late.count).toBe(sample.expected)
      expect(late.current).toBe(sample.current)
      expect(late.nativeWidth).toBeGreaterThanOrEqual(132)
      expect(late.overlaps).toEqual([])
      expect(late.labelClips).toEqual([])
      expect(late.outsideDrawing).toEqual([])
      expect(late.documentWidth).toBeLessThanOrEqual(viewport.width + 1)
      if (viewport.width === 2560)
        expect(late.drawingWidth).toBeLessThanOrEqual(late.width + 1)
      await page.screenshot({ path: info.outputPath("late.png") })

      await page.keyboard.press("End")
      await expect(timeline).toHaveValue(String(sample.final))
      await expect
        .poll(async () => (await inspectCalls(page)).rootVisible)
        .toBe(true)
      const final = await inspectCalls(page)
      expect(final.count).toBe(sample.expected)
      expect(final.rootLabel).toMatch(/Returned, return/)
      expect(final.overlaps).toEqual([])
      expect(final.labelClips).toEqual([])
      expect(final.outsideDrawing).toEqual([])
      await page.screenshot({ path: info.outputPath("final.png") })
    })
  }
}

test("all graph nodes and their labels fit throughout the normal-motion B,C to C dequeue", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/lessons/graph-bfs")
  await expect(page.locator(".studio-spatial-scene")).toBeVisible()
  for (let i = 0; i < 11; i++)
    await page.getByRole("button", { name: "Next frame", exact: true }).click()
  const outside = () =>
    page.locator(".studio-spatial-scene").evaluate((scene) => {
      const port = scene.getBoundingClientRect()
      return [
        ...scene.querySelectorAll(
          "[data-spatial-node],.studio-spatial-label,.studio-spatial-token"
        ),
      ]
        .filter((node) => {
          const r = node.getBoundingClientRect()
          return (
            r.left < port.left - 1 ||
            r.right > port.right + 1 ||
            r.top < port.top - 1 ||
            r.bottom > port.bottom + 1
          )
        })
        .map((node) => node.getAttribute("aria-label") ?? node.textContent)
    })
  await expect.poll(outside).toEqual([])
  await page.getByRole("button", { name: "Next frame", exact: true }).click()
  for (let i = 0; i < 8; i++) {
    expect(await outside()).toEqual([])
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    )
  }
  await page.screenshot({ path: info.outputPath("dequeue.png") })
})

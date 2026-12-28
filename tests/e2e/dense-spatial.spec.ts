import { expect, test, type Page } from "@playwright/test"

async function inspectCalls(page: Page) {
  return page.getByTestId("execution-tree-canvas").evaluate((scene) => {
    const port = scene.getBoundingClientRect()
    const stage = document
      .querySelector('[data-testid="stage-scroll-region"]')!
      .getBoundingClientRect()
    const drawing = scene
      .querySelector(".studio-spatial-drawing")!
      .getBoundingClientRect()
    const nodes = [
      ...scene.querySelectorAll<HTMLElement>("[data-spatial-node]"),
    ].map((node) => ({
      node,
      id: node.dataset.spatialNode,
      status: node.dataset.spatialStatus,
      branch: node.dataset.callBranch,
      focus: node.dataset.callFocus === "true",
      rect: node.getBoundingClientRect(),
    }))
    const inside = (inner: DOMRect, outer: DOMRect) =>
      inner.left >= outer.left - 1 &&
      inner.right <= outer.right + 1 &&
      inner.top >= outer.top - 1 &&
      inner.bottom <= outer.bottom + 1
    const visible = (box: DOMRect) =>
      inside(box, port) &&
      box.top >= Math.max(0, stage.top) - 1 &&
      box.bottom <= Math.min(innerHeight, stage.bottom) + 1 &&
      box.left >= Math.max(0, stage.left) - 1 &&
      box.right <= Math.min(innerWidth, stage.right) + 1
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
        .filter((label) => {
          // Compact overview deliberately hides headings and result rows;
          // only physically rendered labels may claim space inside a face.
          if (!label.getClientRects().length) return false
          return (
            !inside(label.getBoundingClientRect(), node.rect) ||
            label.scrollWidth > label.clientWidth + 1
          )
        })
        .map((label) => `${node.id} ${label.textContent}`)
    )
    const current = nodes.find((node) => node.status === "current")
    const root = nodes[0]
    const focus = nodes.find((node) => node.focus)
    const edgeIds = [
      ...scene.querySelectorAll<SVGPathElement>("[data-edge-id]"),
    ].map((edge) => edge.dataset.edgeId!)
    const focusChildren = nodes.filter((node) =>
      edgeIds.includes(`${focus?.id}->${node.id}`)
    )
    return {
      count: nodes.length,
      view: scene.getAttribute("data-call-view"),
      ids: nodes.map((node) => node.id),
      edgeIds,
      shown: document
        .querySelector(".notebook-call-count")
        ?.getAttribute("aria-label"),
      focus: focus?.id,
      focusVisible: Boolean(focus && visible(focus.rect)),
      focusChildrenVisible: focusChildren.every((node) => visible(node.rect)),
      spineX: nodes
        .filter((node) => node.branch === "spine")
        .map((node) => node.rect.x),
      allVisible: nodes.every((node) => visible(node.rect)),
      allNamed: nodes.every((node) =>
        Boolean(
          node.node.getAttribute("aria-label") &&
          node.node.getAttribute("title")
        )
      ),
      minimumValueFont: Math.min(
        ...nodes.map((node) =>
          Number.parseFloat(
            getComputedStyle(node.node.querySelector(".studio-call-state")!)
              .fontSize
          )
        )
      ),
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
      currentVisible: current ? visible(current.rect) : false,
      rootVisible: visible(root.rect),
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
      const whole = page.getByRole("button", {
        name: "Whole tree",
        exact: true,
      })
      const detailed = page.getByRole("button", {
        name: "Detailed calls",
        exact: true,
      })
      const branch = page.getByRole("button", {
        name: "Active branch",
        exact: true,
      })
      await expect(branch).toHaveAttribute("aria-pressed", "true")
      await expect
        .poll(async () => (await inspectCalls(page)).focusVisible)
        .toBe(true)
      const activeBranch = await inspectCalls(page)
      expect(activeBranch.view).toBe("branch")
      expect(activeBranch.focus).toBe(sample.current)
      expect(activeBranch.count).toBeGreaterThan(0)
      expect(activeBranch.shown).toBe(
        `Showing ${activeBranch.count} of ${sample.expected} calls`
      )
      expect(
        activeBranch.spineX.every(
          (x) => Math.abs(x - activeBranch.spineX[0]) <= 1
        )
      ).toBe(true)
      expect(activeBranch.focusChildrenVisible).toBe(true)
      expect(activeBranch.nativeWidth).toBeGreaterThanOrEqual(92)
      expect(activeBranch.minimumValueFont).toBeGreaterThanOrEqual(16)
      if (viewport.width === 2560) {
        expect(activeBranch.nativeWidth).toBe(210)
        expect(activeBranch.minimumValueFont).toBe(24)
      }
      expect(activeBranch.overlaps).toEqual([])
      expect(activeBranch.labelClips).toEqual([])
      await page.screenshot({ path: info.outputPath("late-branch.png") })
      await whole.click()
      await expect(whole).toHaveAttribute("aria-pressed", "true")
      await expect
        .poll(async () => (await inspectCalls(page)).allVisible)
        .toBe(true)
      const overview = await inspectCalls(page)
      expect(overview.view).toBe("overview")
      expect(overview.count).toBe(sample.expected)
      expect(activeBranch.ids.every((id) => overview.ids.includes(id))).toBe(
        true
      )
      expect(
        activeBranch.edgeIds.every((id) => overview.edgeIds.includes(id))
      ).toBe(true)
      expect(overview.current).toBe(sample.current)
      expect(overview.currentVisible).toBe(true)
      expect(overview.allNamed).toBe(true)
      expect(overview.nativeWidth).toBeGreaterThanOrEqual(26)
      expect(overview.minimumValueFont).toBeGreaterThanOrEqual(12)
      expect(overview.overlaps).toEqual([])
      expect(overview.labelClips).toEqual([])
      expect(overview.outsideDrawing).toEqual([])
      expect(overview.drawingWidth).toBeLessThanOrEqual(overview.width + 1)
      expect(overview.drawingHeight).toBeLessThanOrEqual(overview.height + 1)
      expect(overview.documentWidth).toBeLessThanOrEqual(viewport.width + 1)
      await page.screenshot({ path: info.outputPath("late-overview.png") })

      await detailed.click()
      await expect(detailed).toHaveAttribute("aria-pressed", "true")
      await expect(timeline).toHaveValue(String(sample.late))
      await expect
        .poll(async () => (await inspectCalls(page)).currentVisible)
        .toBe(true)
      const late = await inspectCalls(page)
      expect(late.view).toBe("detail")
      expect(late.count).toBe(sample.expected)
      expect(late.current).toBe(sample.current)
      expect(late.nativeWidth).toBeGreaterThanOrEqual(132)
      expect(late.overlaps).toEqual([])
      expect(late.labelClips).toEqual([])
      expect(late.outsideDrawing).toEqual([])
      expect(late.documentWidth).toBeLessThanOrEqual(viewport.width + 1)
      if (viewport.width === 2560)
        expect(late.drawingWidth).toBeLessThanOrEqual(late.width + 1)
      await page.screenshot({ path: info.outputPath("late-detail.png") })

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
      await page.screenshot({ path: info.outputPath("final-detail.png") })

      await whole.click()
      await expect(whole).toHaveAttribute("aria-pressed", "true")
      await expect(timeline).toHaveValue(String(sample.final))
      await expect
        .poll(async () => (await inspectCalls(page)).allVisible)
        .toBe(true)
      const finalOverview = await inspectCalls(page)
      expect(finalOverview.count).toBe(sample.expected)
      expect(finalOverview.rootLabel).toBe(final.rootLabel)
      expect(finalOverview.overlaps).toEqual([])
      expect(finalOverview.labelClips).toEqual([])
      expect(finalOverview.drawingWidth).toBeLessThanOrEqual(
        finalOverview.width + 1
      )
      expect(finalOverview.drawingHeight).toBeLessThanOrEqual(
        finalOverview.height + 1
      )
      await page.screenshot({ path: info.outputPath("final-overview.png") })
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

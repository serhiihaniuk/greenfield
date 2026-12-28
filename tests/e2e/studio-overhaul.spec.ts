import { expect, test, type Page } from "@playwright/test"

const lessons = [
  { slug: "binary-search", step: 6, kind: "array" },
  { slug: "house-robber", step: 5, kind: "array" },
  { slug: "maximum-depth", step: 12, kind: "call-tree" },
  { slug: "coin-change", step: 15, kind: "call-tree" },
  { slug: "word-break", step: 9, kind: "sequence" },
  { slug: "tree-dfs-traversal", step: 22, kind: "tree" },
  { slug: "graph-bfs", step: 12, kind: "graph" },
  { slug: "rotting-oranges", step: 10, kind: "grid" },
  { slug: "heap-top-k", step: 9, kind: "tree" },
  { slug: "sliding-window-maximum", step: 12, kind: "array" },
] as const

async function goToStep(page: Page, slug: string, requested: number) {
  await page.goto("/lessons/" + slug)
  const slider = page.getByRole("slider", { name: "Timeline" })
  await expect(slider).toBeVisible()
  const step = Math.min(requested, Number(await slider.getAttribute("max")))
  await slider.fill(String(step))
  await expect(slider).toHaveValue(String(step))
}

async function sourceLineIsVisible(page: Page) {
  const active = page.locator(".studio-code-pane [aria-current=step]")
  await expect(active).toHaveCount(1)
  await expect
    .poll(async () =>
      active.evaluate((line) => {
        const pane = line.closest(".studio-code-pane")!
        const l = line.getBoundingClientRect()
        const p = pane.getBoundingClientRect()
        return (
          l.top >= p.top - 2 &&
          l.bottom <= p.bottom + 2 &&
          l.top >= -1 &&
          l.bottom <= window.innerHeight + 1 &&
          l.height > 8
        )
      })
    )
    .toBe(true)
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
]) {
  test(`all ten verified mechanism worlds occupy usable desktop space at ${viewport.width}px`, async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "reduce" })
    for (const lesson of lessons) {
      await test.step(lesson.slug, async () => {
        await goToStep(page, lesson.slug, lesson.step)
        const world = page.getByTestId("studio-world")
        await expect(
          world.locator(`[data-primitive-kind="${lesson.kind}"]`).first()
        ).toBeVisible()
        const bounds = await world.evaluate((box) => {
          const stage = box.closest('[data-testid="stage-scroll-region"]')!
          const w = box.getBoundingClientRect()
          const s = stage.getBoundingClientRect()
          const node = box.querySelector(
            ".studio-spatial-node,.studio-grid-cell,.mechanism-cell,.boundary-symbol"
          )
          const n = node?.getBoundingClientRect()
          const branch = box.querySelector('[data-call-view="branch"]')
          const callPort = branch?.getBoundingClientRect()
          const callNodes = branch
            ? Array.from(
                branch.querySelectorAll<HTMLElement>("[data-spatial-node]")
              ).map((call) => {
                const b = call.getBoundingClientRect()
                const label = call.querySelector(".notebook-call-argument")!
                return {
                  width: b.width,
                  height: b.height,
                  fontSize: parseFloat(getComputedStyle(label).fontSize),
                  visible:
                    b.left >= callPort!.left - 1 &&
                    b.right <= callPort!.right + 1 &&
                    b.top >= callPort!.top - 1 &&
                    b.bottom <= callPort!.bottom + 1,
                  described: Boolean(
                    call.getAttribute("aria-label") && call.title
                  ),
                  focus: call.dataset.callFocus === "true",
                }
              })
            : []
          return {
            viewportWidth: document.documentElement.scrollWidth,
            viewportHeight: document.documentElement.scrollHeight,
            worldWidth: w.width,
            worldHeight: w.height,
            stageWidth: s.width,
            stageHeight: s.height,
            nodeWidth: n?.width ?? 0,
            nodeHeight: n?.height ?? 0,
            callNodes,
            nodeVisible: n
              ? n.right > w.left &&
                n.left < w.right &&
                n.bottom > w.top &&
                n.top < w.bottom
              : true,
          }
        })
        expect(bounds.viewportWidth).toBe(viewport.width)
        expect(bounds.viewportHeight).toBeLessThanOrEqual(viewport.height + 1)
        expect(bounds.worldWidth).toBeGreaterThan(bounds.stageWidth * 0.63)
        expect(bounds.worldHeight).toBeGreaterThan(bounds.stageHeight * 0.34)
        if (lesson.kind === "call-tree") {
          // The default branch is deliberately compact, but its actual
          // focus remains large/readable and physically visible. All-call
          // history and native detail retain their independent full-run gates.
          expect(bounds.callNodes.length).toBeGreaterThan(0)
          const focused = bounds.callNodes.filter((call) => call.focus)
          expect(focused).toHaveLength(1)
          expect(focused[0].visible).toBe(true)
          for (const call of bounds.callNodes) {
            expect(call.width).toBeGreaterThanOrEqual(92)
            expect(call.height).toBeGreaterThanOrEqual(56)
            expect(call.fontSize).toBeGreaterThanOrEqual(16)
            expect(call.described).toBe(true)
          }
          await expect(
            page.getByRole("button", { name: "Active branch" })
          ).toHaveAttribute("aria-pressed", "true")
          await expect(
            page.getByRole("button", { name: "Whole tree" })
          ).toBeVisible()
          await expect(
            page.getByRole("button", { name: "Detailed calls" })
          ).toBeVisible()
          await expect(
            page.getByRole("group", { name: "Working memory summary" })
          ).toBeVisible()
        } else if (bounds.nodeWidth > 0) {
          expect(bounds.nodeWidth).toBeGreaterThanOrEqual(40)
          expect(bounds.nodeHeight).toBeGreaterThanOrEqual(36)
          if (lesson.kind === "array" || lesson.kind === "sequence")
            expect(bounds.nodeVisible).toBe(true)
        }
        // The real current line is the desktop execution label; the
        // standalone copy is deliberately hidden outside Focus/mobile.
        await expect(page.locator(".debug-toolbar")).toBeVisible()
        expect(
          (await page.locator(".debug-toolbar").boundingBox())!.height
        ).toBeLessThanOrEqual(52)
        await expect(page.locator(".field-titleband")).toHaveCount(0)
        const finder = page.getByRole("button", { name: "Find algorithm" })
        await expect(finder).toBeVisible()
        await expect(
          page.getByRole("heading", { level: 1 })
        ).toHaveAccessibleName((await finder.innerText()).trim())
        const instruction = page.locator("[data-active-source]")
        await expect(instruction).toBeHidden()
        await sourceLineIsVisible(page)
        const activeSource = page.locator(
          ".studio-code-pane [aria-current=step]"
        )
        expect(await activeSource.getAttribute("data-code-line")).toBe(
          await instruction.getAttribute("data-active-source")
        )
        await expect(activeSource.locator(".studio-code-text")).not.toBeEmpty()
        await expect(page.getByText(/Runtime failure/i)).toHaveCount(0)
      })
    }
  })
}

test("all ten lesson worlds and code are accessible on a phone without page overflow", async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  for (const lesson of lessons) {
    await test.step(lesson.slug, async () => {
      await goToStep(page, lesson.slug, lesson.step)
      await expect(
        page.getByRole("navigation", { name: "Curriculum" })
      ).toHaveCount(0)
      await expect(
        page.getByRole("button", { name: "Find algorithm" })
      ).toBeVisible()
      expect(
        (await page.locator(".debug-toolbar").boundingBox())!.height
      ).toBeLessThanOrEqual(52)
      await expect(page.locator("[data-active-source]")).toBeVisible()
      await expect(page.getByTestId("studio-world")).toBeVisible()
      await expect(
        page
          .getByTestId("studio-world")
          .locator(`[data-primitive-kind="${lesson.kind}"]`)
          .first()
      ).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(390)
      expect(
        await page.evaluate(() => document.documentElement.scrollHeight)
      ).toBeLessThanOrEqual(845)
      await page.getByRole("button", { name: "Code & state" }).click()
      await sourceLineIsVisible(page)
      await page.getByRole("button", { name: "Trace", exact: true }).click()
      await expect(page.getByTestId("studio-world")).toBeVisible()
      await expect(
        page.getByRole("button", { name: "Next frame", exact: true })
      ).toBeVisible()
    })
  }
})

test("focus, searchable algorithm switcher and speed preserve a verified trace", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await goToStep(page, "binary-search", 6)
  const slider = page.getByRole("slider", { name: "Timeline" })
  const before = await slider.inputValue()
  const world = page.getByTestId("studio-world")
  const initialWidth = (await world.boundingBox())!.width
  const finder = page.getByRole("button", { name: "Find algorithm" })
  const instruction = page.locator("[data-active-source]")
  await expect(
    page.getByRole("navigation", { name: "Curriculum" })
  ).toHaveCount(0)
  await expect(finder).toBeVisible()
  await expect(instruction).toBeHidden()
  await page.getByRole("button", { name: "Focus visualization" }).click()
  expect((await world.boundingBox())!.width).toBeGreaterThan(
    initialWidth * 1.25
  )
  await expect(instruction).toBeVisible()
  await expect(slider).toHaveValue(before)
  await page.getByRole("button", { name: "Exit focus mode" }).click()
  await sourceLineIsVisible(page)
  await expect(instruction).toBeHidden()
  await finder.click()
  const dialog = page.getByRole("dialog", { name: "Find algorithm" })
  const search = dialog.getByRole("combobox", { name: "Find algorithm" })
  await expect(
    dialog.getByRole("listbox", { name: "Algorithms" }).getByRole("option")
  ).toHaveCount(10)
  await expect(
    dialog.getByRole("option", { name: "Binary Search", exact: true })
  ).toHaveAttribute("aria-current", "page")
  await expect(
    dialog.getByText("Practice history", { exact: true })
  ).toHaveCount(0)
  await search.fill("does not exist")
  await expect(dialog.getByRole("status")).toContainText(
    "No matching algorithms"
  )
  await search.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(slider).toHaveValue(before)
  await finder.click()
  await search.fill("Word Break")
  await expect(dialog.getByRole("option")).toHaveCount(1)
  await search.press("Enter")
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/lessons\/word-break$/)
  await expect(slider).toHaveValue("0")
  await page.getByRole("combobox", { name: "Playback speed" }).click()
  await page.getByRole("option", { name: "2x", exact: true }).click()
  await expect(
    page.getByRole("combobox", { name: "Playback speed" })
  ).toContainText("2x")
  await page.reload()
  await expect(
    page.getByRole("combobox", { name: "Playback speed" })
  ).toContainText("2x")
})

test("phone jump controls reveal the co-primary stack and ordered output without changing frames", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: "reduce" })
  await goToStep(page, "tree-dfs-traversal", 22)
  const slider = page.getByRole("slider", { name: "Timeline" })
  await page
    .getByRole("button", { name: "Show Stack in visualization" })
    .click()
  await expect(
    page.getByRole("heading", { name: "DFS Stack", exact: true })
  ).toBeInViewport()
  await page
    .getByRole("button", { name: "Show Output in visualization" })
    .click()
  await expect(
    page.getByRole("heading", { name: "Preorder Output", exact: true })
  ).toBeInViewport()
  await expect(page.getByTestId("primitive-visit-order")).toContainText("12")
  await expect(slider).toHaveValue("22")
  await page.getByRole("button", { name: "Show Tree in visualization" }).click()
  await expect(
    page.getByRole("heading", { name: "Traversal Tree", exact: true })
  ).toBeInViewport()
})

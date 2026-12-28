import { expect, test, type Page } from "@playwright/test"

async function jump(page: Page, index: number) {
  const slider = page.getByLabel("Timeline", { exact: true })
  await slider.evaluate((node, value) => {
    const input = node as HTMLInputElement
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )!.set!.call(input, String(value))
    input.dispatchEvent(new Event("input", { bubbles: true }))
    input.dispatchEvent(new Event("change", { bubbles: true }))
  }, index)
  await expect(slider).toHaveValue(String(index))
  await expect(page.locator(".studio-step-label strong")).toHaveText(
    String(index + 1).padStart(2, "0")
  )
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  )
}

async function spatialGeometry(page: Page) {
  return page
    .locator(".studio-spatial-scene")
    .first()
    .evaluate((scene) => {
      const port = scene.getBoundingClientRect()
      const stage = document
        .querySelector('[data-testid="stage-scroll-region"]')!
        .getBoundingClientRect()
      const drawing = scene.querySelector(".studio-spatial-drawing")!
      const bounds = drawing.getBoundingClientRect()
      const nodes = [
        ...drawing.querySelectorAll<HTMLElement>("[data-spatial-node]"),
      ].map((node) => {
        const box = node.getBoundingClientRect()
        return {
          id: node.dataset.spatialNode!,
          status: node.dataset.spatialStatus,
          branch: node.dataset.callBranch,
          focus: node.dataset.callFocus === "true",
          font: Number.parseFloat(
            getComputedStyle(
              node.querySelector(".notebook-call-argument") ?? node
            ).fontSize
          ),
          x: box.x - bounds.x,
          y: box.y - bounds.y,
          w: box.width,
          h: box.height,
          visible:
            box.left >= Math.max(0, port.left, stage.left) - 1 &&
            box.right <= Math.min(innerWidth, port.right, stage.right) + 1 &&
            box.top >= Math.max(0, port.top, stage.top) - 1 &&
            box.bottom <= Math.min(innerHeight, port.bottom, stage.bottom) + 1,
        }
      })
      return {
        camera: [port.x, port.y, port.width, port.height],
        drawing: [bounds.width, bounds.height],
        viewBox: drawing.querySelector("svg")?.getAttribute("viewBox"),
        nodes,
        edgeCount: drawing.querySelectorAll("[data-edge-id]").length,
        edges: [
          ...drawing.querySelectorAll<SVGPathElement>("[data-edge-id]"),
        ].map((edge) => edge.dataset.edgeId!),
        shown: document
          .querySelector(".notebook-call-count")
          ?.getAttribute("aria-label"),
        body: [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ],
      }
    })
}

for (const viewport of [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 390, height: 844 },
]) {
  test(`spatial cameras and node coordinates stay anchored through full graph, heap and recursion traces at ${viewport.width}px`, async ({
    page,
  }, info) => {
    test.setTimeout(480_000)
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "reduce" })
    for (const lesson of [
      "graph-bfs",
      "heap-top-k",
      "coin-change",
      "tree-dfs-traversal",
      "maximum-depth",
    ]) {
      await page.goto(`/lessons/${lesson}`)
      await expect(page.locator(".studio-spatial-scene").first()).toBeVisible()
      const recursive = lesson === "coin-change" || lesson === "maximum-depth"
      const views = recursive ? ["branch", "overview", "detail"] : ["native"]
      const branchFrames = new Map<
        number,
        { ids: string[]; edges: string[]; shown: string | null | undefined }
      >()
      for (const view of views) {
        if (view === "branch") {
          await expect(
            page.getByRole("button", { name: "Active branch", exact: true })
          ).toHaveAttribute("aria-pressed", "true")
        } else if (view === "overview") {
          await page
            .getByRole("button", { name: "Whole tree", exact: true })
            .click()
          await expect(
            page.getByRole("button", { name: "Whole tree", exact: true })
          ).toHaveAttribute("aria-pressed", "true")
        } else if (view === "detail") {
          await page
            .getByRole("button", { name: "Detailed calls", exact: true })
            .click()
          await expect(
            page.getByTestId("execution-tree-canvas")
          ).toHaveAttribute("data-call-view", "detail")
        }
        // Let the first camera's ResizeObserver and source measurement settle.
        await page.waitForTimeout(100)
        const baseline = await spatialGeometry(page)
        const last = Number(
          await page.getByLabel("Timeline", { exact: true }).getAttribute("max")
        )
        const positions = new Map<string, number[]>()
        const seenNodes = new Set<string>()
        let previousSignature = ""
        let previousPositions = new Map<string, number[]>()
        let maxDrift = 0
        for (let index = 0; index <= last; index++) {
          if (index) await jump(page, index)
          const current = await spatialGeometry(page)
          const detail = `${lesson} ${view} frame ${index + 1}/${last + 1}`
          for (const [i, value] of [
            ...current.camera,
            ...current.drawing,
          ].entries()) {
            const drift = Math.abs(
              value - [...baseline.camera, ...baseline.drawing][i]
            )
            expect(
              drift,
              `${detail}: camera/drawing dimension ${i}`
            ).toBeLessThanOrEqual(1.1)
            maxDrift = Math.max(maxDrift, drift)
          }
          expect(current.viewBox, `${detail}: edge viewBox`).toBe(
            baseline.viewBox
          )
          const focus = current.nodes.find((node) => node.focus)
          const signature = JSON.stringify([
            focus?.id,
            current.nodes.map((node) => [node.id, node.branch]),
          ])
          for (const node of current.nodes) {
            seenNodes.add(node.id)
            const values = [node.x, node.y, node.w, node.h]
            // Every spine call keeps the same world-local slot for its depth.
            // A side call may deliberately become the new spine on a semantic
            // branch change; this is not a camera or renderer jump.
            const anchored = view !== "branch" || node.branch === "spine"
            if (anchored && !positions.has(node.id))
              positions.set(node.id, values)
            const fixed = anchored
              ? positions.get(node.id)
              : signature === previousSignature
                ? previousPositions.get(node.id)
                : undefined
            if (fixed)
              for (const [i, value] of values.entries()) {
                const drift = Math.abs(value - fixed[i])
                maxDrift = Math.max(maxDrift, drift)
                expect(
                  drift,
                  `${detail}: ${node.id} ${node.branch ?? "native"} geometry ${i}`
                ).toBeLessThanOrEqual(1.1)
              }
          }
          previousSignature = signature
          previousPositions = new Map(
            current.nodes.map((node) => [
              node.id,
              [node.x, node.y, node.w, node.h],
            ])
          )
          if (view === "branch") {
            expect(
              current.nodes.every(
                (node) => node.w >= 92 && node.h >= 56 && node.font >= 16
              ),
              `${detail}: native branch faces and arguments`
            ).toBe(true)
            if (viewport.width === 2560)
              expect(
                current.nodes.every(
                  (node) => node.w === 210 && node.h === 72 && node.font === 24
                ),
                `${detail}: wide native readability`
              ).toBe(true)
            if (current.nodes.length) {
              expect(
                focus?.visible,
                `${detail}: actual selected call physically visible`
              ).toBe(true)
              const spine = current.nodes.filter(
                (node) => node.branch === "spine"
              )
              expect(
                spine.every((node) => Math.abs(node.x - spine[0].x) <= 1),
                `${detail}: vertical ancestor spine`
              ).toBe(true)
              expect(current.body[0]).toBeLessThanOrEqual(viewport.width + 1)
              expect(current.body[1]).toBeLessThanOrEqual(viewport.height + 1)
              if (lesson === "coin-change" && index === 24) {
                expect(focus?.id).toBe("call-6")
                const causalChild = current.nodes.find(
                  (node) => node.id === "call-7"
                )
                expect(current.edges).toContain("call-6->call-7")
                expect(
                  causalChild?.visible,
                  `${detail}: causal returned dfs(0) visible together with dfs(1)`
                ).toBe(true)
                expect(Math.abs(causalChild!.x - focus!.x)).toBeLessThanOrEqual(
                  1
                )
                await page.screenshot({
                  path: info.outputPath("coin-branch-step25.png"),
                })
              }
            }
            branchFrames.set(index, {
              ids: current.nodes.map((node) => node.id),
              edges: current.edges,
              shown: current.shown,
            })
          } else if (view === "overview") {
            const branchFrame = branchFrames.get(index)!
            const allIds = new Set(current.nodes.map((node) => node.id))
            const allEdges = new Set(current.edges)
            expect(
              branchFrame.ids.every((id) => allIds.has(id)),
              `${detail}: branch shows only existing committed calls`
            ).toBe(true)
            expect(
              branchFrame.edges.every((id) => allEdges.has(id)),
              `${detail}: branch has no future edges`
            ).toBe(true)
            expect(
              branchFrame.shown,
              `${detail}: transparent visible/total call count`
            ).toBe(
              `Showing ${branchFrame.ids.length} of ${current.nodes.length} calls`
            )
          }
          const currentCall = current.nodes.find(
            (node) => node.status === "current"
          )
          if (currentCall)
            expect(
              currentCall.visible,
              `${detail}: active recursive call visible`
            ).toBe(true)
          if (view === "overview")
            expect(
              current.nodes.every((node) => node.visible),
              `${detail}: every visible call fits whole-tree overview`
            ).toBe(true)
          if (recursive)
            expect(
              current.edgeCount,
              `${detail}: no invisible future edge`
            ).toBe(Math.max(0, current.nodes.length - 1))
          if (lesson === "graph-bfs" && [25, 27].includes(index))
            await page.screenshot({
              path: info.outputPath(`bfs-step-${index + 1}.png`),
            })
        }
        await jump(page, 0)
        await expect
          .poll(async () => (await spatialGeometry(page)).nodes.length)
          .toBe(baseline.nodes.length)
        if (recursive)
          expect(baseline.nodes.length).toBeLessThan(seenNodes.size)
        console.log(
          `${viewport.width}px ${lesson} ${view}: ${last + 1} frames, max anchored drift ${maxDrift.toFixed(3)}px`
        )
      }
    }
  })
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  for (const view of ["branch", "overview", "detail"] as const) {
    test(`paused dense Coin Change ${view} has no duplicate faces or ongoing compositing movement (${reducedMotion})`, async ({
      page,
    }, info) => {
      await page.setViewportSize({ width: 1920, height: 1080 })
      await page.emulateMedia({ reducedMotion })
      await page.goto("/lessons/coin-change")
      await expect(page.getByTestId("execution-tree-canvas")).toBeVisible()
      await jump(page, 140)
      if (view === "overview")
        await page
          .getByRole("button", { name: "Whole tree", exact: true })
          .click()
      if (view === "detail")
        await page
          .getByRole("button", { name: "Detailed calls", exact: true })
          .click()
      await expect(page.getByTestId("execution-tree-canvas")).toHaveAttribute(
        "data-call-view",
        view
      )
      // Deliberately allow the one semantic edge/highlight transition to settle.
      await page.waitForTimeout(700)
      const observation = await page
        .getByTestId("execution-tree-canvas")
        .evaluate(async (scene) => {
          const drawing = scene.querySelector<HTMLElement>(
            ".studio-spatial-drawing"
          )!
          let resizeCallbacks = 0,
            mutations = 0,
            samples = 0
          const resize = new ResizeObserver(() => resizeCallbacks++)
          resize.observe(scene)
          resize.observe(drawing)
          const mutation = new MutationObserver(
            (entries) => (mutations += entries.length)
          )
          mutation.observe(drawing, {
            attributes: true,
            childList: true,
            characterData: true,
            subtree: true,
          })
          const rect = (element: Element) => {
            const box = element.getBoundingClientRect()
            const style = getComputedStyle(element)
            return [
              box.x,
              box.y,
              box.width,
              box.height,
              style.transform,
              style.opacity,
            ]
          }
          const snap = () => ({
            shell: rect(scene),
            drawing: rect(drawing),
            scrollLeft: scene.scrollLeft,
            scrollTop: scene.scrollTop,
            viewBox: drawing.querySelector("svg")!.getAttribute("viewBox"),
            nodes: [
              ...drawing.querySelectorAll<HTMLElement>("[data-spatial-node]"),
            ].map((node) => ({
              id: node.dataset.spatialNode,
              geometry: rect(node),
              labels: [
                ...node.querySelectorAll(
                  ".studio-call-heading,.studio-call-state,.studio-call-result>*"
                ),
              ].map((label) => [label.textContent, rect(label)]),
            })),
            edges: [
              ...drawing.querySelectorAll<SVGPathElement>("[data-edge-id]"),
            ].map((edge) => [
              edge.dataset.edgeId,
              edge.getAttribute("d"),
              getComputedStyle(edge).opacity,
              getComputedStyle(edge).strokeDashoffset,
            ]),
            runningAnimations: drawing
              .getAnimations({ subtree: true })
              .filter((animation) => animation.playState === "running").length,
          })
          const previous = snap(),
            snapshots = new Set([JSON.stringify(previous)])
          const start = performance.now()
          while (performance.now() - start < 4200) {
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() => resolve())
            )
            snapshots.add(JSON.stringify(snap()))
            samples++
          }
          mutation.disconnect()
          resize.disconnect()
          return {
            samples,
            resizeCallbacks,
            mutations,
            variants: snapshots.size,
            previous,
          }
        })
      expect(observation.samples).toBeGreaterThan(30)
      expect(observation.resizeCallbacks).toBeLessThanOrEqual(1)
      expect(observation.mutations).toBe(0)
      expect(observation.variants).toBe(1)
      expect(observation.previous.runningAnimations).toBe(0)
      if (view === "branch") {
        expect(observation.previous.nodes.length).toBeGreaterThan(0)
        expect(
          observation.previous.nodes.some((node) => node.id === "call-19")
        ).toBe(true)
        await expect(page.locator(".notebook-call-count")).toHaveAttribute(
          "aria-label",
          `Showing ${observation.previous.nodes.length} of 19 calls`
        )
      } else expect(observation.previous.nodes).toHaveLength(19)
      expect(
        new Set(observation.previous.nodes.map((node) => node.id)).size
      ).toBe(observation.previous.nodes.length)
      expect(
        new Set(observation.previous.edges.map((edge) => edge[0])).size
      ).toBe(observation.previous.nodes.length - 1)
      expect(
        observation.previous.nodes.every((node) => node.geometry[4] === "none")
      ).toBe(true)
      console.log(
        `paused ${view} ${reducedMotion}: ${observation.samples} RAF samples; ${observation.resizeCallbacks} ResizeObserver notifications; ${observation.mutations} DOM changes; ${observation.variants} unique geometry samples`
      )
      await page.screenshot({ path: info.outputPath("paused.png") })
      await jump(page, 0)
      expect(await page.locator('[data-spatial-node="call-19"]').count()).toBe(
        0
      )
    })
  }
}

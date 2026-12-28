import { expect, test, type Page } from "@playwright/test"

// Default headless Chromium hides its scrollbar gutters. Opt into the native
// classic-scrollbar path that reproduced the reported ~60Hz resize feedback.
// A calibration check is required; passing in overlay-only mode is not proof.
test.use({
  launchOptions: {
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    ignoreDefaultArgs: ["--hide-scrollbars"],
    args: [
      "--disable-overlay-scrollbar",
      "--disable-features=OverlayScrollbar,OverlayScrollbars,FluentOverlayScrollbar",
    ],
  },
})

interface IdleProbe {
  reset: () => void
  read: () => {
    renderers: number
    commits: number
    spatialResizeCallbacks: number
  }
}

async function installIdleProbe(page: Page) {
  // The actual production React renderer registers here before mounting.
  // Count whole-root commits, not just mutations observed in a screenshot.
  // The probe is browser-test-only and is never part of the production app.
  await page.addInitScript(() => {
    let renderers = 0
    let commits = 0
    let spatialResizeCallbacks = 0
    Object.defineProperty(window, "__REACT_DEVTOOLS_GLOBAL_HOOK__", {
      configurable: true,
      value: {
        supportsFiber: true,
        inject: () => ++renderers,
        onCommitFiberRoot: () => {
          commits += 1
        },
        onPostCommitFiberRoot: () => {},
        onCommitFiberUnmount: () => {},
        checkDCE: () => {},
      },
    })
    const NativeResizeObserver = window.ResizeObserver
    window.ResizeObserver = class extends NativeResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super((entries, observer) => {
          if (
            entries.some((entry) =>
              entry.target.matches(".studio-spatial-scene")
            )
          )
            spatialResizeCallbacks += 1
          callback(entries, observer)
        })
      }
    }
    Object.defineProperty(window, "__greenfieldIdleProbe", {
      value: {
        reset: () => {
          commits = 0
          spatialResizeCallbacks = 0
        },
        read: () => ({ renderers, commits, spatialResizeCallbacks }),
      },
    })
  })
}

async function verifyClassicScrollbar(page: Page) {
  const gutter = await page.evaluate(() => {
    const probe = document.createElement("div")
    Object.assign(probe.style, {
      width: "100px",
      height: "100px",
      overflow: "scroll",
      position: "fixed",
      left: "0",
      top: "-200px",
    })
    const child = document.createElement("div")
    child.style.width = "200px"
    child.style.height = "200px"
    probe.append(child)
    document.body.append(probe)
    const measured = [
      probe.offsetWidth - probe.clientWidth,
      probe.offsetHeight - probe.clientHeight,
    ]
    probe.remove()
    return measured
  })
  expect(
    gutter[0],
    "a real vertical classic scrollbar consumes space"
  ).toBeGreaterThan(1)
  expect(
    gutter[1],
    "a real horizontal classic scrollbar consumes space"
  ).toBeGreaterThan(1)
}

async function jump(page: Page, index: number) {
  const slider = page.getByLabel("Timeline", { exact: true })
  await slider.fill(String(index))
  await expect(slider).toHaveValue(String(index))
  await expect(page.getByRole("button", { name: "Play trace" })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // Let legitimate source/edge/stack transitions complete before requiring
  // a genuinely idle paused render; no screenshots interrupt the window.
  await page.waitForTimeout(1000)
}

async function selectDetailedCalls(page: Page) {
  const button = page.getByRole("button", {
    name: "Detailed calls",
    exact: true,
  })
  await button.click()
  await expect(button).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByTestId("execution-tree-canvas")).toHaveAttribute(
    "data-call-view",
    "detail"
  )
  await page.waitForTimeout(1000)
}

// The original four failures were caused by these *physical camera boxes*.
// A different shell changes the viewport coordinates needed to produce them.
// Recalibrate via real browser resizes, not CSS forced geometry or hidden bars.
async function calibrateCamera(
  page: Page,
  target: { width: number; height: number }
) {
  const scene = page.getByTestId("execution-tree-canvas")
  for (let attempt = 0; attempt < 8; attempt++) {
    const measured = await scene.evaluate((node) => {
      const box = node.getBoundingClientRect()
      return { width: box.width, height: box.height }
    })
    const delta = {
      width: Math.round(target.width - measured.width),
      height: Math.round(target.height - measured.height),
    }
    if (!delta.width && !delta.height) break
    const viewport = page.viewportSize()!
    await page.setViewportSize({
      width: viewport.width + delta.width,
      height: viewport.height + delta.height,
    })
    await page.waitForTimeout(150)
  }
  await page.waitForTimeout(1000)
  const box = await scene.boundingBox()
  expect(
    Math.abs(box!.width - target.width),
    "reproduce original camera width"
  ).toBeLessThanOrEqual(1)
  expect(
    Math.abs(box!.height - target.height),
    "reproduce original camera height"
  ).toBeLessThanOrEqual(1)
}

async function observeIdle(page: Page) {
  return page
    .locator(".studio-spatial-scene")
    .first()
    .evaluate(async (scene) => {
      const probe = (window as unknown as { __greenfieldIdleProbe: IdleProbe })
        .__greenfieldIdleProbe
      probe.reset()
      const snapshots = new Set<string>()
      const viewportSizes = new Set<string>()
      const nodePositions = new Set<string>()
      const observed = (element: Element) => {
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
      const world =
        scene.querySelector(".studio-spatial-drawing") ||
        scene.querySelector(".studio-grid-centering")!
      const snapshot = () => {
        const nodes = [
          ...world.querySelectorAll("[data-spatial-node], .studio-grid-cell"),
        ].map((node) => [
          node.getAttribute("data-spatial-node"),
          ...observed(node),
        ])
        const camera = [
          scene.clientWidth,
          scene.clientHeight,
          scene.scrollWidth,
          scene.scrollHeight,
          scene.scrollLeft,
          scene.scrollTop,
        ]
        viewportSizes.add(camera.join(","))
        nodePositions.add(JSON.stringify(nodes))
        snapshots.add(
          JSON.stringify({
            camera,
            shell: observed(scene),
            drawing: observed(world),
            nodes,
            edgeViewBox: world.querySelector("svg")?.getAttribute("viewBox"),
          })
        )
      }
      snapshot()
      const frames = 90
      for (let index = 0; index < frames; index++) {
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve())
        )
        snapshot()
      }
      return {
        ...probe.read(),
        frames,
        geometryVariants: snapshots.size,
        viewportVariants: [...viewportSizes],
        nodePositionVariants: nodePositions.size,
        firstGeometry: [...snapshots][0],
        lastGeometry: [...snapshots].at(-1),
        runningAnimations: world
          .getAnimations({ subtree: true })
          .filter((animation) => animation.playState === "running").length,
        viewport: [scene.clientWidth, scene.clientHeight],
        actualScroll: [scene.scrollWidth, scene.scrollHeight],
        dpr: devicePixelRatio,
      }
    })
}

function assertIdle(result: Awaited<ReturnType<typeof observeIdle>>) {
  expect(result.renderers).toBeGreaterThan(0)
  expect(result.geometryVariants, "no oscillating camera/world geometry").toBe(
    1
  )
  expect(result.nodePositionVariants, "no drifting node geometry").toBe(1)
  expect(
    result.viewportVariants,
    "classic scrollbar state is stable"
  ).toHaveLength(1)
  expect(result.spatialResizeCallbacks, "no ongoing observer feedback").toBe(0)
  expect(result.commits, "no React commit loop in a paused run").toBe(0)
  expect(result.runningAnimations).toBe(0)
}

const reproduced = [
  {
    width: 2600,
    height: 1200,
    camera: { width: 1531, height: 751 },
    dpr: 1,
    step: 140,
    reducedMotion: "no-preference",
    liveResize: false,
  },
  {
    width: 2321,
    height: 1212,
    camera: { width: 1252, height: 763 },
    dpr: 1,
    step: 140,
    reducedMotion: "reduce",
    liveResize: true,
  },
  {
    width: 2370,
    height: 1124,
    camera: { width: 1301, height: 675 },
    dpr: 1.25,
    step: 4,
    reducedMotion: "no-preference",
    liveResize: false,
  },
  {
    width: 2370,
    height: 1200,
    camera: { width: 1301, height: 751 },
    dpr: 1.25,
    step: 4,
    reducedMotion: "reduce",
    liveResize: true,
  },
] as const

for (const fixture of reproduced) {
  test.describe(`classic camera ${fixture.width}×${fixture.height} at DPR ${fixture.dpr}`, () => {
    test.use({ deviceScaleFactor: fixture.dpr })
    test(`reproduced paused Coin Change step ${fixture.step + 1} stays completely idle`, async ({
      page,
    }, info) => {
      await installIdleProbe(page)
      await page.emulateMedia({ reducedMotion: fixture.reducedMotion })
      const target = { width: fixture.width, height: fixture.height }
      await page.setViewportSize(
        fixture.liveResize ? { width: 1920, height: 1080 } : target
      )
      await page.goto("/lessons/coin-change")
      await verifyClassicScrollbar(page)
      await expect(
        page.getByRole("button", { name: "Active branch", exact: true })
      ).toHaveAttribute("aria-pressed", "true")
      await jump(page, fixture.step)
      await selectDetailedCalls(page)
      if (fixture.liveResize) {
        await page.setViewportSize(target)
        await page.waitForTimeout(1000)
      }
      await calibrateCamera(page, fixture.camera)
      const result = await observeIdle(page)
      await info.attach("idle measurements", {
        body: JSON.stringify(result, null, 2),
        contentType: "application/json",
      })
      console.log(
        `${fixture.width}×${fixture.height}, DPR${fixture.dpr}, step${fixture.step + 1}: ${result.frames} RAF, ${result.geometryVariants} geometry states, ${result.commits} React commits, ${result.spatialResizeCallbacks} spatial RO callbacks`
      )
      expect(result.dpr).toBeCloseTo(fixture.dpr, 2)
      assertIdle(result)
      // These cases have enough real native-pixel space. No permanent bars
      // or artificially padded camera may "fix" the oscillation by hiding it.
      expect(result.actualScroll[0]).toBeLessThanOrEqual(result.viewport[0] + 1)
      expect(result.actualScroll[1]).toBeLessThanOrEqual(result.viewport[1] + 1)
      await page
        .getByRole("button", { name: "Whole tree", exact: true })
        .click()
      await expect(page.getByTestId("execution-tree-canvas")).toHaveAttribute(
        "data-call-view",
        "overview"
      )
      await expect(page.getByLabel("Timeline", { exact: true })).toHaveValue(
        String(fixture.step)
      )
      await page.waitForTimeout(1000)
      const overview = await observeIdle(page)
      assertIdle(overview)
      expect(overview.actualScroll[0]).toBeLessThanOrEqual(
        overview.viewport[0] + 1
      )
      expect(overview.actualScroll[1]).toBeLessThanOrEqual(
        overview.viewport[1] + 1
      )
      await page
        .getByRole("button", { name: "Active branch", exact: true })
        .click()
      await expect(page.getByTestId("execution-tree-canvas")).toHaveAttribute(
        "data-call-view",
        "branch"
      )
      await expect(page.getByLabel("Timeline", { exact: true })).toHaveValue(
        String(fixture.step)
      )
      await page.waitForTimeout(1000)
      assertIdle(await observeIdle(page))
    })
  })
}

test("genuinely dense Coin Change keeps its intentional classic scrolling plus idle stability", async ({
  page,
}) => {
  await installIdleProbe(page)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto("/lessons/coin-change")
  await verifyClassicScrollbar(page)
  await jump(page, 140)
  const branch = await observeIdle(page)
  assertIdle(branch)
  await page.getByRole("button", { name: "Whole tree", exact: true }).click()
  await expect(page.getByTestId("execution-tree-canvas")).toHaveAttribute(
    "data-call-view",
    "overview"
  )
  await page.waitForTimeout(1000)
  const overview = await observeIdle(page)
  assertIdle(overview)
  expect(overview.actualScroll[0]).toBeLessThanOrEqual(overview.viewport[0] + 1)
  expect(overview.actualScroll[1]).toBeLessThanOrEqual(overview.viewport[1] + 1)
  await selectDetailedCalls(page)
  const before = await observeIdle(page)
  assertIdle(before)
  expect(
    before.actualScroll.some(
      (extent, index) => extent > before.viewport[index] + 1
    )
  ).toBe(true)
  const scene = page.getByTestId("execution-tree-canvas")
  const reached = await scene.evaluate((node) => {
    node.scrollTo({ left: 0, top: 0, behavior: "instant" })
    node.scrollTo({
      left: node.scrollWidth,
      top: node.scrollHeight,
      behavior: "instant",
    })
    return node.scrollLeft > 0 || node.scrollTop > 0
  })
  expect(reached).toBe(true)
  await page.waitForTimeout(300)
  assertIdle(await observeIdle(page))
  await expect(page.getByLabel("Timeline", { exact: true })).toHaveValue("140")
})

test("classic fractional CSS zoom remains idle in all structural mechanism families", async ({
  page,
}) => {
  test.setTimeout(60_000)
  await installIdleProbe(page)
  await page.setViewportSize({ width: 1537, height: 865 })
  for (const [slug, step] of [
    ["graph-bfs", 25],
    ["tree-dfs-traversal", 22],
    ["maximum-depth", 20],
    ["heap-top-k", 12],
    ["rotting-oranges", 10],
  ] as const) {
    await page.goto("/lessons/" + slug)
    await verifyClassicScrollbar(page)
    // CSS zoom is a deliberate fractional-box stress test, in addition to
    // the real deviceScaleFactor cases above (not a claim of native zoom).
    await page.evaluate(() => {
      document.documentElement.style.zoom = "1.1"
    })
    await jump(page, step)
    assertIdle(await observeIdle(page))
    if (slug === "maximum-depth") {
      await page
        .getByRole("button", { name: "Whole tree", exact: true })
        .click()
      await page.waitForTimeout(1000)
      assertIdle(await observeIdle(page))
      await selectDetailedCalls(page)
      assertIdle(await observeIdle(page))
    }
  }
})

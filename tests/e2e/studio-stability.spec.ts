import { expect, test, type Page } from "@playwright/test"
import { binarySearchPresets } from "../../content/lessons/binary-search/presets"
import { coinChangePresets } from "../../content/lessons/coin-change/presets"
import { graphBfsPresets } from "../../content/lessons/graph-bfs/presets"
import { heapTopKPresets } from "../../content/lessons/heap-top-k/presets"
import { houseRobberPresets } from "../../content/lessons/house-robber/presets"
import { maximumDepthPresets } from "../../content/lessons/maximum-depth/presets"
import { rottingOrangesPresets } from "../../content/lessons/rotting-oranges/presets"
import { slidingWindowMaximumPresets } from "../../content/lessons/sliding-window-maximum/presets"
import { treeDfsTraversalPresets } from "../../content/lessons/tree-dfs-traversal/presets"
import { wordBreakPresets } from "../../content/lessons/word-break/presets"
import {
  applyCustomInput,
  closeCustomInput,
  selectFooterOption,
  timelineSlider,
} from "./helpers/player"

const cases = [
  {
    slug: "binary-search",
    presets: binarySearchPresets,
    custom: { nums: [10, 20, 30, 42], target: 42 },
  },
  {
    slug: "house-robber",
    presets: houseRobberPresets,
    custom: { nums: [21, 1, 34, 9] },
  },
  {
    slug: "maximum-depth",
    presets: maximumDepthPresets,
    custom: { values: [41, 19, 63, 88, null, 3] },
  },
  {
    slug: "coin-change",
    presets: coinChangePresets,
    custom: { coins: [5, 11], amount: 22 },
  },
  {
    slug: "word-break",
    presets: wordBreakPresets,
    custom: {
      s: "pineapple",
      wordDict: ["pine", "apple", "pineapple"],
    },
  },
  {
    slug: "tree-dfs-traversal",
    presets: treeDfsTraversalPresets,
    custom: { values: [21, 13, 34, null, 18] },
  },
  {
    slug: "graph-bfs",
    presets: graphBfsPresets,
    custom: {
      nodes: [
        { id: "S", x: 88, y: 140 },
        { id: "A", x: 220, y: 92 },
        { id: "ZQ", x: 352, y: 140 },
      ],
      edges: [
        { sourceId: "S", targetId: "A" },
        { sourceId: "A", targetId: "ZQ" },
      ],
      startId: "S",
      targetId: "ZQ",
    },
  },
  {
    slug: "rotting-oranges",
    presets: rottingOrangesPresets,
    custom: {
      grid: [
        [2, 1, 0, 1],
        [1, 1, 0, 2],
      ],
    },
  },
  {
    slug: "heap-top-k",
    presets: heapTopKPresets,
    custom: { nums: [17, 3, 25, 1, 42], k: 3 },
  },
  {
    slug: "sliding-window-maximum",
    presets: slidingWindowMaximumPresets,
    custom: { nums: [14, 2, 26, 4], k: 2 },
  },
] as const

// Every row is a viewport-owned layout region, not a changing semantic cell.
// Spatial drawing x/y may pan intentionally to reveal current nodes; we still
// assert fixed drawing capacity and independently check world-local coordinates
// in spatial-stability.spec.ts. Native scroll offsets inside any worklist/code
// are intentionally excluded: the viewport of each scrollport is invariant.
const anchors = [
  ".lab-header",
  ".debug-toolbar",
  ".lab-workspace",
  ".studio-case",
  ".studio-stage-scroll",
  ".studio-world",
  ".studio-world > section",
  ".studio-world > section > [data-primitive-body]",
  ".studio-before",
  ".studio-after",
  ".studio-side",
  ".studio-secondary",
  ".studio-secondary > section:first-child",
  ".studio-secondary > section:nth-child(2)",
  ".studio-side > section",
  ".field-call-tools",
  ".studio-world .studio-spatial-scene",
  ".studio-world .studio-spatial-drawing",
  ".studio-world [data-track-kind=array]",
  ".studio-world .boundary-ruler",
  ".studio-world .boundary-observation",
  ".studio-state-bench",
  ".studio-frame-delta",
  ".studio-scene-foot",
  ".field-memory",
  ".studio-mobile-jumps",
  ".studio-inspector",
  ".field-reading-tools",
  ".studio-inspector-step",
  ".studio-inspector-invariant",
  ".studio-inspector-source",
  ".studio-code-pane",
  ".studio-inspector-state",
  ".studio-adjacent-steps",
  ".debug-history",
  ".lab-mobile-caption",
  ".lab-footer",
  ".studio-scrub-row",
  ".lab-transport",
] as const

async function ready(page: Page) {
  await expect(timelineSlider(page)).toBeVisible()
  await expect(page.getByText(/Runtime failure/i)).toHaveCount(0)
  await expect(
    page
      .getByTestId("studio-world")
      .locator("[data-primitive-role=primary]")
      .first()
  ).toBeVisible()
  await expect(timelineSlider(page)).toHaveValue("0")
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
  })
}

async function sweep(
  page: Page,
  mode: "trace" | "source" | "context" | "state" | "memory",
  reverse = false
) {
  return page.evaluate(
    async ({ selectors, mode, reverse }) => {
      const input = document.querySelector<HTMLInputElement>(
        'input[aria-label="Timeline"]'
      )!
      const count = Number(input.max) + 1
      const action = document.querySelector<HTMLButtonElement>(
        `button[aria-label="${reverse ? "Previous" : "Next"} frame"]`
      )!
      const localSettle = () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
      const positions = new Map<
        string,
        {
          min: number[]
          max: number[]
          first: number
          last: number
          count: number
        }
      >()
      const missing: string[] = []
      const errors: string[] = []
      const frameIds = new Set<string>()
      const required = [
        ".lab-header",
        ".debug-toolbar",
        ".lab-workspace",
        ".lab-footer",
        ".studio-scrub-row",
        ".lab-transport",
        ...(mode === "trace" || mode === "memory"
          ? [
              ".studio-case",
              ".studio-world",
              ".studio-stage-scroll",
              ...(innerWidth <= 800
                ? [".field-instruction"]
                : [".studio-inspector-source", ".studio-code-pane"]),
            ]
          : mode === "context"
            ? [".studio-secondary"]
            : mode === "source"
              ? [
                  ".studio-inspector",
                  ".studio-inspector-source",
                  ".studio-code-pane",
                ]
              : [".studio-inspector", ".studio-inspector-state"]),
        ...(mode === "memory" ? [".studio-secondary", ".field-memory"] : []),
      ]
      const maxViewport = { width: 0, height: 0 }
      for (let i = 0; i < count; i++) {
        if (i > 0) action.click()
        await localSettle()
        const expectedIndex = reverse ? count - 1 - i : i
        if (Number(input.value) !== expectedIndex)
          errors.push(`Expected frame ${expectedIndex}, got ${input.value}`)
        const headline = document.querySelector(
          ".studio-inspector-step [data-frame-id]"
        )
        const frameId = headline?.getAttribute("data-frame-id")
        if (!frameId)
          errors.push(`No inspector frame for step ${expectedIndex}`)
        else frameIds.add(frameId)
        const instruction = document.querySelector<HTMLElement>(
          ".field-instruction [data-active-source]"
        )
        const activeLine = document.querySelector<HTMLElement>(
          ".studio-code-pane [aria-current=step]"
        )
        // The new pinned instruction and the verified source listing must
        // still describe the identical active instruction, including when a
        // reader switches to the State/context pane.
        if (!instruction?.dataset.activeSource || !activeLine)
          errors.push(`Missing active source at step ${expectedIndex}`)
        else {
          const lineId = instruction.dataset.activeSource
          const inspectorId = document
            .querySelector(".studio-inspector-line")
            ?.textContent?.trim()
          const listingId = activeLine.dataset.codeLine
          const sourceText = activeLine
            .querySelector(".studio-code-text")
            ?.textContent?.trim()
          if (
            inspectorId !== lineId ||
            listingId !== lineId ||
            sourceText !== instruction.textContent?.trim()
          )
            errors.push(
              `Source/step disagreement at step ${expectedIndex}: ${lineId} vs ${inspectorId} vs ${listingId}`
            )
        }
        const toolbar = document
          .querySelector(".debug-toolbar")
          ?.getBoundingClientRect()
        if (!toolbar || toolbar.height > 52)
          errors.push(`Merged toolbar exceeds 52px at step ${expectedIndex}`)
        // In ordinary desktop Explain, the visible source listing is the
        // current execution marker. The standalone strip is reserved for
        // phone Trace/Focus, so it must not allocate redundant desktop height.
        if (innerWidth > 800 && (mode === "trace" || mode === "memory")) {
          const box = activeLine?.getBoundingClientRect()
          const port = activeLine
            ?.closest(".studio-code-pane")
            ?.getBoundingClientRect()
          if (
            !box ||
            !port ||
            !box.height ||
            box.top < port.top - 2 ||
            box.bottom > port.bottom + 2 ||
            box.top < -1 ||
            box.bottom > innerHeight + 1
          )
            errors.push(`Current source row clipped at step ${expectedIndex}`)
        }
        for (const selector of required) {
          const box = document.querySelector(selector)?.getBoundingClientRect()
          if (!box || box.width <= 0 || box.height <= 0)
            errors.push(
              `Required ${mode} region absent at step ${expectedIndex}: ${selector}`
            )
        }
        maxViewport.width = Math.max(
          maxViewport.width,
          document.documentElement.scrollWidth
        )
        maxViewport.height = Math.max(
          maxViewport.height,
          document.documentElement.scrollHeight
        )
        for (const selector of selectors) {
          const element = document.querySelector(selector)
          const box = element?.getBoundingClientRect()
          if (!box || box.width <= 0 || box.height <= 0) continue
          let boxX = box.x,
            boxY = box.y
          // Inside a user-scrollable stage or inspector, compare the region in
          // CONTENT coordinates; a purposeful scroll does not change layout.
          // Do not compensate scrollport itself or app-shell geometry.
          let parent = element?.parentElement
          while (parent && parent !== document.body) {
            if (
              parent.matches(
                ".studio-stage-scroll,.studio-world,.studio-inspector,.studio-companion,.studio-secondary"
              )
            ) {
              boxX += parent.scrollLeft
              boxY += parent.scrollTop
            }
            parent = parent.parentElement
          }
          const current = selector.endsWith(".studio-spatial-drawing")
            ? [box.width, box.height]
            : [boxX, boxY, box.width, box.height]
          let stats = positions.get(selector)
          if (!stats) {
            stats = {
              min: current.slice(),
              max: current.slice(),
              first: i,
              last: i,
              count: 0,
            }
            positions.set(selector, stats)
          }
          current.forEach((value, dimension) => {
            stats!.min[dimension] = Math.min(stats!.min[dimension], value)
            stats!.max[dimension] = Math.max(stats!.max[dimension], value)
          })
          stats.last = i
          stats.count++
        }
      }
      if (frameIds.size !== count)
        errors.push(
          `Saw ${frameIds.size} distinct execution frame IDs for ${count} timeline steps`
        )
      const drift: Record<string, number[]> = {}
      for (const [selector, stats] of positions) {
        // If a semantic view belongs to this run, it owns a permanent slot.
        if (stats.count !== count)
          missing.push(`${selector}: ${stats.count}/${count} visible frames`)
        drift[selector] = stats.max.map(
          (value, d) => Math.round((value - stats.min[d]) * 100) / 100
        )
      }
      return { mode, count, drift, missing, errors, maxViewport }
    },
    { selectors: anchors, mode, reverse }
  )
}

function check(
  result: Awaited<ReturnType<typeof sweep>>,
  label: string,
  window: { width: number; height: number }
) {
  expect.soft(result.errors, label + " exact step synchronization").toEqual([])
  expect.soft(result.missing, label + " no disappearing geometry").toEqual([])
  const shifted = Object.fromEntries(
    Object.entries(result.drift).filter(([, values]) =>
      values.some((value) => value > 1.5)
    )
  )
  expect.soft(shifted, label + " maximum shell drift (CSS pixels)").toEqual({})
  expect
    .soft(result.maxViewport.width, label + " page width")
    .toBeLessThanOrEqual(window.width + 1)
  expect
    .soft(result.maxViewport.height, label + " page height")
    .toBeLessThanOrEqual(window.height + 1)
}

const viewports = [
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 390, height: 844 },
]

for (const viewport of viewports) {
  for (const entry of cases) {
    test(`stable verified run geometry: ${entry.slug} @ ${viewport.width}`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(200_000)
      await page.setViewportSize(viewport)
      await page.emulateMedia({ reducedMotion: "reduce" })
      await page.goto("/lessons/" + entry.slug)
      const reports: unknown[] = []
      for (const [index, preset] of [
        ...entry.presets,
        { label: "Custom" },
      ].entries()) {
        await test.step(preset.label, async () => {
          if (index === entry.presets.length) {
            await applyCustomInput(page, JSON.stringify(entry.custom))
            await expect(page.getByText(/Runtime failure/i)).toHaveCount(0)
            await closeCustomInput(page)
          } else if (index > 0) {
            await selectFooterOption(page, "Preset", preset.label)
          }
          await ready(page)
          const report = await sweep(page, "trace")
          reports.push({ scenario: preset.label, ...report })
          check(report, preset.label + " trace", viewport)
          // Explicit reading tabs and disclosed working memory must retain
          // the same full-run stability contract; no silently omitted state
          // coverage just because it is not shown in the default notebook.
          const slider = timelineSlider(page)
          const rewind = async () => {
            await slider.fill("0")
            await expect(slider).toHaveValue("0")
          }
          const end = async () => {
            await slider.fill(String(report.count - 1))
            await expect(slider).toHaveValue(String(report.count - 1))
          }
          const memoryDisclosure = page.getByRole("button", {
            name: "Working memory",
            exact: true,
          })
          if (viewport.width > 390 && (await memoryDisclosure.isVisible())) {
            await memoryDisclosure.click()
            await end()
            const memory = await sweep(page, "memory", true)
            reports.push({ scenario: preset.label, ...memory })
            check(memory, preset.label + " working memory", viewport)
            await page
              .getByRole("button", { name: "Hide working memory" })
              .click()
          }
          if (viewport.width === 390) {
            await page.getByRole("button", { name: "Code & state" }).click()
            await end()
            const code = await sweep(page, "source", true)
            reports.push({ scenario: preset.label, ...code })
            check(code, preset.label + " source", viewport)
          }
          const stateTab = page.getByRole("button", {
            name: "State",
            exact: true,
          })
          if (await stateTab.isVisible()) {
            await stateTab.click()
            await rewind()
            const state = await sweep(page, "state")
            reports.push({ scenario: preset.label, ...state })
            check(state, preset.label + " state", viewport)
            await page
              .getByRole("button", { name: "Explain", exact: true })
              .click()
          }
          if (viewport.width === 390) {
            const contextTab = page.getByRole("button", {
              name: "Context",
              exact: true,
            })
            if (await contextTab.count()) {
              await contextTab.click()
              await rewind()
              const context = await sweep(page, "context")
              reports.push({ scenario: preset.label, ...context })
              check(context, preset.label + " context", viewport)
            }
            await page
              .getByRole("button", { name: "Trace", exact: true })
              .click()
          }
          // Slider jumps and a backwards step still operate on identical run.
          const middle = Math.floor((report.count - 1) / 2)
          if (report.count > 1) {
            await slider.fill(String(Math.max(1, middle)))
            await expect(slider).toHaveValue(String(Math.max(1, middle)))
            await page
              .getByRole("button", { name: "Previous frame", exact: true })
              .click()
            await expect(slider).toHaveValue(String(Math.max(1, middle) - 1))
            await slider.fill(String(report.count - 1))
            await expect(slider).toHaveValue(String(report.count - 1))
          }
        })
      }
      await testInfo.attach("geometry", {
        body: JSON.stringify(reports, null, 2),
        contentType: "application/json",
      })
    })
  }
}

// Real timed playback (no fake clock) with normal motion. Sample every frame
// and all frames between them; the camera and companion dock cannot breathe
// along with narration or changing queue membership.
test("autoplay and pause hold the stage/transport anchors under normal motion", async ({
  page,
}) => {
  test.setTimeout(65_000)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.goto("/lessons/graph-bfs")
  await ready(page)
  await selectFooterOption(page, "Playback speed", "2x")
  await page.getByRole("button", { name: "Play trace" }).click()
  const sampled = await page.evaluate(async () => {
    const slider = document.querySelector<HTMLInputElement>(
      'input[aria-label="Timeline"]'
    )!
    const selectors = [
      ".studio-world",
      ".studio-after",
      ".studio-spatial-scene",
      ".studio-inspector-source",
      ".debug-toolbar",
      ".studio-inspector-step",
      ".lab-footer",
    ]
    const ranges = Object.fromEntries(
      selectors.map((s) => [
        s,
        {
          min: [Infinity, Infinity, Infinity, Infinity],
          max: [-Infinity, -Infinity, -Infinity, -Infinity],
        },
      ])
    )
    const seen = new Set<number>()
    const start = performance.now()
    const sample = () => {
      seen.add(Number(slider.value))
      for (const selector of selectors) {
        const r = document.querySelector(selector)!.getBoundingClientRect()
        ;[r.x, r.y, r.width, r.height].forEach((value, i) => {
          ranges[selector].min[i] = Math.min(ranges[selector].min[i], value)
          ranges[selector].max[i] = Math.max(ranges[selector].max[i], value)
        })
      }
    }
    while (
      Number(slider.value) < Number(slider.max) &&
      performance.now() - start < 35_000
    ) {
      await new Promise<void>((r) =>
        requestAnimationFrame(() => {
          sample()
          r()
        })
      )
    }
    const ended = Number(slider.value) === Number(slider.max)
    return {
      ended,
      seen: seen.size,
      expected: Number(slider.max) + 1,
      drift: Object.fromEntries(
        selectors.map((s) => [
          s,
          ranges[s].max.map((v, i) => v - ranges[s].min[i]),
        ])
      ),
    }
  })
  expect(sampled.ended).toBe(true)
  expect(sampled.seen).toBeGreaterThanOrEqual(sampled.expected - 1)
  expect(
    Object.fromEntries(
      Object.entries(sampled.drift).filter(([, v]) => v.some((x) => x > 1.5))
    )
  ).toEqual({})
})

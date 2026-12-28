import { describe, expect, it } from "vitest"
import {
  buildGraphSpacing,
  fitGraphPoints,
  fitSpatialPoints,
  spatialNodeSize,
} from "./spatial-fit"
import { layoutTree } from "./tree-layout"

const nodes = layoutTree(
  [
    { id: "r" },
    { id: "l", parentId: "r", childSide: "left" },
    { id: "rr", parentId: "r", childSide: "right" },
    { id: "ll", parentId: "l", childSide: "left" },
    { id: "lr", parentId: "l", childSide: "right" },
    { id: "rl", parentId: "rr", childSide: "left" },
  ],
  { levelHeight: 112, siblingWidth: 88 }
).nodes

describe("spatial diagram fitting", () => {
  it("uses the available scene dimensions without scaling DOM labels", () => {
    const compact = fitSpatialPoints(
      nodes,
      { width: 480, height: 300 },
      { width: 52, height: 76 }
    )
    const large = fitSpatialPoints(
      nodes,
      { width: 1100, height: 660 },
      { width: 52, height: 76 }
    )
    expect(large.width).toBe(1100)
    expect(large.height).toBe(660)
    expect(large.points[0].x).toBeGreaterThan(compact.points[0].x)
    const span = (points: typeof nodes) =>
      Math.max(...points.map((n) => n.x)) - Math.min(...points.map((n) => n.x))
    expect(span(large.points)).toBeGreaterThan(span(compact.points))
    expect(spatialNodeSize({ width: 1100, height: 660 })).toBeGreaterThan(
      spatialNodeSize({ width: 480, height: 300 })
    )
  })

  it("preserves ordering and native space for a dense diagram on a small viewport", () => {
    const footprint = { width: 52, height: 76 }
    const fitted = fitSpatialPoints(
      nodes,
      { width: 220, height: 180 },
      footprint
    )
    expect(fitted.width).toBeGreaterThan(220)
    expect(fitted.height).toBeGreaterThan(180)
    for (const point of fitted.points) {
      expect(point.x).toBeGreaterThanOrEqual(footprint.width / 2)
      expect(point.y).toBeGreaterThanOrEqual(footprint.height / 2)
      expect(point.x + footprint.width / 2).toBeLessThanOrEqual(fitted.width)
      expect(point.y + footprint.height / 2).toBeLessThanOrEqual(fitted.height)
    }
    const byId = new Map(fitted.points.map((n) => [n.id, n]))
    expect(byId.get("ll")!.x).toBeLessThan(byId.get("lr")!.x)
    expect(byId.get("l")!.y).toBeLessThan(byId.get("ll")!.y)
    expect(fitted.points.map((n) => n.id)).toEqual(nodes.map((n) => n.id))
  })

  it("handles empty and singleton scenes without non-finite offsets", () => {
    const viewport = { width: 400, height: 300 }
    const footprint = { width: 64, height: 90 }
    expect(fitSpatialPoints([], viewport, footprint).points).toEqual([])
    expect(
      fitSpatialPoints([{ id: "one", x: 8, y: 29 }], viewport, footprint).points
    ).toEqual([{ id: "one", x: 200, y: 150 }])
  })
})

describe("graph compression", () => {
  it("fits the compact Reach F default without overlapping vertically adjacent labels", () => {
    const points = [
      { id: "A", label: "A", x: 120, y: 96 },
      {
        id: "B",
        label: "B",
        x: 44,
        y: 212,
        tokenStyle: "accent-1",
        tokenLabel: "current",
      },
      { id: "C", label: "C", x: 190, y: 214 },
      { id: "D", label: "D", x: 298, y: 108 },
      { id: "E", label: "E", x: 292, y: 264 },
      { id: "F", label: "F", x: 414, y: 190, annotation: "goal" },
    ]
    const fitted = fitGraphPoints(points, { width: 815, height: 214 }, 52)
    expect(fitted.height).toBe(214)
    expect(fitted.points.map((n) => n.id)).toEqual(points.map((n) => n.id))
    const d = fitted.points.find((n) => n.id === "D")!,
      e = fitted.points.find((n) => n.id === "E")!
    expect(e.y - d.y).toBeGreaterThan(60)
  })
  it("requires a larger scrollable world when same-column token labels cannot fit", () => {
    const fitted = fitGraphPoints(
      [
        { id: "a", label: "A", x: 10, y: 30, annotation: "mark visited" },
        {
          id: "b",
          label: "B",
          x: 10,
          y: 56,
          tokenStyle: "accent-1",
          tokenLabel: "current",
        },
      ],
      { width: 240, height: 130 },
      52
    )
    expect(fitted.height).toBeGreaterThan(130)
    expect(fitted.points[1].y - fitted.points[0].y).toBeGreaterThanOrEqual(
      52 + 20 + 20 + 8 - 0.01
    )
  })
})

it("uses a verified run's contemporaneous label envelope independent of which node is active", () => {
  const base = [
    { id: "A", label: "A", x: 120, y: 96 },
    { id: "B", label: "B", x: 44, y: 212 },
    { id: "C", label: "C", x: 190, y: 214 },
    { id: "D", label: "D", x: 298, y: 108 },
    { id: "E", label: "E", x: 292, y: 264 },
    { id: "F", label: "F", x: 414, y: 190 },
  ]
  const labeled = base.map((node) =>
    node.id === "D"
      ? { ...node, annotation: "mark visited" }
      : node.id === "E"
        ? { ...node, tokenStyle: "accent-1", tokenLabel: "current" }
        : node
  )
  const spacing = buildGraphSpacing([base, labeled])
  const camera = { width: 360, height: 282 }
  const before = fitGraphPoints(base, camera, 52, spacing)
  const after = fitGraphPoints(labeled, camera, 52, spacing)
  const geometry = (result: typeof before) => ({
    width: result.width,
    height: result.height,
    points: result.points.map(({ id, x, y }) => ({ id, x, y })),
  })
  expect(geometry(after)).toEqual(geometry(before))
  expect(JSON.stringify(spacing)).not.toContain("mark visited")
  expect(JSON.stringify(spacing)).not.toContain("current")
})

import { describe, expect, it } from "vitest"
import { layoutCallNotebook, notebookFocus } from "./call-tree-notebook"

const waiting = "waiting" as const
const solved = "solved" as const
const current = "current" as const
const nodes = [
  { id: "root", status: waiting },
  { id: "a", parentId: "root", status: solved },
  { id: "a0", parentId: "a", status: solved },
  { id: "b", parentId: "root", status: waiting },
  { id: "c", parentId: "root", status: solved },
  { id: "b0", parentId: "b", status: current },
]

describe("active call notebook", () => {
  it("centers the live spine, shows adjacent actual calls in creation order, omits unrelated descendants", () => {
    const figure = layoutCallNotebook(
      nodes,
      "b0",
      { width: 1100, height: 500 },
      7
    )
    const byId = new Map(figure.points.map((point) => [point.id, point]))
    expect(byId.get("root")?.x).toBe(byId.get("b")?.x)
    expect(byId.get("b")?.x).toBe(byId.get("b0")?.x)
    expect(byId.get("a")!.x).toBeLessThan(byId.get("b")!.x)
    expect(byId.get("c")!.x).toBeGreaterThan(byId.get("b")!.x)
    expect(byId.has("a0")).toBe(false)
    expect(figure.hiddenCount).toBe(1)
    expect(figure.focus?.id).toBe("b0")
    expect(figure.edges).toHaveLength(4)
    expect(
      figure.edges.every(
        (edge) => byId.has(edge.sourceId) && byId.has(edge.targetId)
      )
    ).toBe(true)
  })

  it("preserves native faces and spine positions as descendants appear, without stretching to fill wide screens", () => {
    const size = { width: 1550, height: 900 }
    const early = layoutCallNotebook(nodes.slice(0, 4), "b", size, 7)
    const late = layoutCallNotebook(nodes, "b0", size, 7)
    expect(early.nodeWidth).toBe(152)
    expect(late.nodeWidth).toBe(early.nodeWidth)
    expect(late.height).toBe(early.height)
    expect(late.width).toBe(early.width)
    for (const id of ["root", "b"])
      expect(late.points.find((n) => n.id === id)).toEqual(
        early.points.find((n) => n.id === id)
      )
    expect(
      Math.max(...late.points.map((p) => p.x)) -
        Math.min(...late.points.map((p) => p.x))
    ).toBeLessThan(400)
  })

  it("never overlaps equally deep faces or squeezes phones to unreadable sizes", () => {
    const figure = layoutCallNotebook(
      nodes,
      "b0",
      { width: 350, height: 290 },
      8
    )
    expect(figure.nodeWidth).toBeGreaterThanOrEqual(92)
    expect(figure.nodeHeight).toBeGreaterThanOrEqual(50)
    expect(figure.height).toBeGreaterThan(290)
    for (const a of figure.points) {
      expect(a.x - figure.nodeWidth / 2).toBeGreaterThanOrEqual(0)
      expect(a.x + figure.nodeWidth / 2).toBeLessThanOrEqual(figure.width)
      expect(a.y - figure.nodeHeight / 2).toBeGreaterThanOrEqual(0)
      expect(a.y + figure.nodeHeight / 2).toBeLessThanOrEqual(figure.height)
      for (const b of figure.points)
        if (a.id !== b.id)
          expect(
            Math.abs(a.x - b.x) >= figure.nodeWidth ||
              Math.abs(a.y - b.y) >= figure.nodeHeight
          ).toBe(true)
    }
  })

  it("identifies a real current call, actual highlighted terminal child, or solved root", () => {
    expect(notebookFocus(nodes, "root", ["a0"])).toBe("b0")
    const terminal = nodes.map((node) =>
      node.id === "b0" ? { ...node, status: "base" as const } : node
    )
    expect(notebookFocus(terminal, "root", ["b0"])).toBe("b0")
    expect(
      notebookFocus(
        terminal.map((node) =>
          node.id === "root" ? { ...node, status: solved } : node
        ),
        "root",
        []
      )
    ).toBe("root")
    expect(notebookFocus([], "root", ["future"])).toBeUndefined()
  })
})

it("uses a larger native wide-workbench footprint without spreading the branch, and keeps a lone real child straight below focus", () => {
  const actual = [
    { id: "r", status: current },
    { id: "child", parentId: "r", status: solved },
  ]
  const laptop = layoutCallNotebook(actual, "r", { width: 950, height: 500 }, 7)
  const wide = layoutCallNotebook(
    actual,
    "r",
    { width: 1700, height: 950 },
    7,
    true
  )
  expect(laptop.nodeWidth).toBe(152)
  expect(laptop.nodeHeight).toBe(56)
  expect(wide.nodeWidth).toBe(210)
  expect(wide.nodeHeight).toBe(72)
  expect(wide.points[0].x).toBe(wide.points[1].x)
  expect(wide.points[1].y - wide.points[0].y).toBe(90)
  expect(wide.points[1].branch).toBe("sibling")
})

import { describe, expect, it } from "vitest"
import { layoutCallTree, sizeCallTreeNodes } from "./call-tree-layout"
import { layoutTree } from "./tree-layout"

describe("tidy call tree geometry", () => {
  it("uses authored creation order rather than lexical call IDs", () => {
    const input = [
      { id: "call-1" },
      { id: "call-2", parentId: "call-1" },
      { id: "call-3", parentId: "call-2" },
      { id: "call-10", parentId: "call-1" },
      { id: "call-11", parentId: "call-1" },
    ]
    const layout = layoutCallTree(input, {
      siblingWidth: 154,
      levelHeight: 102,
    })
    const byId = new Map(layout.nodes.map((n) => [n.id, n]))
    expect(byId.get("call-2")!.x).toBeLessThan(byId.get("call-10")!.x)
    expect(byId.get("call-10")!.x).toBeLessThan(byId.get("call-11")!.x)
    expect(
      layout.edges
        .filter((edge) => edge.sourceId === "call-1")
        .map((edge) => edge.targetId)
    ).toEqual(["call-2", "call-10", "call-11"])
    expect(layout.edges).toHaveLength(input.length - 1)
  })
  it("compacts non-overlapping contours without squeezing native call faces", () => {
    const input = [
      { id: "root" },
      ...Array.from({ length: 6 }, (_, i) => [
        { id: `left-${i}`, parentId: i === 0 ? "root" : `left-${i - 1}` },
        { id: `memo-${i}-a`, parentId: i === 0 ? "root" : `left-${i - 1}` },
        { id: `memo-${i}-b`, parentId: i === 0 ? "root" : `left-${i - 1}` },
      ]).flat(),
    ]
    const siblingWidth = 154,
      levelHeight = 102
    const tidy = layoutCallTree(input, { siblingWidth, levelHeight })
    const old = layoutTree(input, { siblingWidth, levelHeight })
    expect(tidy.nodes).toHaveLength(input.length)
    expect(tidy.width).toBeLessThan(old.width)
    for (const a of tidy.nodes)
      for (const b of tidy.nodes) {
        if (a.id !== b.id && a.depth === b.depth)
          expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(
            siblingWidth - 0.01
          )
      }
    for (const edge of tidy.edges) {
      const parent = tidy.nodes.find((n) => n.id === edge.sourceId)!
      const child = tidy.nodes.find((n) => n.id === edge.targetId)!
      expect(child.y - parent.y).toBe(levelHeight)
    }
  })
})

describe("call-tree native pixel budget", () => {
  it("does not round a fitting five-to-ten-level run over the viewport boundary", () => {
    for (let levels = 1; levels <= 10; levels += 1) {
      const minimumHeight = 36 + levels * 76 + (levels - 1) * 16
      for (let height = minimumHeight; height < 1200; height += 1) {
        const { nodeHeight, levelGap } = sizeCallTreeNodes(
          { width: 1531, height },
          9,
          levels
        )
        expect(
          36 + levels * nodeHeight + (levels - 1) * levelGap
        ).toBeLessThanOrEqual(height)
        expect(nodeHeight).toBeGreaterThanOrEqual(76)
      }
    }
  })
  it("preserves readable native cells when the run genuinely requires panning", () => {
    const { nodeWidth, nodeHeight, levelGap } = sizeCallTreeNodes(
      { width: 350, height: 300 },
      12,
      9
    )
    expect(nodeWidth).toBe(132)
    expect(nodeHeight).toBe(76)
    expect(levelGap).toBe(16)
  })
  it("does not round a width-constrained leaf envelope upward", () => {
    for (let leaves = 1; leaves <= 12; leaves += 1) {
      const minimumWidth = 36 + leaves * (132 + 22)
      for (let width = minimumWidth; width < 2200; width += 1) {
        const { nodeWidth } = sizeCallTreeNodes(
          { width, height: 900 },
          leaves,
          7
        )
        expect(36 + leaves * (nodeWidth + 22)).toBeLessThanOrEqual(width)
      }
    }
  })
})

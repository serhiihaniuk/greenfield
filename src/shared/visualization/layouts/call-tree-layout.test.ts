import { describe, expect, it } from "vitest"
import { layoutCallTree } from "./call-tree-layout"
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

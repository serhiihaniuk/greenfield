import { hierarchy, tree } from "d3-hierarchy"
import type { CallTreeNode } from "@/entities/visualization/primitives"
import type { PositionedTreeNode, PositionedTreeEdge } from "./tree-layout"

type FlatCall = Pick<CallTreeNode, "id" | "parentId" | "depth">
type LayoutDatum = { node?: FlatCall; children: LayoutDatum[] }

/**
 * Tidy execution tree: compact non-overlapping contours instead of reserving
 * a full horizontal slot for every leaf across different depths. The input
 * order is the authored call-creation order; lexical IDs must not reorder
 * siblings (call-10 must not jump ahead of call-2).
 */
export function layoutCallTree(
  nodes: FlatCall[],
  options?: { levelHeight?: number; siblingWidth?: number }
) {
  const levelHeight = options?.levelHeight ?? 116
  const siblingWidth = options?.siblingWidth ?? 152
  const data = new Map(
    nodes.map((node) => [node.id, { node, children: [] } as LayoutDatum])
  )
  const roots: LayoutDatum[] = []
  for (const node of nodes) {
    const datum = data.get(node.id)!
    const parent = node.parentId ? data.get(node.parentId) : undefined
    if (parent) parent.children.push(datum)
    else roots.push(datum)
  }

  // This synthetic datum only allows the layout to handle a forest; it is
  // never returned/rendered as a call or edge.
  const layout = tree<LayoutDatum>()
    .nodeSize([siblingWidth, levelHeight])
    .separation(() => 1)(
    hierarchy({ children: roots }, (datum) => datum.children)
  )
  const real = layout.descendants().filter((entry) => entry.data.node)
  const minX = real.length ? Math.min(...real.map((entry) => entry.x)) : 0
  const positioned: PositionedTreeNode[] = real.map((entry) => {
    const node = entry.data.node!
    const depth = node.depth ?? entry.depth - 1
    return {
      id: node.id,
      parentId: node.parentId,
      x: entry.x - minX,
      y: depth * levelHeight,
      depth,
    }
  })
  positioned.sort((a, b) => a.y - b.y || a.x - b.x)
  const edges: PositionedTreeEdge[] = positioned
    .filter((node) => node.parentId)
    .map((node) => ({
      id: `${node.parentId}->${node.id}`,
      sourceId: node.parentId!,
      targetId: node.id,
    }))
  return {
    nodes: positioned,
    edges,
    width: positioned.length
      ? Math.max(...positioned.map((node) => node.x)) + siblingWidth
      : siblingWidth,
    height: positioned.length
      ? Math.max(...positioned.map((node) => node.y)) + levelHeight
      : levelHeight,
  }
}

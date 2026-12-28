import { hierarchy, tree } from "d3-hierarchy"
import type { CallTreeNode } from "@/entities/visualization/primitives"
import type { PositionedTreeNode, PositionedTreeEdge } from "./tree-layout"
import type { SpatialSize } from "./spatial-fit"

type FlatCall = Pick<CallTreeNode, "id" | "parentId" | "depth">
type LayoutDatum = { node?: FlatCall; children: LayoutDatum[] }

/** Budget the real native pixels before running the tidy layout. Rounding a
 * constrained face upward multiplies the excess across all tree levels and
 * can make classic horizontal+vertical scrollbars appear/disappear forever.
 * Minimum readable faces remain intact; a truly dense world may still pan. */
export function sizeCallTreeNodes(
  size: SpatialSize,
  leaves: number,
  levels: number
) {
  const nodeWidth = Math.floor(
    Math.max(
      132,
      Math.min(
        186,
        size.width / 5.2,
        (size.width - 36) / Math.max(1, leaves) - 22
      )
    )
  )
  const levelGap = Math.max(
    16,
    Math.min(
      26,
      Math.floor(
        (size.height - 36 - Math.max(1, levels) * 76) / Math.max(1, levels - 1)
      )
    )
  )
  const nodeHeight = Math.floor(
    Math.max(
      76,
      Math.min(
        100,
        size.height / 4.2,
        (size.height - 36 - (Math.max(1, levels) - 1) * levelGap) /
          Math.max(1, levels)
      )
    )
  )
  return { nodeWidth, nodeHeight, levelGap }
}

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

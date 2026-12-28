import type { CallTreeNode } from "@/entities/visualization/primitives"
import type { SpatialSize } from "./spatial-fit"
import type { PositionedTreeEdge, PositionedTreeNode } from "./tree-layout"

type NotebookCall = Pick<CallTreeNode, "id" | "parentId" | "status">
type BranchPoint = PositionedTreeNode & { branch: "spine" | "sibling" }

/** A verified frame may mark a terminal/memo child with its terminal status
 * rather than 'current'. Its explicit highlighted edge still identifies the
 * actual call being explained, without guessing a future descendant. */
export function notebookFocus(
  nodes: readonly NotebookCall[],
  rootId: string,
  highlightedTargetIds: readonly string[]
) {
  const current = nodes.find((node) => node.status === "current")
  if (current) return current.id
  const root = nodes.find((node) => node.id === rootId)
  if (root?.status === "solved") return root.id
  const highlighted = highlightedTargetIds.find((id) =>
    nodes.some((node) => node.id === id)
  )
  if (highlighted) return highlighted
  return (
    [...nodes].reverse().find((node) => node.status === "waiting")?.id ??
    root?.id ??
    nodes[0]?.id
  )
}

/** Native-pixel reading figure. The current call and its ancestors are a
 * straight vertical spine, with nearest authored alternatives on either
 * side. Unshown previously created branches remain available in Whole tree.
 * The root's horizontal anchor, level pitch, face dimensions and reserved
 * height depend only on the viewport and run's maximum depth, not the current
 * number of calls or future sibling topology. No future node can be rendered. */
export function layoutCallNotebook(
  nodes: readonly NotebookCall[],
  focusId: string | undefined,
  size: SpatialSize,
  capacityLevels: number,
  wide = false
) {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const children = new Map<string, NotebookCall[]>()
  for (const node of nodes) {
    if (!node.parentId || !byId.has(node.parentId)) continue
    const siblings = children.get(node.parentId) ?? []
    siblings.push(node)
    children.set(node.parentId, siblings)
  }
  const spine: NotebookCall[] = []
  const visited = new Set<string>()
  let cursor = focusId ? byId.get(focusId) : nodes[0]
  while (cursor && !visited.has(cursor.id)) {
    spine.unshift(cursor)
    visited.add(cursor.id)
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
  }

  // Each face remains comfortably legible. Narrow phones reserve three
  // lanes with ~90px marks; a truly narrow camera pans, never shrinks text.
  // Constant vertical geometry deliberately does not depend on the measured
  // width. Classic vertical scrollbars change width; using that to switch
  // between node-height breakpoints would recreate the old feedback loop.
  const horizontalGap = wide ? 22 : 16
  const padding = wide ? 18 : 14
  const nodeWidth = Math.max(
    92,
    Math.min(
      wide ? 210 : 152,
      Math.floor((size.width - 2 * padding - 2 * horizontalGap) / 3)
    )
  )
  const nodeHeight = wide ? 72 : 56
  const levelGap = wide ? 18 : 14
  const maxDepth = Math.max(
    1,
    capacityLevels,
    spine.length + (children.get(spine.at(-1)?.id ?? "")?.length ? 1 : 0)
  )
  const capacityHeight =
    maxDepth * nodeHeight + Math.max(0, maxDepth - 1) * levelGap + padding * 2
  const width = Math.max(
    size.width,
    nodeWidth * 3 + horizontalGap * 2 + padding * 2
  )
  const height = Math.max(size.height, capacityHeight)
  const centerX = width / 2
  const startY =
    Math.max(padding, (height - capacityHeight) / 2 + padding) + nodeHeight / 2
  const pitchX = nodeWidth + horizontalGap
  const pitchY = nodeHeight + levelGap
  const points: BranchPoint[] = []
  const edges: PositionedTreeEdge[] = []

  function add(
    node: NotebookCall,
    depth: number,
    lane: -1 | 0 | 1,
    context = false
  ) {
    points.push({
      id: node.id,
      parentId: node.parentId,
      x: centerX + lane * pitchX,
      y: startY + depth * pitchY,
      depth,
      branch: lane === 0 && !context ? "spine" : "sibling",
    })
    if (node.parentId && byId.has(node.parentId))
      edges.push({
        id: `${node.parentId}->${node.id}`,
        sourceId: node.parentId,
        targetId: node.id,
      })
  }
  for (let depth = 0; depth < spine.length; depth++) {
    const node = spine[depth]
    add(node, depth, 0)
    const siblings = children.get(node.id) ?? []
    const next = spine[depth + 1]
    if (next) {
      const index = siblings.findIndex((child) => child.id === next.id)
      // Preserve source creation order around the chosen branch. A third or
      // further alternate is not invented or merged: show the 'Whole tree'
      // for all prior calls, rather than a misleading aggregate fake call.
      if (index > 0) add(siblings[index - 1], depth + 1, -1)
      if (index >= 0 && index < siblings.length - 1)
        add(siblings[index + 1], depth + 1, 1)
    } else {
      // The focused parent has returned from or is inspecting its actual
      // immediate children; retain two recent alternatives as local context.
      // The latest authored child is especially relevant to its next return.
      const last = siblings.at(-1)
      const previous = siblings.at(-2)
      if (previous) add(previous, depth + 1, -1)
      if (last) add(last, depth + 1, previous ? 1 : 0, true)
    }
  }
  const visible = new Set(points.map((point) => point.id))
  return {
    width,
    height,
    nodeWidth,
    nodeHeight,
    levelGap,
    points,
    edges: edges.filter(
      (edge) => visible.has(edge.sourceId) && visible.has(edge.targetId)
    ),
    hiddenCount: Math.max(0, nodes.length - visible.size),
    focus: points.find((point) => point.id === focusId) ?? points[0],
  }
}

import type { CallTreePrimitiveFrameState } from "@/entities/visualization/primitives"
import { EdgeLayer } from "@/shared/visualization/edge-layer"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import {
  layoutCallTree,
  sizeCallTreeNodes,
} from "@/shared/visualization/layouts/call-tree-layout"
import { fitSpatialPoints } from "@/shared/visualization/layouts/spatial-fit"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { useSpatialRunEnvelope } from "@/shared/visualization/layouts/spatial-run-envelope"
import "../spatial-studio.css"

const names = {
  current: "Current",
  waiting: "Waiting",
  solved: "Returned",
  memo: "Memoized",
  dead: "Dead end",
  base: "Base case",
  archived: "Archived",
} as const

export function CallTreeView({
  primitive,
}: {
  primitive: CallTreePrimitiveFrameState
}) {
  const { ref, size } = useSpatialScene()
  const envelope = useSpatialRunEnvelope(primitive.id)
  const geometry =
    envelope?.kind === "call-tree" ? envelope.nodes : primitive.data.nodes
  const structure = layoutCallTree(geometry)
  const parents = new Set(geometry.map((node) => node.parentId).filter(Boolean))
  const leaves = Math.max(
    1,
    geometry.filter((node) => !parents.has(node.id)).length
  )
  const levels = Math.max(1, ...structure.nodes.map((node) => node.depth + 1))
  const { nodeWidth, nodeHeight, levelGap } = sizeCallTreeNodes(
    size,
    leaves,
    levels
  )
  const layout = layoutCallTree(geometry, {
    levelHeight: nodeHeight + levelGap,
    siblingWidth: nodeWidth + 22,
  })
  const diagram = fitSpatialPoints(
    layout.nodes,
    size,
    { width: nodeWidth, height: nodeHeight },
    { paddingX: 18, paddingY: 18 }
  )
  const byId = new Map(primitive.data.nodes.map((node) => [node.id, node]))
  // The run envelope reserves positions, not visible future objects.
  const visiblePoints = diagram.points.filter((point) => byId.has(point.id))
  const visibleEdges = layout.edges.filter(
    (edge) => byId.has(edge.sourceId) && byId.has(edge.targetId)
  )
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]

  const current = visiblePoints.find(
    (point) => byId.get(point.id)?.status === "current"
  )
  const root = byId.get(primitive.data.rootId)
  const result =
    root?.returnValue !== undefined && root.status === "solved"
      ? visiblePoints.find((point) => point.id === root.id)
      : undefined
  useSpatialFocus(
    ref,
    current ??
      (result ? { ...result, id: `${result.id}:result` } : visiblePoints[0]),
    { width: nodeWidth, height: nodeHeight }
  )

  return (
    <PrimitiveShell primitive={primitive} className="studio-spatial-shell">
      <div
        className="studio-spatial-scene"
        data-testid={`${primitive.id}-canvas`}
        ref={ref}
      >
        <div
          className="studio-spatial-drawing"
          style={{ width: diagram.width, height: diagram.height }}
        >
          <EdgeLayer
            nodes={visiblePoints}
            edges={visibleEdges}
            edgeHighlights={primitive.edgeHighlights}
            width={diagram.width}
            height={diagram.height}
          />
          {visiblePoints.map((positioned) => {
            const node = byId.get(positioned.id)!
            return (
              <div
                key={node.id}
                className="studio-spatial-node studio-call-node"
                data-spatial-node={node.id}
                data-spatial-status={node.status}
                data-token-id={node.tokenId}
                aria-label={`${node.label} ${node.stateValue}: ${names[node.status]}${node.returnValue ? `, return ${node.returnValue}` : ""}`}
                style={{
                  left: positioned.x - nodeWidth / 2,
                  top: positioned.y - nodeHeight / 2,
                  width: nodeWidth,
                  height: nodeHeight,
                }}
              >
                <div className="studio-call-heading">
                  {node.tokenStyle ? (
                    <ExecutionTokenMark
                      label={node.label}
                      style={node.tokenStyle}
                      variant="text"
                    />
                  ) : (
                    <span>{node.label}</span>
                  )}
                  <span className="studio-call-badge">
                    {node.badge ?? names[node.status]}
                  </span>
                </div>
                <span
                  className="studio-call-state"
                  style={{
                    fontSize: Math.min(23, Math.round(nodeWidth / 8)),
                  }}
                >
                  {node.stateValue}
                </span>
                <div className="studio-call-result">
                  {node.returnValue ? (
                    <span key={`${node.id}-${node.returnValue}`}>
                      return {node.returnValue}
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div
        className="studio-spatial-legend"
        aria-label="Call states"
        tabIndex={0}
      >
        {statuses.map((status) => (
          <span className="studio-legend-item" key={status}>
            <span
              className="studio-legend-dot"
              data-spatial-status={status}
              aria-hidden="true"
            />
            {names[status]}
          </span>
        ))}
        {diagram.width > size.width + 1 || diagram.height > size.height + 1 ? (
          <span className="studio-pan-hint">
            {primitive.data.nodes.length} calls · Scroll to explore
          </span>
        ) : null}
      </div>
    </PrimitiveShell>
  )
}

import type { TreePrimitiveFrameState } from "@/entities/visualization/primitives"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { layoutTree } from "@/shared/visualization/layouts/tree-layout"
import {
  fitSpatialPoints,
  spatialNodeSize,
} from "@/shared/visualization/layouts/spatial-fit"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import { EdgeLayer } from "@/shared/visualization/edge-layer"
import { useSpatialRunEnvelope } from "@/shared/visualization/layouts/spatial-run-envelope"
import "../spatial-studio.css"

const names = {
  default: "Pending",
  active: "Active",
  done: "Done",
  found: "Committed",
  memo: "Memoized",
  base: "Base",
  dim: "Inactive",
} as const

export function TreeView({
  primitive,
}: {
  primitive: TreePrimitiveFrameState
}) {
  const { ref, size } = useSpatialScene()
  const envelope = useSpatialRunEnvelope(primitive.id)
  const geometry =
    envelope?.kind === "tree" ? envelope.nodes : primitive.data.nodes
  const structure = layoutTree(geometry)
  const levels = Math.max(1, ...structure.nodes.map((node) => node.depth + 1))
  // Short desktop cameras can fit a small tree without shrinking its faces
  // below 52px. Plain 11px annotations need 19px below a face, not the old
  // 32px gap plus generous world padding.
  const paddingY = size.height < 300 ? 8 : 18
  const levelGap = Math.max(
    22,
    Math.min(
      32,
      Math.floor(
        (size.height - levels * 52 - 20 - 2 * paddingY) /
          Math.max(1, levels - 1)
      )
    )
  )
  const diameter = Math.max(
    52,
    Math.min(
      spatialNodeSize(size, 52, 88),
      Math.floor(
        (size.height - (levels - 1) * levelGap - 20 - 2 * paddingY) / levels
      )
    )
  )
  const layout = layoutTree(geometry, {
    levelHeight: diameter + levelGap,
    siblingWidth: diameter + 26,
  })
  const diagram = fitSpatialPoints(
    layout.nodes,
    size,
    {
      width: diameter,
      height: diameter + 20,
    },
    { paddingY }
  )
  const byId = new Map(primitive.data.nodes.map((node) => [node.id, node]))
  // The run envelope reserves positions, not visible future objects.
  const visiblePoints = diagram.points.filter((point) => byId.has(point.id))
  const visibleEdges = layout.edges.filter(
    (edge) => byId.has(edge.sourceId) && byId.has(edge.targetId)
  )
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]

  useSpatialFocus(
    ref,
    visiblePoints.find((point) => byId.get(point.id)?.status === "active") ??
      visiblePoints.find((point) => byId.get(point.id)?.status === "found"),
    { width: diameter, height: diameter + 20 }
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
                className="studio-spatial-node"
                data-spatial-node={node.id}
                data-spatial-status={node.status}
                data-spatial-cue={
                  node.annotation === "next" ? "next" : undefined
                }
                aria-label={`Node ${node.label}: ${names[node.status]}${node.annotation ? `, ${node.annotation}` : ""}`}
                style={{
                  width: diameter,
                  height: diameter,
                  fontSize: Math.round(diameter * 0.34),
                  left: positioned.x - diameter / 2,
                  top: positioned.y - diameter / 2,
                }}
              >
                <span>{node.label}</span>
                {node.annotation ? (
                  <span className="studio-spatial-label">
                    {node.annotation}
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
      <div
        className="studio-spatial-legend"
        aria-label="Node states"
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
        {primitive.data.nodes.some((node) => node.annotation === "next") ? (
          <span className="studio-legend-item">
            <span
              className="studio-legend-dot"
              data-spatial-cue="next"
              aria-hidden="true"
            />
            Next
          </span>
        ) : null}
      </div>
    </PrimitiveShell>
  )
}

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
  const structure = layoutTree(primitive.data.nodes)
  const levels = Math.max(1, ...structure.nodes.map((node) => node.depth + 1))
  const levelGap = 32
  const diameter = Math.max(
    52,
    Math.min(
      spatialNodeSize(size, 52, 88),
      Math.floor((size.height - (levels - 1) * levelGap - 56) / levels)
    )
  )
  const layout = layoutTree(primitive.data.nodes, {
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
    { paddingY: 18 }
  )
  const byId = new Map(primitive.data.nodes.map((node) => [node.id, node]))
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]

  useSpatialFocus(
    ref,
    diagram.points.find((point) => byId.get(point.id)?.status === "active") ??
      diagram.points.find((point) => byId.get(point.id)?.status === "found"),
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
            nodes={diagram.points}
            edges={layout.edges}
            edgeHighlights={primitive.edgeHighlights}
            width={diagram.width}
            height={diagram.height}
          />
          {diagram.points.map((positioned) => {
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
                  left: positioned.x,
                  top: positioned.y,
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
      <div className="studio-spatial-legend" aria-label="Node states">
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

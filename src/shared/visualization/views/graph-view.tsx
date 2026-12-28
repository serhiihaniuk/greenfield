import type { GraphPrimitiveFrameState } from "@/entities/visualization/primitives"
import { EdgeLayer } from "@/shared/visualization/edge-layer"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import {
  fitGraphPoints,
  spatialNodeSize,
} from "@/shared/visualization/layouts/spatial-fit"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import { useSpatialRunEnvelope } from "@/shared/visualization/layouts/spatial-run-envelope"
import "../spatial-studio.css"

const names = {
  default: "Undiscovered",
  frontier: "Queued frontier",
  active: "Current node",
  visited: "Visited",
  found: "Found",
  dim: "Inactive",
} as const

export function GraphView({
  primitive,
}: {
  primitive: GraphPrimitiveFrameState
}) {
  const { ref, size } = useSpatialScene()
  const envelope = useSpatialRunEnvelope(primitive.id)
  const ys = primitive.data.nodes.map((node) => node.y)
  const verticalSpan = ys.length ? Math.max(...ys) - Math.min(...ys) : 0
  const diameter = Math.max(
    52,
    Math.min(
      spatialNodeSize(size, 52, 80),
      Math.floor(size.height - verticalSpan - 54)
    )
  )
  const footprint = { width: diameter + 10, height: diameter + 30 }
  const diagram = fitGraphPoints(
    primitive.data.nodes,
    size,
    diameter,
    envelope?.kind === "graph" ? envelope.spacing : undefined
  )
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]
  useSpatialFocus(
    ref,
    diagram.points.find((point) => point.status === "active") ??
      diagram.points.find((point) => point.status === "found"),
    footprint
  )

  return (
    <PrimitiveShell primitive={primitive} className="studio-spatial-shell">
      <div
        className="studio-spatial-scene"
        ref={ref}
        data-testid={`${primitive.id}-canvas`}
      >
        <div
          className="studio-spatial-drawing"
          style={{ width: diagram.width, height: diagram.height }}
        >
          <EdgeLayer
            nodes={diagram.points}
            edges={primitive.data.edges}
            edgeHighlights={primitive.edgeHighlights}
            width={diagram.width}
            height={diagram.height}
            variant="graph"
          />
          {diagram.points.map((node) => (
            <div
              key={node.id}
              className="studio-spatial-node studio-graph-node"
              data-token-id={node.tokenId}
              data-spatial-node={node.id}
              data-spatial-status={node.status}
              style={{
                left: node.x - diameter / 2,
                top: node.y - diameter / 2,
                width: diameter,
                height: diameter,
                fontSize: Math.round(diameter * 0.35),
              }}
              aria-label={`Node ${node.label}: ${names[node.status]}${node.annotation ? `, ${node.annotation}` : ""}`}
            >
              {node.tokenStyle ? (
                <span className="studio-spatial-token">
                  <ExecutionTokenMark
                    label={node.tokenLabel ?? node.label}
                    style={node.tokenStyle}
                    variant="text"
                  />
                </span>
              ) : null}
              <span>{node.label}</span>
              {node.annotation ? (
                <span className="studio-spatial-label">{node.annotation}</span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <div
        className="studio-spatial-legend"
        aria-label="Graph states"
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
      </div>
    </PrimitiveShell>
  )
}

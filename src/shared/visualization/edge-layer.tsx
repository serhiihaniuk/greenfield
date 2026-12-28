import { motion } from "motion/react"

import type { EdgeHighlightSpec } from "@/entities/visualization/types"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { edgeToneClasses } from "@/shared/visualization/semantic-tokens"

type EdgePoint = {
  id: string
  x: number
  y: number
}

type EdgeLayerProps = {
  nodes: EdgePoint[]
  edges: Array<{
    id: string
    sourceId: string
    targetId: string
  }>
  edgeHighlights?: EdgeHighlightSpec[]
  width: number
  height: number
  variant?: "tree" | "graph"
}

export function EdgeLayer({
  nodes,
  edges,
  edgeHighlights,
  width,
  height,
  variant = "tree",
}: EdgeLayerProps) {
  const { animateTravel, transitions } = useMotionContract()
  const nodeMap = new Map(nodes.map((node) => [node.id, node]))
  const highlightMap = new Map(
    (edgeHighlights ?? []).map((edge) => [edge.id, edge])
  )

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      viewBox={`0 0 ${width} ${height}`}
    >
      {edges.map((edge) => {
        const source = nodeMap.get(edge.sourceId)
        const target = nodeMap.get(edge.targetId)
        if (!source || !target) {
          return null
        }

        // Some projectors intentionally use an event-specific highlight ID.
        // Match the explicit endpoints, never infer an active edge from node tone.
        const highlight =
          highlightMap.get(edge.id) ??
          edgeHighlights?.find(
            (item) =>
              (item.sourceId === edge.sourceId &&
                item.targetId === edge.targetId) ||
              (variant === "graph" &&
                item.sourceId === edge.targetId &&
                item.targetId === edge.sourceId)
          )
        const midY = (source.y + target.y) / 2

        return (
          <motion.path
            key={edge.id}
            initial={animateTravel ? { opacity: 0, pathLength: 0.85 } : false}
            animate={{ opacity: 1, pathLength: 1 }}
            transition={transitions.layout}
            className={cn(
              "fill-none stroke-[2]",
              edgeToneClasses[highlight?.tone ?? "default"],
              highlight?.emphasis === "strong" && "stroke-[3]",
              highlight?.emphasis === "soft" && "opacity-55"
            )}
            data-edge-id={edge.id}
            data-edge-tone={highlight?.tone ?? "default"}
            strokeLinecap="round"
            d={
              variant === "graph"
                ? `M ${source.x} ${source.y} L ${target.x} ${target.y}`
                : `M ${source.x} ${source.y} C ${source.x} ${midY}, ${target.x} ${midY}, ${target.x} ${target.y}`
            }
          />
        )
      })}
    </svg>
  )
}

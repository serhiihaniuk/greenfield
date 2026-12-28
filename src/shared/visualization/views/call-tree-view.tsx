import { AnimatePresence, motion } from "motion/react"
import type { CallTreePrimitiveFrameState } from "@/entities/visualization/primitives"
import { useMotionContract } from "@/shared/motion/contract"
import { EdgeLayer } from "@/shared/visualization/edge-layer"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { layoutCallTree } from "@/shared/visualization/layouts/call-tree-layout"
import { fitSpatialPoints } from "@/shared/visualization/layouts/spatial-fit"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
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
  const { animateTravel, transitions } = useMotionContract()
  const { ref, size } = useSpatialScene()
  const structure = layoutCallTree(primitive.data.nodes)
  const parents = new Set(
    primitive.data.nodes.map((node) => node.parentId).filter(Boolean)
  )
  const leaves = Math.max(
    1,
    primitive.data.nodes.filter((node) => !parents.has(node.id)).length
  )
  // Wide worlds grow sparse calls, while branch-heavy trees retain a stable
  // readable minimum instead of widening all 19 calls unnecessarily.
  const nodeWidth = Math.round(
    Math.max(
      132,
      Math.min(186, size.width / 5.2, (size.width - 36) / leaves - 22)
    )
  )
  const levels = Math.max(1, ...structure.nodes.map((node) => node.depth + 1))
  const levelGap = 26
  const nodeHeight = Math.round(
    Math.max(
      76,
      Math.min(
        100,
        size.height / 4.2,
        (size.height - 36 - (levels - 1) * levelGap) / levels
      )
    )
  )
  const layout = layoutCallTree(primitive.data.nodes, {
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
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]

  const current = diagram.points.find(
    (point) => byId.get(point.id)?.status === "current"
  )
  const root = byId.get(primitive.data.rootId)
  const result =
    root?.returnValue !== undefined && root.status === "solved"
      ? diagram.points.find((point) => point.id === root.id)
      : undefined
  useSpatialFocus(
    ref,
    current ?? (result ? { ...result, id: `${result.id}:result` } : undefined),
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
            nodes={diagram.points}
            edges={layout.edges}
            edgeHighlights={primitive.edgeHighlights}
            width={diagram.width}
            height={diagram.height}
          />
          <AnimatePresence initial={false}>
            {diagram.points.map((positioned) => {
              const node = byId.get(positioned.id)!
              return (
                <motion.div
                  key={node.id}
                  className="studio-spatial-node studio-call-node"
                  data-spatial-node={node.id}
                  data-spatial-status={node.status}
                  data-token-id={node.tokenId}
                  aria-label={`${node.label} ${node.stateValue}: ${names[node.status]}${node.returnValue ? `, return ${node.returnValue}` : ""}`}
                  style={{
                    left: positioned.x,
                    top: positioned.y,
                    width: nodeWidth,
                    height: nodeHeight,
                  }}
                  initial={animateTravel ? { opacity: 0 } : false}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={transitions.shell}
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
                    <AnimatePresence initial={false} mode="popLayout">
                      {node.returnValue ? (
                        <motion.div
                          key={`${node.id}-${node.returnValue}`}
                          initial={animateTravel ? { opacity: 0, y: 4 } : false}
                          animate={{ opacity: 1, y: 0 }}
                          exit={
                            animateTravel
                              ? { opacity: 0, y: -4 }
                              : { opacity: 0 }
                          }
                          transition={transitions.valueCommit}
                        >
                          return {node.returnValue}
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      </div>
      <div className="studio-spatial-legend" aria-label="Call states">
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

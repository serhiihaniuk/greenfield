import { useEffect, useState } from "react"
import type { CallTreePrimitiveFrameState } from "@/entities/visualization/primitives"
import { EdgeLayer } from "@/shared/visualization/edge-layer"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import {
  layoutCallTree,
  sizeCallTreeNodes,
} from "@/shared/visualization/layouts/call-tree-layout"
import {
  layoutCallNotebook,
  notebookFocus,
} from "@/shared/visualization/layouts/call-tree-notebook"
import { fitSpatialPoints } from "@/shared/visualization/layouts/spatial-fit"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { useSpatialRunEnvelope } from "@/shared/visualization/layouts/spatial-run-envelope"
import "../spatial-studio.css"
import "./call-tree-notebook.css"

const names = {
  current: "Current",
  waiting: "Waiting",
  solved: "Returned",
  memo: "Memoized",
  dead: "Dead end",
  base: "Base case",
  archived: "Archived",
} as const

const WIDE_NOTEBOOK = "(min-width: 1800px)"

function useWideNotebook() {
  const [wide, setWide] = useState(
    () =>
      typeof window.matchMedia === "function" &&
      window.matchMedia(WIDE_NOTEBOOK).matches
  )
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const query = window.matchMedia(WIDE_NOTEBOOK)
    const update = () => setWide(query.matches)
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return wide
}

export function CallTreeView({
  primitive,
}: {
  primitive: CallTreePrimitiveFrameState
}) {
  const { ref, size } = useSpatialScene()
  const [view, setView] = useState<"branch" | "overview" | "detail">("branch")
  const detail = view === "detail"
  const wide = useWideNotebook()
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
  // The atlas uses small, native-pixel call marks: argument, status and
  // result rather than a full card in every branch. Allocate exact capacity
  // from topology, not the set of calls visible in any individual frame.
  const unit = layoutCallTree(geometry, { levelHeight: 1, siblingWidth: 1 })
  const span = Math.max(0, ...unit.nodes.map((p) => p.x))
  const widthBudget = Math.floor((size.width - 26) / Math.max(1, span + 1))
  const heightBudget = Math.floor((size.height - 24) / levels)
  const focusId = notebookFocus(
    primitive.data.nodes,
    primitive.data.rootId,
    primitive.edgeHighlights?.map((edge) => edge.targetId) ?? []
  )
  const notebook =
    view === "branch"
      ? layoutCallNotebook(primitive.data.nodes, focusId, size, levels, wide)
      : undefined
  const overviewSizing = {
    nodeWidth: Math.max(26, Math.min(92, widthBudget - 7)),
    nodeHeight: Math.max(24, Math.min(53, heightBudget - 7)),
    levelGap: 7,
  }
  const { nodeWidth, nodeHeight, levelGap } =
    notebook ??
    (detail ? sizeCallTreeNodes(size, leaves, levels) : overviewSizing)
  const compact = view === "overview" && nodeWidth < 68
  const layout = layoutCallTree(geometry, {
    levelHeight: nodeHeight + levelGap,
    siblingWidth: nodeWidth + (detail ? 22 : 7),
  })
  const diagram =
    notebook ??
    fitSpatialPoints(
      layout.nodes,
      size,
      { width: nodeWidth, height: nodeHeight },
      {
        paddingX: detail ? 18 : 10,
        paddingY: detail ? 18 : 10,
        // Whole tree is a compact map, never a stretched diagonal. The detail
        // mode retains its original native-pixel zoom and scrollbar contract.
        ...(detail ? {} : { maxSpreadX: 1.15, maxSpreadY: 1.15 }),
      }
    )
  const byId = new Map(primitive.data.nodes.map((node) => [node.id, node]))
  // The run envelope reserves positions, not visible future objects.
  const visiblePoints = diagram.points.filter((point) => byId.has(point.id))
  const visibleEdges = (notebook?.edges ?? layout.edges).filter(
    (edge) => byId.has(edge.sourceId) && byId.has(edge.targetId)
  )
  const statuses = [...new Set(primitive.data.nodes.map((node) => node.status))]
  const localPan =
    diagram.width > size.width + 1 || diagram.height > size.height + 1

  const current = visiblePoints.find(
    (point) => byId.get(point.id)?.status === "current"
  )
  const root = byId.get(primitive.data.rootId)
  const result =
    root?.returnValue !== undefined && root.status === "solved"
      ? visiblePoints.find((point) => point.id === root.id)
      : undefined
  const focusChildren =
    notebook?.points.filter((point) => point.parentId === notebook.focus?.id) ??
    []
  const child = focusChildren[0]
  const keepChildVisible =
    notebook?.focus &&
    child &&
    size.height >= child.y - notebook.focus.y + nodeHeight + 24
  const branchFocus =
    notebook?.focus && keepChildVisible
      ? {
          ...notebook.focus,
          id: `${notebook.focus.id}:children:${focusChildren.map((point) => point.id).join(",")}`,
          y: (notebook.focus.y + child.y) / 2,
        }
      : notebook?.focus
  useSpatialFocus(
    ref,
    branchFocus ??
      current ??
      (result ? { ...result, id: `${result.id}:result` } : visiblePoints[0]),
    {
      width: nodeWidth,
      height:
        keepChildVisible && notebook?.focus
          ? child.y - notebook.focus.y + nodeHeight
          : nodeHeight,
    }
  )

  return (
    <PrimitiveShell primitive={primitive} className="studio-spatial-shell">
      <div
        className="field-call-tools notebook-call-tools"
        data-call-toolbar={view}
      >
        <span
          className="notebook-call-count"
          aria-label={`Showing ${visiblePoints.length} of ${primitive.data.nodes.length} calls`}
          title={
            notebook?.hiddenCount
              ? `${notebook.hiddenCount} other calls are visible in Whole tree`
              : "All calls in this frame"
          }
        >
          {notebook?.hiddenCount ? `${visiblePoints.length} / ` : ""}
          {primitive.data.nodes.length}{" "}
          {primitive.data.nodes.length === 1 ? "call" : "calls"}
          {notebook && localPan && (
            <small className="notebook-scroll-note">
              {" "}
              · Scroll for ancestors
            </small>
          )}
        </span>
        <div role="group" aria-label="Call tree scale">
          <button
            type="button"
            aria-pressed={view === "branch"}
            onClick={() => setView("branch")}
          >
            Active branch
          </button>
          <button
            type="button"
            aria-pressed={view === "overview"}
            onClick={() => setView("overview")}
          >
            Whole tree
          </button>
          <button
            type="button"
            aria-pressed={detail}
            onClick={() => setView("detail")}
          >
            Detailed calls
          </button>
        </div>
      </div>
      <div
        className="studio-spatial-scene"
        data-call-view={view}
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
                data-call-compact={compact}
                data-call-branch={
                  notebook?.points.find((point) => point.id === node.id)?.branch
                }
                data-call-focus={
                  notebook ? String(node.id === focusId) : undefined
                }
                title={`${node.label} · ${node.stateValue} · ${names[node.status]}${node.returnValue != null ? " · return " + node.returnValue : ""}`}
                aria-label={`${node.label} ${node.stateValue}: ${names[node.status]}${node.returnValue ? `, return ${node.returnValue}` : ""}`}
                style={{
                  left: positioned.x - nodeWidth / 2,
                  top: positioned.y - nodeHeight / 2,
                  width: nodeWidth,
                  height: nodeHeight,
                }}
              >
                {notebook ? (
                  <>
                    <span
                      className="studio-call-state notebook-call-argument"
                      style={{
                        fontSize:
                          nodeWidth >= 180 ? 24 : nodeWidth >= 124 ? 20 : 16,
                      }}
                    >
                      {node.tokenStyle ? (
                        <ExecutionTokenMark
                          label={node.label}
                          style={node.tokenStyle}
                          variant="text"
                        />
                      ) : (
                        <span>{node.label}</span>
                      )}
                      (
                      {node.stateValue
                        .replace(/^(?:rem(?:aining)?|node)\s+/i, "")
                        .replace(/^\((.*)\)$/, "$1")}
                      )
                    </span>
                    <div className="notebook-call-story">
                      {node.returnValue != null ? (
                        <span className="studio-call-result">
                          {node.status === "memo"
                            ? "memo"
                            : node.status === "base"
                              ? "base"
                              : node.status === "dead"
                                ? "dead end"
                                : "return"}{" "}
                          <b>{node.returnValue}</b>
                        </span>
                      ) : (
                        <span className="notebook-call-status">
                          {node.id === focusId &&
                          node.badge &&
                          node.badge !== "root"
                            ? node.badge
                            : node.status === "waiting" && nodeWidth >= 140
                              ? "Waiting for child"
                              : names[node.status]}
                        </span>
                      )}
                    </div>
                  </>
                ) : (
                  <>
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
                        fontSize: detail
                          ? Math.min(23, Math.round(nodeWidth / 8))
                          : compact
                            ? 12
                            : 15,
                      }}
                    >
                      {compact
                        ? node.stateValue.replace(/^rem(?:aining)?\s+/i, "")
                        : node.stateValue}
                    </span>
                    <div className="studio-call-result">
                      {node.returnValue != null ? (
                        <span key={`${node.id}-${node.returnValue}`}>
                          return {node.returnValue}
                        </span>
                      ) : null}
                    </div>
                  </>
                )}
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
        {localPan ? (
          <span className="studio-pan-hint">
            {notebook
              ? "Scroll for ancestors"
              : `${primitive.data.nodes.length} calls · Scroll to explore`}
          </span>
        ) : null}
      </div>
    </PrimitiveShell>
  )
}

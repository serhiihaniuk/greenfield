import {
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
  type KeyboardEvent,
} from "react"
import type { Frame } from "@/domains/projection/types"
import type { CodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"
import {
  SpatialRunContext,
  buildSpatialRunEnvelope,
} from "@/shared/visualization/layouts/spatial-run-envelope"

import { WorkingMemory } from "@/features/interview-lab/working-memory"
import { planScene, scalarDeltas } from "./studio-stage-model"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { ArrowRightIcon, ArrowDownToLineIcon } from "lucide-react"

/** Keep player hotkeys from swallowing arrows in a focused native scrollport.
 * Handle only actual scroll axes and only when this region itself is focused. */
function scrollRegionKeys(event: KeyboardEvent<HTMLElement>) {
  if (event.target !== event.currentTarget) return
  const port = event.currentTarget
  const dx =
    event.key === "ArrowLeft" ? -48 : event.key === "ArrowRight" ? 48 : 0
  const dy =
    event.key === "ArrowUp"
      ? -48
      : event.key === "ArrowDown"
        ? 48
        : event.key === "PageUp"
          ? -port.clientHeight
          : event.key === "PageDown"
            ? port.clientHeight
            : 0
  if (
    (dx && port.scrollWidth > port.clientWidth) ||
    (dy && port.scrollHeight > port.clientHeight)
  ) {
    event.preventDefault()
    event.stopPropagation()
    port.scrollBy({ left: dx, top: dy, behavior: "auto" })
  }
}

interface Props {
  runIdentity: string
  runFrames: readonly Frame[]
  frame?: Frame
  previousFrame?: Frame
  primary: PrimitiveFrameState[]
  companions: PrimitiveFrameState[]
  context: PrimitiveFrameState[]
  secondary: PrimitiveFrameState[]
  inlineState: PrimitiveFrameState[]
  selectedPrimitiveId?: string
  codePrimitive?: CodeTracePrimitiveFrameState
  caseControls: ReactNode
  practicing: boolean
  verified: boolean
}

export function StudioStage({
  runIdentity,
  runFrames,
  frame,
  previousFrame,
  primary,
  companions,
  context,
  secondary,
  inlineState,
  selectedPrimitiveId,
  codePrimitive,
  caseControls,
  practicing,
  verified,
}: Props) {
  const currentLine =
    verified && frame
      ? codePrimitive?.data.lines.find((line) => line.id === frame.codeLine)
      : undefined
  const [showContext, setShowContext] = useState(false)
  const scrollport = useRef<HTMLElement>(null)
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return
    const media = window.matchMedia("(max-width: 800px)")
    const revealWorld = (event: MediaQueryListEvent) => {
      if (event.matches && scrollport.current) scrollport.current.scrollTop = 0
    }
    media.addEventListener("change", revealWorld)
    return () => media.removeEventListener("change", revealWorld)
  }, [])
  useEffect(() => {
    if (practicing && scrollport.current) scrollport.current.scrollTop = 0
  }, [practicing])
  useEffect(() => {
    const port = scrollport.current
    if (port) {
      port.scrollTop = 0
      port.scrollLeft = 0
    }
  }, [runIdentity])
  // Geometry uses the verified run as a capacity envelope, not future display data.
  const spatialEnvelope = useMemo(
    () => buildSpatialRunEnvelope(verified ? runFrames : []),
    [runFrames, verified]
  )
  const plan = planScene(primary, companions, context)
  const deltas =
    verified && previousFrame
      ? scalarDeltas(previousFrame.primitives, inlineState)
      : []

  function render(items: PrimitiveFrameState[], role: "primary" | "secondary") {
    return items.map((primitive) => (
      <PrimitiveRenderer
        key={primitive.id}
        primitive={primitive}
        role={role}
        selectedPrimitiveId={selectedPrimitiveId}
      />
    ))
  }

  const sectionName = (
    primitive: PrimitiveFrameState | undefined,
    fallback: string
  ) => {
    if (!primitive) return fallback
    if (primitive.kind === "tree" || primitive.kind === "call-tree")
      return primitive.title?.includes("Heap") ? "Heap" : "Tree"
    if (primitive.kind === "graph") return "Graph"
    if (primitive.kind === "grid") return "Grid"
    if (primitive.kind === "stack") return "Stack"
    if (primitive.kind === "queue")
      return primitive.title?.includes("Deque") ? "Deque" : "Queue"
    if (primitive.kind === "sequence")
      return primitive.title?.includes("Output") ? "Output" : "Sequence"
    if (primitive.kind === "array") return fallback
    return primitive.title ?? fallback
  }
  const jumps = [
    { key: "world", label: sectionName(primary[0], "Array") },
    ...(plan.before.length
      ? [{ key: "before", label: sectionName(plan.before[0], "Input") }]
      : []),
    ...(inlineState.length ? [{ key: "state", label: "Variables" }] : []),
    ...(plan.side.length
      ? [{ key: "side", label: sectionName(plan.side[0], "Worklist") }]
      : []),
    ...(plan.after.length
      ? [{ key: "after", label: sectionName(plan.after[0], "Output") }]
      : []),
  ]
  function jumpWithinStage(key: string) {
    const port = scrollport.current
    const target = port?.querySelector<HTMLElement>(
      `[data-studio-jump="${key}"]`
    )
    if (!port || !target) return
    port.scrollTo({
      top:
        port.scrollTop +
        target.getBoundingClientRect().top -
        port.getBoundingClientRect().top,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    })
  }

  return (
    <SpatialRunContext.Provider value={spatialEnvelope}>
      <section
        id="stage"
        data-testid="stage-visual-grid"
        className="studio-scene"
        data-show-context={showContext}
      >
        <div className="studio-case">
          {caseControls}
          {secondary.length > 0 && (
            <button
              type="button"
              className="field-context-toggle"
              aria-pressed={showContext}
              onClick={() => setShowContext((v) => !v)}
            >
              {showContext ? "Hide working memory" : "Working memory"}{" "}
              <span aria-hidden="true">{showContext ? "−" : "+"}</span>
            </button>
          )}
          <div className="studio-scene-phase">
            <span className="studio-live-dot" />
            <span>{practicing ? "Practice" : "Live figure"}</span>
            {frame && (
              <>
                <span className="studio-phase-divider" />
                <span className="studio-phase-name">
                  {frame.visualChangeType}
                </span>
                <span className="studio-line-id">{frame.codeLine}</span>
              </>
            )}
          </div>
        </div>
        <section
          data-testid="stage-scroll-region"
          className="studio-stage-scroll"
          ref={scrollport}
          tabIndex={0}
          aria-label="Visualization"
          onKeyDown={scrollRegionKeys}
        >
          <div
            key={runIdentity}
            className="studio-stage-layout"
            data-secondary={secondary.length > 0}
          >
            <div
              className="studio-primary-field"
              data-testid="stage-primary-region"
              data-spatial={plan.spatial}
              data-side={plan.side.length > 0}
              data-before={plan.before.length > 0}
              data-after={plan.after.length > 0}
              data-after-kind={plan.after[0]?.kind}
            >
              {plan.before.length > 0 && (
                <div
                  className="studio-companion studio-before"
                  data-studio-jump="before"
                  role="region"
                  aria-label="Input scan"
                  tabIndex={0}
                  onKeyDown={scrollRegionKeys}
                >
                  {render(plan.before, "secondary")}
                </div>
              )}
              <div
                className="studio-world"
                data-testid="studio-world"
                data-studio-jump="world"
                data-inline-state={inlineState.length > 0}
              >
                {primary.length > 0 ? (
                  render(primary, "primary")
                ) : (
                  <div className="studio-scene-empty">
                    <span className="studio-live-dot" />
                    <p>No verified execution yet</p>
                    <span>
                      Choose an example or correct the input to begin.
                    </span>
                  </div>
                )}
                {inlineState.length > 0 && (
                  <div
                    className="studio-state-bench"
                    data-testid="studio-inline-state"
                    data-studio-jump="state"
                    role="region"
                    aria-label="Variables"
                    tabIndex={0}
                    onKeyDown={scrollRegionKeys}
                  >
                    {render(inlineState, "secondary")}
                    {verified && (
                      <div
                        className="studio-frame-delta"
                        data-testid="studio-frame-delta"
                        role="region"
                        aria-label="Changed variables"
                        tabIndex={0}
                        onKeyDown={scrollRegionKeys}
                      >
                        <span className="studio-delta-heading">
                          {deltas.length
                            ? "Changed since previous step"
                            : previousFrame
                              ? "Scalar values unchanged"
                              : "Initial values"}
                        </span>
                        {deltas.length > 0 ? (
                          <div className="studio-delta-list">
                            {deltas.map((delta) => (
                              <span
                                className="studio-delta-item"
                                key={delta.primitiveId + delta.label}
                              >
                                {delta.style ? (
                                  <ExecutionTokenMark
                                    label={delta.label}
                                    style={delta.style}
                                    variant="text"
                                  />
                                ) : (
                                  <b>{delta.label}</b>
                                )}
                                <span>{String(delta.before)}</span>
                                <ArrowRightIcon size={16} />
                                <strong>{String(delta.after)}</strong>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {plan.side.length > 0 && (
                <aside
                  className="studio-companion studio-side"
                  data-studio-jump="side"
                  aria-label="Execution worklist"
                  tabIndex={0}
                  onKeyDown={scrollRegionKeys}
                >
                  {render(plan.side, "secondary")}
                </aside>
              )}
              {plan.after.length > 0 && (
                <div
                  className="studio-companion studio-after"
                  data-studio-jump="after"
                  role="region"
                  aria-label="Synchronized execution output"
                  tabIndex={0}
                  onKeyDown={scrollRegionKeys}
                >
                  {render(plan.after, "secondary")}
                </div>
              )}
            </div>
            {secondary.length > 0 && (
              <aside
                className="studio-secondary"
                data-testid="stage-secondary-region"
                aria-label="Related execution context"
              >
                {render(secondary, "secondary")}
              </aside>
            )}
          </div>
        </section>
        {jumps.length > 1 && (
          <nav
            className="studio-mobile-jumps"
            aria-label="Jump within visualization"
          >
            <ArrowDownToLineIcon size={15} aria-hidden="true" />
            {jumps.map((jump) => (
              <button
                key={jump.key}
                type="button"
                onClick={() => jumpWithinStage(jump.key)}
                aria-label={`Show ${jump.label} in visualization`}
              >
                {jump.label}
              </button>
            ))}
          </nav>
        )}
        {verified && <WorkingMemory items={secondary} />}
        <div
          className="studio-scene-foot field-instruction"
          aria-label="Currently executing instruction"
        >
          <span className="field-line-marker">
            <span aria-hidden="true">▸</span> {currentLine?.id ?? "—"}
          </span>
          {currentLine ? (
            <code data-active-source={currentLine.id} tabIndex={0}>
              {currentLine.tokens
                .map((t) => t.content)
                .join("")
                .trim()}
            </code>
          ) : (
            <span>No verified instruction</span>
          )}
        </div>
      </section>
    </SpatialRunContext.Provider>
  )
}

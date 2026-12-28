import { useEffect, useRef, type ReactNode } from "react"
import type { Frame } from "@/domains/projection/types"
import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"

import { planScene, scalarDeltas } from "./studio-stage-model"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { ArrowRightIcon, ArrowDownToLineIcon } from "lucide-react"

interface Props {
  runIdentity: string
  frame?: Frame
  previousFrame?: Frame
  primary: PrimitiveFrameState[]
  companions: PrimitiveFrameState[]
  context: PrimitiveFrameState[]
  secondary: PrimitiveFrameState[]
  inlineState: PrimitiveFrameState[]
  selectedPrimitiveId?: string
  caseControls: ReactNode
  practicing: boolean
  verified: boolean
}

export function StudioStage({
  runIdentity,
  frame,
  previousFrame,
  primary,
  companions,
  context,
  secondary,
  inlineState,
  selectedPrimitiveId,
  caseControls,
  practicing,
  verified,
}: Props) {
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
    <section
      id="stage"
      data-testid="stage-visual-grid"
      className="studio-scene"
    >
      <div className="studio-case">
        {caseControls}
        <div className="studio-scene-phase">
          <span className="studio-live-dot" />
          <span>{practicing ? "Practice" : "Execution"}</span>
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
          >
            {plan.before.length > 0 && (
              <div
                className="studio-companion studio-before"
                data-studio-jump="before"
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
                  <span>Choose an example or correct the input to begin.</span>
                </div>
              )}
              {inlineState.length > 0 && (
                <div
                  className="studio-state-bench"
                  data-testid="studio-inline-state"
                  data-studio-jump="state"
                >
                  {render(inlineState, "secondary")}
                  {verified && (
                    <div
                      className="studio-frame-delta"
                      data-testid="studio-frame-delta"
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
              >
                {render(plan.side, "secondary")}
              </aside>
            )}
            {plan.after.length > 0 && (
              <div
                className="studio-companion studio-after"
                data-studio-jump="after"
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
      <div className="studio-scene-foot">
        <span className="studio-live-label">
          <span className="studio-live-dot" />{" "}
          {verified && frame ? "One verified frame" : "Runtime inspection"}
        </span>
        <span className="studio-scene-hint">
          State, code and visual changes stay in sync.
        </span>
      </div>
    </section>
  )
}

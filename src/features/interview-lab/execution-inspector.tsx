import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react"
import {
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  ShieldAlert,
} from "lucide-react"
import type { Frame, NarrationClause } from "@/domains/projection/types"
import type { CodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"
import { NarrationSegments } from "@/shared/visualization/views/narration-view"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { mechanismReason, splitEvidence, stepLens } from "./step-lens"
import { getFieldNote, getPlate } from "./field-notes"
import "./studio-learning.css"

interface ExecutionInspectorProps {
  lessonId?: string
  frame?: Frame
  frameIndex: number
  frameCount: number
  codePrimitive?: CodeTracePrimitiveFrameState
  statePrimitives?: PrimitiveFrameState[]
  blockedMessage?: string
  selectedPrimitiveId?: string
  previousFrame?: Frame
  nextFrame?: Frame
  initialReading?: "source" | "notes"
  pastFrames?: { index: number; frame: Frame }[]
  onRevisit?: (index: number) => void
  practicing?: boolean
}

const changeLabel = {
  move: "Advance",
  compare: "Compare",
  mutate: "Update",
  result: "Result",
  enter: "Enter",
  exit: "Return",
} as const

function Clause({ clause }: { clause: NarrationClause }) {
  return (
    <NarrationSegments
      summary={clause.segments.map((segment) => segment.text).join("")}
      segments={clause.segments}
    />
  )
}

type ScrollLocation = "none" | "more" | "top"

/** Overflow belongs to the slot, never to the workspace geometry. Observe
 * the scrollport as well as a fresh frame, so resizing or revealing a phone
 * tab refreshes the affordance even when the frame has not changed. */
function useInspectorScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  frame: Frame | undefined,
  reset: boolean
) {
  const [location, setLocation] = useState<ScrollLocation>("none")
  useLayoutEffect(() => {
    const port = ref.current
    if (!port) return
    if (reset) port.scrollTop = 0
    const update = () => {
      const remaining = port.scrollHeight - port.clientHeight - port.scrollTop
      setLocation(
        port.scrollHeight <= port.clientHeight + 1
          ? "none"
          : remaining > 1
            ? "more"
            : "top"
      )
    }
    update()
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(update)
    observer?.observe(port)
    const animation = requestAnimationFrame(update)
    port.addEventListener("scroll", update, { passive: true })
    port.addEventListener("toggle", update, true)
    return () => {
      cancelAnimationFrame(animation)
      observer?.disconnect()
      port.removeEventListener("scroll", update)
      port.removeEventListener("toggle", update, true)
    }
  }, [ref, frame, reset])
  const advance = () => {
    const port = ref.current
    if (!port) return
    if (location === "top") port.scrollTop = 0
    else port.scrollTop += Math.max(24, port.clientHeight - 24)
  }
  return { location, advance }
}

function ScrollAffordance({
  location,
  advance,
  label,
}: {
  location: ScrollLocation
  advance: () => void
  label: string
}) {
  return (
    <button
      type="button"
      className="studio-step-more"
      hidden={location === "none"}
      aria-label={
        location === "top" ? `Return to start of ${label}` : `Scroll ${label}`
      }
      onClick={advance}
    >
      {location === "top" ? (
        <>
          Top <ChevronUp size={13} aria-hidden="true" />
        </>
      ) : (
        <>
          More <ChevronDown size={13} aria-hidden="true" />
        </>
      )}
    </button>
  )
}

export function ExecutionInspector({
  lessonId,
  frame,
  frameIndex,
  frameCount,
  codePrimitive,
  statePrimitives,
  blockedMessage,
  selectedPrimitiveId,
  previousFrame,
  nextFrame,
  practicing,
  initialReading = "notes",
  pastFrames,
  onRevisit,
}: ExecutionInspectorProps) {
  const [reading, setReading] = useState<"notes" | "source" | "state">(
    initialReading
  )
  const plate = getPlate(lessonId)
  const changes = !blockedMessage ? stepLens(previousFrame, frame) : []
  const note = lessonId ? getFieldNote(lessonId) : undefined
  const extraReason = !blockedMessage
    ? mechanismReason(lessonId, frame, previousFrame)
    : ""
  const split = !blockedMessage ? splitEvidence(lessonId, frame) : undefined
  const narration = frame?.narration
  const showFrame = frame && narration && !blockedMessage
  const normalize = (text: string) =>
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[.!?;:]+$/, "")
  const clauseText = (clause?: NarrationClause) =>
    normalize(clause?.segments.map((segment) => segment.text).join("") ?? "")
  const headline = narration?.headline
    ? clauseText(narration.headline)
    : normalize(narration?.summary ?? "")
  const invariant = normalize(note?.anchor ?? "")
  const reason = clauseText(narration?.reason)
  const implication = clauseText(narration?.implication)
  // Suppress only identical normalized authored statements. Distinct reasons,
  // even those about the same concept, remain visible.
  const invariantRepeatsHeadline = Boolean(note && invariant === headline)
  const stepContent = useRef<HTMLDivElement>(null)
  const invariantContent = useRef<HTMLParagraphElement>(null)
  const stateContent = useRef<HTMLDivElement>(null)
  const stepScroll = useInspectorScroll(stepContent, frame, true)
  const invariantScroll = useInspectorScroll(invariantContent, frame, false)
  const stateScroll = useInspectorScroll(stateContent, frame, false)
  const showReason = Boolean(
    reason && reason !== headline && (!note || reason !== invariant)
  )
  const showImplication = Boolean(
    implication &&
    implication !== headline &&
    (!showReason || implication !== reason) &&
    (!note || implication !== invariant)
  )
  return (
    <aside
      className="studio-inspector"
      aria-label="Execution inspector"
      style={
        {
          "--debug-code-lines": codePrimitive?.data.lines.length ?? 12,
        } as CSSProperties
      }
      data-testid="reference-column"
      data-has-state={Boolean(statePrimitives?.length)}
      data-reading={reading}
    >
      <div className="studio-rail-head">
        <span className="studio-eyebrow">Execution</span>
        <span className="studio-inspector-count">
          {showFrame
            ? `${String(frameIndex + 1).padStart(2, "0")} / ${String(frameCount).padStart(2, "0")}`
            : "—"}
        </span>
      </div>
      {!blockedMessage && (
        <>
          <div
            className="field-reading-tools"
            role="group"
            aria-label="Notebook view"
          >
            <button
              type="button"
              aria-pressed={reading === "notes"}
              onClick={() => setReading("notes")}
            >
              Explain
            </button>
            {codePrimitive && (
              <button
                type="button"
                aria-pressed={reading === "source"}
                onClick={() => setReading("source")}
              >
                Full source
              </button>
            )}
            {!!statePrimitives?.length && (
              <button
                type="button"
                aria-pressed={reading === "state"}
                onClick={() => setReading("state")}
              >
                State
              </button>
            )}
          </div>
        </>
      )}
      {blockedMessage ? (
        <div className="studio-inspector-blocked">
          <ShieldAlert size={18} />
          <p>{blockedMessage}</p>
        </div>
      ) : null}
      {showFrame ? (
        <section className="studio-inspector-step" aria-label="Current step">
          <div className="studio-inspector-step-label">
            <span
              data-change={frame.visualChangeType}
              className="studio-change"
            >
              <span />
              {changeLabel[frame.visualChangeType]}
            </span>
            <span className="studio-inspector-line">{frame.codeLine}</span>
            <ScrollAffordance {...stepScroll} label="step explanation" />
          </div>
          <div
            className="studio-step-content"
            data-scroll-state={stepScroll.location}
            ref={stepContent}
            tabIndex={0}
            role="group"
            aria-label="Step explanation"
          >
            <h2 data-frame-id={frame.id}>
              {narration.headline ? (
                <Clause clause={narration.headline} />
              ) : (
                <NarrationSegments
                  summary={narration.summary}
                  segments={narration.segments}
                />
              )}
            </h2>
            {changes.length > 0 && (
              <div
                className="field-changes"
                aria-label="What changed since the previous step"
              >
                {changes.slice(0, 1).map((d, i) => (
                  <div key={d.label + i}>
                    <span>{d.label}</span>
                    <p>
                      <span className="sr-only">Before: </span>
                      <s>{d.before}</s>
                      <i aria-hidden="true"> → </i>
                      <span className="sr-only">Now: </span>
                      <strong>{d.after}</strong>
                    </p>
                  </div>
                ))}
              </div>
            )}
            {showReason && narration.reason ? (
              <p className="studio-step-reason">
                <Clause clause={narration.reason} />
              </p>
            ) : null}
            {!showReason && extraReason && (
              <p className="studio-step-reason">{extraReason}</p>
            )}
            {split && (
              <p className="field-split" aria-label="Tested split">
                <code>{split.slice}</code>
                <span>
                  {split.prefix} · {split.match}
                </span>
              </p>
            )}
            {(narration.evidence.length > 0 || showImplication) && (
              <details className="field-step-detail">
                <summary>Step details</summary>
                {narration.evidence.length > 0 && (
                  <dl className="studio-inspector-evidence">
                    {narration.evidence.map((evidence) => (
                      <div key={evidence.id}>
                        <dt>{evidence.label}</dt>
                        <dd>
                          {evidence.tokenStyle ? (
                            <ExecutionTokenMark
                              label={evidence.value}
                              style={evidence.tokenStyle}
                              variant="text"
                            />
                          ) : (
                            evidence.value
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {showImplication && narration.implication ? (
                  <div className="studio-inspector-next">
                    <CornerDownRight aria-hidden="true" size={14} />
                    <p>
                      <Clause clause={narration.implication} />
                    </p>
                  </div>
                ) : null}
              </details>
            )}
          </div>
        </section>
      ) : (
        !blockedMessage && (
          <p className="studio-empty-inspector">
            Start a lesson to inspect the execution.
          </p>
        )
      )}

      {note && (
        <section className="studio-inspector-invariant" aria-label="Invariant">
          <details className="debug-rule">
            <summary title={plate.question}>Invariant</summary>
            <div className="field-invariant-copy" data-invariant={note.anchor}>
              <p
                tabIndex={0}
                ref={invariantContent}
                data-scroll-state={invariantScroll.location}
              >
                {invariantRepeatsHeadline
                  ? "Stated in the current step."
                  : note.anchor}
              </p>
            </div>
          </details>
        </section>
      )}
      {!blockedMessage && codePrimitive && (
        <section className="studio-inspector-source" aria-label="Source code">
          <PrimitiveRenderer
            primitive={codePrimitive}
            role="reference"
            selectedPrimitiveId={selectedPrimitiveId}
          />
        </section>
      )}
      {!blockedMessage && statePrimitives?.length ? (
        <section
          className="studio-inspector-state"
          aria-label="Current state"
          data-single-state={
            statePrimitives.length === 1 && statePrimitives[0].kind === "state"
          }
        >
          <div className="studio-section-heading">
            <h3>
              {statePrimitives.length === 1 &&
              statePrimitives[0].kind === "state" &&
              statePrimitives[0].title
                ? statePrimitives[0].title
                : "State"}
            </h3>
            <ScrollAffordance {...stateScroll} label="state values" />
          </div>
          <div
            className="studio-state-content"
            data-scroll-state={stateScroll.location}
            ref={stateContent}
            data-testid="support-primitives-region"
            tabIndex={0}
          >
            {statePrimitives.map((primitive) => (
              <PrimitiveRenderer
                key={primitive.id}
                primitive={primitive}
                role="secondary"
                selectedPrimitiveId={selectedPrimitiveId}
              />
            ))}
          </div>
        </section>
      ) : null}
      {showFrame && !practicing && pastFrames && onRevisit && (
        <section
          className="debug-history"
          aria-label="Previous executed instructions"
        >
          <h3>Recent instructions</h3>
          {pastFrames.length ? (
            <ol>
              {pastFrames.map(({ index, frame: f }) => (
                <li key={f.id}>
                  <button
                    type="button"
                    onClick={() => onRevisit(index)}
                    title={`Revisit step ${index + 1}`}
                  >
                    <code>{f.codeLine}</code>
                    <span>{f.narration.summary}</span>
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p>The trace starts here.</p>
          )}
        </section>
      )}
      {showFrame && (
        <details className="studio-adjacent-steps">
          <summary>
            Adjacent steps{" "}
            <span>{practicing ? "Before" : "Before / after"}</span>
          </summary>
          <dl aria-label="Adjacent steps" tabIndex={0}>
            {!previousFrame && (
              <div>
                <dt>Before</dt>
                <dd>Start of the trace.</dd>
              </div>
            )}
            {previousFrame && (
              <div>
                <dt>
                  Before <code>{previousFrame.codeLine}</code>
                </dt>
                <dd>{previousFrame.narration.summary}</dd>
              </div>
            )}
            {!practicing && !nextFrame && (
              <div>
                <dt>After</dt>
                <dd>End of the trace.</dd>
              </div>
            )}
            {!practicing && nextFrame && (
              <div>
                <dt>
                  After <code>{nextFrame.codeLine}</code>
                </dt>
                <dd>{nextFrame.narration.summary}</dd>
              </div>
            )}
          </dl>
        </details>
      )}
    </aside>
  )
}

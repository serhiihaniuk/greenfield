import {
  ArrowRight,
  BookOpen,
  CornerDownRight,
  ShieldAlert,
  Target,
} from "lucide-react"
import type { Frame, NarrationClause } from "@/domains/projection/types"
import type { CodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"
import { NarrationSegments } from "@/shared/visualization/views/narration-view"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { getFieldNote } from "./field-notes"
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
}: ExecutionInspectorProps) {
  const note = lessonId ? getFieldNote(lessonId) : undefined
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
  const showInvariant = Boolean(note && invariant !== headline)
  const showReason = Boolean(
    reason && reason !== headline && (!showInvariant || reason !== invariant)
  )
  const showImplication = Boolean(
    implication &&
    implication !== headline &&
    (!showReason || implication !== reason) &&
    (!showInvariant || implication !== invariant)
  )
  return (
    <aside
      className="studio-inspector"
      aria-label="Execution inspector"
      data-testid="reference-column"
    >
      <div className="studio-rail-head">
        <span className="studio-eyebrow">Execution</span>
        <span className="studio-inspector-count">
          {showFrame
            ? `${String(frameIndex + 1).padStart(2, "0")} / ${String(frameCount).padStart(2, "0")}`
            : "—"}
        </span>
      </div>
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
          </div>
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
          {showReason && narration.reason ? (
            <p className="studio-step-reason">
              <Clause clause={narration.reason} />
            </p>
          ) : null}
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
        </section>
      ) : (
        !blockedMessage && (
          <p className="studio-empty-inspector">
            Start a lesson to inspect the execution.
          </p>
        )
      )}

      {showInvariant && note && (
        <section className="studio-inspector-invariant" aria-label="Invariant">
          <div className="studio-section-heading">
            <Target size={15} aria-hidden="true" />
            <h3>Invariant</h3>
            <BookOpen
              size={13}
              aria-hidden="true"
              className="studio-invariant-icon"
            />
          </div>
          <p>{note.anchor}</p>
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
            <ArrowRight size={14} aria-hidden="true" />
            <h3>
              {statePrimitives.length === 1 &&
              statePrimitives[0].kind === "state" &&
              statePrimitives[0].title
                ? statePrimitives[0].title
                : "State"}
            </h3>
          </div>
          <div data-testid="support-primitives-region">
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
      {showFrame && (previousFrame || (!practicing && nextFrame)) && (
        <details className="studio-adjacent-steps">
          <summary>
            Adjacent steps{" "}
            <span>{practicing ? "Before" : "Before / after"}</span>
          </summary>
          <dl aria-label="Adjacent steps">
            {previousFrame && (
              <div>
                <dt>
                  Before <code>{previousFrame.codeLine}</code>
                </dt>
                <dd>{previousFrame.narration.summary}</dd>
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

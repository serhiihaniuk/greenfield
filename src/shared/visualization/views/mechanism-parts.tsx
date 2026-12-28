import type {
  AnnotationSpec,
  HighlightSpec,
  HighlightTone,
} from "@/entities/visualization/types"
import { cn } from "@/shared/lib/utils"
import {
  annotationToneClasses,
  highlightToneClasses,
} from "@/shared/visualization/semantic-tokens"
import "./mechanism.css"

export function MechanismAnnotations({
  annotations,
}: {
  annotations: AnnotationSpec[]
}) {
  // Stable space keeps pointer anchors independent from a transient annotation.
  return (
    <div className="mechanism-annotation" data-annotation-slot>
      {annotations.map((annotation) => (
        <span
          className={cn(
            "rounded-sm border px-1 py-0.5",
            annotationToneClasses[annotation.tone ?? "default"]
          )}
          key={annotation.id}
        >
          {annotation.text}
        </span>
      ))}
    </div>
  )
}

export function MechanismDirection({
  start,
  end,
}: {
  start?: string
  end?: string
}) {
  if (!start && !end) return null
  return (
    <div className="mechanism-direction">
      <span>{start}</span>
      <i aria-hidden="true" />
      <span>{end}</span>
    </div>
  )
}

const toneLabels: Record<HighlightTone, string> = {
  default: "Neutral",
  active: "Active",
  compare: "Comparing",
  candidate: "Candidate",
  done: "Done",
  found: "Found",
  error: "Rejected",
  memo: "Memoized",
  base: "Base",
  mutated: "Changed",
  dim: "Inactive",
}

export function MechanismLegend({
  highlights,
}: {
  highlights: HighlightSpec[]
}) {
  const tones = Array.from(
    new Set(highlights.map((highlight) => highlight.tone))
  ).filter((tone) => tone !== "default")
  if (!tones.length) return null
  return (
    <div className="mechanism-legend" aria-label="Cell states">
      {tones.map((tone) => (
        <span key={tone}>
          <b
            aria-hidden
            className={cn("mechanism-legend-dot", highlightToneClasses[tone])}
            data-highlight-tone={tone}
          />
          {toneLabels[tone]}
        </span>
      ))}
    </div>
  )
}

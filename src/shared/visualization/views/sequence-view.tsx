import { trackStyle } from "./mechanism-sizing"
import { MechanismAnnotations, MechanismDirection } from "./mechanism-parts"
import type { SequencePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { HighlightSpec } from "@/entities/visualization/types"
import { cn } from "@/shared/lib/utils"
import {
  PointerLayer,
  usePointerAnchorRegistry,
} from "@/shared/visualization/pointer-overlay"
import { BoundaryTrackView } from "./boundary-track-view"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import {
  emphasisClasses,
  highlightToneClasses,
} from "@/shared/visualization/semantic-tokens"

export function SequenceView({
  primitive,
}: {
  primitive: SequencePrimitiveFrameState
}) {
  const { rootRef, registerTarget, anchors } = usePointerAnchorRegistry()
  const highlightMap = new Map<string, HighlightSpec>(
    (primitive.highlights ?? []).map((highlight) => [
      highlight.targetId,
      highlight,
    ])
  )
  if (primitive.data.boundaryTrack)
    return (
      <PrimitiveShell primitive={primitive} className="boundary-primitive">
        <BoundaryTrackView primitive={primitive} />
      </PrimitiveShell>
    )
  const labeledEnds = Boolean(
    primitive.data.leadingLabel &&
    primitive.data.trailingLabel &&
    [primitive.data.leadingLabel, primitive.data.trailingLabel].every((label) =>
      primitive.pointers?.some(
        (pointer) => pointer.label.toLowerCase() === label.toLowerCase()
      )
    )
  )
  return (
    <PrimitiveShell primitive={primitive} className="linear-primitive">
      <div className="linear-sequence-body">
        <MechanismDirection
          start={labeledEnds ? undefined : primitive.data.leadingLabel}
          end={labeledEnds ? undefined : primitive.data.trailingLabel}
        />
        <div className="mechanism-scroll">
          <div
            ref={rootRef}
            className="mechanism-track"
            data-track-kind="sequence"
            data-ordered-output={
              primitive.data.leadingLabel === "first" &&
              primitive.data.trailingLabel === "latest"
            }
            data-has-pointers={Boolean(primitive.pointers?.length)}
            data-has-annotations={Boolean(primitive.annotations?.length)}
            style={trackStyle(primitive.data.items.length)}
          >
            <PointerLayer
              pointers={primitive.pointers ?? []}
              anchors={anchors}
              scopeId={primitive.id}
            />
            {primitive.data.items.length === 0 ? (
              <div className="mechanism-empty">Sequence is empty</div>
            ) : (
              primitive.data.items.map((item) => {
                const highlight = highlightMap.get(item.id)

                return (
                  <div
                    key={item.id}
                    ref={registerTarget(item.id)}
                    className="mechanism-slot"
                  >
                    <div
                      className={cn(
                        "mechanism-cell",
                        highlight
                          ? highlightToneClasses[highlight.tone]
                          : highlightToneClasses.default,
                        highlight?.emphasis
                          ? emphasisClasses[highlight.emphasis]
                          : emphasisClasses.normal
                      )}
                      data-highlight-tone={highlight?.tone ?? "default"}
                    >
                      <span
                        className="mechanism-value"
                        title={String(item.label)}
                        tabIndex={String(item.label).length > 5 ? 0 : undefined}
                      >
                        {item.label}
                      </span>
                      {item.detail ? (
                        <span className="mechanism-detail" title={item.detail}>
                          {item.detail}
                        </span>
                      ) : null}
                    </div>
                    <MechanismAnnotations
                      annotations={(primitive.annotations ?? []).filter(
                        (a) => a.targetId === item.id
                      )}
                    />
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>
    </PrimitiveShell>
  )
}

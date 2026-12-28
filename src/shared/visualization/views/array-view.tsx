import { trackStyle } from "./mechanism-sizing"
import { MechanismAnnotations, MechanismLegend } from "./mechanism-parts"
import { LayoutGroup, motion } from "motion/react"

import type { ArrayPrimitiveFrameState } from "@/entities/visualization/primitives"
import type { HighlightSpec } from "@/entities/visualization/types"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import {
  PointerLayer,
  usePointerAnchorRegistry,
} from "@/shared/visualization/pointer-overlay"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import {
  emphasisClasses,
  highlightToneClasses,
} from "@/shared/visualization/semantic-tokens"

export function ArrayView({
  primitive,
}: {
  primitive: ArrayPrimitiveFrameState
}) {
  const { animateTravel, transitions } = useMotionContract()
  const { rootRef, registerTarget, anchors } = usePointerAnchorRegistry()
  const highlightMap = new Map<string, HighlightSpec>(
    (primitive.highlights ?? []).map((highlight) => [
      highlight.targetId,
      highlight,
    ])
  )
  return (
    <PrimitiveShell primitive={primitive} className="linear-primitive">
      <div className="mechanism-scroll">
        <LayoutGroup id={`${primitive.id}-array`}>
          <div
            ref={rootRef}
            className="mechanism-track"
            data-track-kind="array"
            data-has-pointers={Boolean(primitive.pointers?.length)}
            data-has-annotations={Boolean(primitive.annotations?.length)}
            style={trackStyle(primitive.data.cells.length)}
          >
            <PointerLayer
              pointers={primitive.pointers ?? []}
              anchors={anchors}
              scopeId={primitive.id}
            />
            {primitive.data.cells.map((cell) => {
              const highlight = highlightMap.get(cell.id)

              return (
                <div
                  key={cell.id}
                  ref={registerTarget(cell.id)}
                  className="mechanism-slot"
                >
                  <motion.div
                    transition={transitions.highlight}
                    animate={
                      animateTravel
                        ? { scale: highlight?.emphasis === "strong" ? 1.06 : 1 }
                        : undefined
                    }
                    className={cn(
                      "mechanism-cell",
                      "transition-[background-color,border-color,box-shadow,transform] duration-200 ease-out",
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
                      title={String(cell.value)}
                      tabIndex={String(cell.value).length > 5 ? 0 : undefined}
                    >
                      {cell.value}
                    </span>
                  </motion.div>

                  <div className="mechanism-index">{cell.index}</div>
                  <MechanismAnnotations
                    annotations={(primitive.annotations ?? []).filter(
                      (a) => a.targetId === cell.id
                    )}
                  />
                </div>
              )
            })}
          </div>
        </LayoutGroup>
      </div>
      <MechanismLegend highlights={primitive.highlights ?? []} />
    </PrimitiveShell>
  )
}

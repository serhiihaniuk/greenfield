import { trackStyle } from "./mechanism-sizing"
import "./mechanism.css"
import { LayoutGroup, motion } from "motion/react"

import type { QueuePrimitiveFrameState } from "@/entities/visualization/primitives"
import type {
  ExecutionTokenStyle,
  HighlightSpec,
  PointerSpec,
  PointerTone,
} from "@/entities/visualization/types"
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

const tokenStyleToPointerTone: Record<ExecutionTokenStyle, PointerTone> = {
  "accent-1": "primary",
  "accent-2": "secondary",
  "accent-3": "compare",
  "accent-4": "special",
  success: "success",
  warning: "error",
  error: "error",
  muted: "primary",
}

export function QueueView({
  primitive,
}: {
  primitive: QueuePrimitiveFrameState
}) {
  const { animateTravel, transitions } = useMotionContract()
  const { rootRef, registerTarget, anchors } = usePointerAnchorRegistry()

  // Derive pointers from item-level token info (same pattern as array pointers)
  const pointers: PointerSpec[] = [
    ...(primitive.pointers ?? []),
    ...primitive.data.items
      .filter((item) => item.tokenId && item.tokenStyle && item.tokenLabel)
      .map((item) => ({
        id: item.tokenId!,
        targetId: item.id,
        label: item.tokenLabel!,
        tone: tokenStyleToPointerTone[item.tokenStyle!],
      })),
  ]

  // Map item status → highlight spec for consistent cell coloring
  const highlightMap = new Map<string, HighlightSpec>(
    [
      ...(primitive.highlights ?? []),
      ...primitive.data.items
        .filter((item) => item.status === "active" || item.status === "done")
        .map(
          (item): HighlightSpec => ({
            targetId: item.id,
            tone: item.status === "active" ? "active" : "done",
            emphasis: item.status === "active" ? "strong" : "normal",
          })
        ),
    ].map((h) => [h.targetId, h])
  )

  return (
    <PrimitiveShell primitive={primitive} className="linear-primitive">
      <div className="linear-queue-body">
        <div className="mechanism-scroll">
          <LayoutGroup id={`${primitive.id}-queue`}>
            <div
              ref={rootRef}
              className="mechanism-track"
              data-track-kind="queue"
              data-wide-labels={primitive.data.items.some(
                (item) => item.label.length > 3
              )}
              data-has-pointers={Boolean(pointers.length)}
              data-has-annotations={primitive.data.items.some((item) =>
                Boolean(item.annotation)
              )}
              style={trackStyle(primitive.data.items.length)}
            >
              <PointerLayer
                pointers={pointers}
                anchors={anchors}
                scopeId={primitive.id}
              />
              {primitive.data.items.length === 0 ? (
                <div className="mechanism-empty" data-testid="queue-empty">
                  Queue is empty
                </div>
              ) : (
                primitive.data.items.map((item, index) => {
                  const isFront = index === 0
                  const isBack = index === primitive.data.items.length - 1
                  const queuePosition =
                    isFront && isBack
                      ? "both"
                      : isFront
                        ? "front"
                        : isBack
                          ? "back"
                          : "middle"
                  const highlight = highlightMap.get(item.id)
                  const endpointAnnotation =
                    (isFront &&
                      item.annotation?.toLowerCase() ===
                        (primitive.data.frontLabel ?? "front").toLowerCase()) ||
                    (isBack &&
                      item.annotation?.toLowerCase() ===
                        (primitive.data.backLabel ?? "back").toLowerCase())

                  return (
                    <motion.div
                      key={item.id}
                      layout={animateTravel ? "position" : false}
                      initial={false}
                      data-queue-item-id={item.id}
                      data-queue-position={queuePosition}
                      transition={
                        item.status === "active"
                          ? transitions.pointer
                          : transitions.layout
                      }
                      ref={registerTarget(item.id)}
                      className="mechanism-slot"
                    >
                      <motion.div
                        transition={transitions.highlight}
                        animate={
                          animateTravel
                            ? {
                                scale:
                                  highlight?.emphasis === "strong" ? 1.06 : 1,
                              }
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
                          title={String(item.label)}
                          tabIndex={
                            String(item.label).length > 5 ? 0 : undefined
                          }
                        >
                          {item.label}
                        </span>
                        {item.detail ? (
                          <span
                            className="mechanism-detail"
                            title={item.detail}
                          >
                            {item.detail}
                          </span>
                        ) : null}
                      </motion.div>

                      <div
                        className="mechanism-queue-position"
                        aria-label={
                          queuePosition === "both"
                            ? "Front and back"
                            : queuePosition === "middle"
                              ? undefined
                              : queuePosition
                        }
                      >
                        {isFront && (
                          <span data-queue-end="front">
                            {primitive.data.frontLabel ?? "front"}
                          </span>
                        )}
                        {isBack && (
                          <span data-queue-end="back">
                            {primitive.data.backLabel ?? "back"}
                          </span>
                        )}
                      </div>
                      <div className="mechanism-queue-annotation">
                        {item.annotation && !endpointAnnotation
                          ? item.annotation
                          : null}
                      </div>
                    </motion.div>
                  )
                })
              )}
            </div>
          </LayoutGroup>
        </div>
      </div>
    </PrimitiveShell>
  )
}

import "./mechanism.css"
import { AnimatePresence, motion } from "motion/react"

import type { StatePrimitiveFrameState } from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import {
  executionTokenRowClasses,
  executionTokenTextClasses,
} from "@/shared/visualization/semantic-tokens"

export function StateView({
  primitive,
}: {
  primitive: StatePrimitiveFrameState
}) {
  const { animateTravel, transitions } = useMotionContract()

  return (
    <PrimitiveShell primitive={primitive} className="telemetry-primitive">
      <div className="telemetry-state">
        {primitive.data.values.map((entry) => (
          <motion.div
            key={entry.label}
            layout={animateTravel}
            transition={transitions.layout}
            className={cn(
              "telemetry-state-row",
              entry.tokenStyle && executionTokenRowClasses[entry.tokenStyle]
            )}
            data-token-id={entry.tokenId}
          >
            <div className="min-w-0">
              <span
                className={cn(
                  "telemetry-state-label",
                  entry.tokenStyle &&
                    executionTokenTextClasses[entry.tokenStyle]
                )}
              >
                {entry.tokenStyle ? (
                  <ExecutionTokenMark
                    label={entry.label}
                    style={entry.tokenStyle}
                    variant="text"
                  />
                ) : (
                  entry.label
                )}
              </span>
              <span
                className={cn(
                  "telemetry-state-value relative text-foreground",
                  entry.tokenStyle &&
                    executionTokenTextClasses[entry.tokenStyle]
                )}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={`${entry.label}-${String(entry.value)}`}
                    initial={
                      animateTravel
                        ? { opacity: 0, y: 8, filter: "blur(2px)" }
                        : false
                    }
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={
                      animateTravel
                        ? { opacity: 0, y: -8, filter: "blur(2px)" }
                        : { opacity: 0 }
                    }
                    transition={transitions.valueCommit}
                  >
                    {String(entry.value)}
                  </motion.span>
                </AnimatePresence>
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </PrimitiveShell>
  )
}

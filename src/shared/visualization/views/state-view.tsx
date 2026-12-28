import "./mechanism.css"
import { motion } from "motion/react"

import type { StatePrimitiveFrameState } from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { executionTokenTextClasses } from "@/shared/visualization/semantic-tokens"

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
            className="telemetry-state-row"
            data-token-id={entry.tokenId}
          >
            <div className="min-w-0">
              <span
                title={entry.label}
                tabIndex={entry.label.length > 10 ? 0 : undefined}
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
                title={String(entry.value)}
                tabIndex={String(entry.value).length > 5 ? 0 : undefined}
                className={cn(
                  "telemetry-state-value relative text-foreground",
                  entry.tokenStyle &&
                    executionTokenTextClasses[entry.tokenStyle]
                )}
              >
                <motion.span
                  className="telemetry-state-current"
                  key={`${entry.label}-${String(entry.value)}`}
                  initial={
                    animateTravel
                      ? { opacity: 0, y: 8, filter: "blur(2px)" }
                      : false
                  }
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={transitions.valueCommit}
                >
                  {String(entry.value)}
                </motion.span>
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </PrimitiveShell>
  )
}

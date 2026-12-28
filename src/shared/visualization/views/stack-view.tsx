import "./mechanism.css"
import { LayoutGroup, motion } from "motion/react"

import type { StackPrimitiveFrameState } from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { executionTokenTextClasses } from "@/shared/visualization/semantic-tokens"

export function StackView({
  primitive,
}: {
  primitive: StackPrimitiveFrameState
}) {
  const { animateTravel, transitions } = useMotionContract()

  return (
    <PrimitiveShell primitive={primitive} className="telemetry-primitive">
      <div className="telemetry-stack">
        <div className="mechanism-direction">
          {primitive.data.topLabel ?? "Top"}
        </div>
        <div className="telemetry-stack-scroll">
          {primitive.data.frames.length === 0 && (
            <div className="mechanism-empty">Stack is empty</div>
          )}
          <LayoutGroup id={`${primitive.id}-stack`}>
            {primitive.data.frames.map((frame) => (
              <motion.div
                key={frame.id}
                layout={animateTravel ? "position" : false}
                initial={false}
                data-stack-frame-id={frame.id}
                transition={
                  frame.status === "active"
                    ? transitions.pointer
                    : transitions.layout
                }
                className="relative"
              >
                <div
                  className={cn(
                    "telemetry-stack-item",
                    frame.status === "active" &&
                      "border-cyan-400/60 bg-cyan-400/10",
                    frame.status === "waiting" &&
                      "border-border/70 bg-muted/24",
                    frame.status === "done" &&
                      "border-emerald-500/45 bg-emerald-500/8",
                    frame.status === "archived" &&
                      "border-border/50 bg-muted/15 opacity-75"
                  )}
                  data-token-id={frame.tokenId}
                  data-stack-status={frame.status}
                >
                  <div className="telemetry-stack-content">
                    <div className="telemetry-stack-main">
                      <div
                        className={cn(
                          "font-mono text-sm font-semibold break-words",
                          frame.tokenStyle &&
                            executionTokenTextClasses[frame.tokenStyle]
                        )}
                      >
                        {frame.tokenStyle ? (
                          <ExecutionTokenMark
                            label={frame.label}
                            style={frame.tokenStyle}
                            variant="text"
                          />
                        ) : (
                          frame.label
                        )}
                      </div>
                      {frame.detail ? (
                        <motion.div
                          layout={animateTravel}
                          transition={transitions.highlight}
                          className="telemetry-stack-detail text-muted-foreground"
                        >
                          {frame.detail}
                        </motion.div>
                      ) : null}
                    </div>
                    <div className="telemetry-stack-status font-mono text-[11px] text-muted-foreground">
                      <span>{frame.annotation ?? frame.status}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </LayoutGroup>
        </div>
      </div>
    </PrimitiveShell>
  )
}

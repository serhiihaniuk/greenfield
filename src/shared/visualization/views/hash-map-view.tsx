import "./mechanism.css"
import type { HashMapPrimitiveFrameState } from "@/entities/visualization/primitives"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { cn } from "@/shared/lib/utils"

const statusClasses = {
  default: "border-border/70 bg-muted/18",
  memo: "border-violet-400/45 bg-violet-400/10",
  read: "border-sky-400/45 bg-sky-400/10",
  write: "border-amber-400/45 bg-amber-400/10",
  pending: "border-border/50 bg-muted/8",
  done: "border-emerald-500/45 bg-emerald-500/8",
} as const

const valueClasses = {
  default: "text-foreground",
  memo: "text-violet-800 dark:text-violet-200",
  read: "text-sky-800 dark:text-sky-200",
  write: "text-amber-800 dark:text-amber-200",
  pending: "text-muted-foreground/40",
  done: "text-emerald-800 dark:text-emerald-200",
} as const

export function HashMapView({
  primitive,
}: {
  primitive: HashMapPrimitiveFrameState
}) {
  return (
    <PrimitiveShell primitive={primitive} className="telemetry-primitive">
      <div className="telemetry-map">
        <div className="telemetry-map-row telemetry-map-head">
          <span>Key</span>
          <span />
          <span>Value</span>
          <span />
        </div>
        {primitive.data.entries.length === 0 && (
          <div className="mechanism-empty">Table is empty</div>
        )}
        {primitive.data.entries.map((entry) => (
          <div
            key={entry.id}
            data-map-status={entry.status}
            className={cn("telemetry-map-row", statusClasses[entry.status])}
          >
            <span className="min-w-0 font-semibold break-words tabular-nums">
              {entry.key}
            </span>
            <span className="text-[10px] leading-none text-muted-foreground/40">
              →
            </span>
            <span
              className={cn(
                "font-semibold tabular-nums",
                valueClasses[entry.status]
              )}
            >
              {entry.value === null ? "—" : entry.value}
            </span>
            {entry.annotation || entry.status !== "default" ? (
              <span className="ml-auto text-[10px] break-words text-muted-foreground">
                {entry.annotation ?? entry.status}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </PrimitiveShell>
  )
}

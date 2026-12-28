import "./mechanism.css"
import type { SequencePrimitiveFrameState } from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import {
  PointerLayer,
  usePointerAnchorRegistry,
} from "@/shared/visualization/pointer-overlay"
import { highlightToneClasses } from "@/shared/visualization/semantic-tokens"

const boundaryStyles = {
  reachable: { label: "true", tone: "found" },
  blocked: { label: "false", tone: "error" },
  pending: { label: "?", tone: "dim" },
} as const

export function BoundaryTrackView({
  primitive,
}: {
  primitive: SequencePrimitiveFrameState
}) {
  const track = primitive.data.boundaryTrack!
  const columns = track.symbols.length * 2 + 1
  const pointers = primitive.pointers ?? []
  const { rootRef, registerTarget, anchors } = usePointerAnchorRegistry()

  return (
    <div
      data-testid="sequence-boundary-track"
      className="boundary-mechanism grid min-w-0 gap-3 py-1 sm:gap-4"
    >
      {track.context && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-medium text-muted-foreground">
            {track.context.label}
          </span>
          {track.context.items.length ? (
            track.context.items.map((item, index) => (
              <span
                key={index}
                className="boundary-dictionary-word font-mono text-sm text-foreground"
              >
                {item}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted-foreground">∅</span>
          )}
        </div>
      )}
      <div
        className="boundary-ruler overflow-x-auto p-2 sm:p-4"
        data-testid="boundary-track-scroll"
      >
        <div
          ref={rootRef}
          className="boundary-grid relative grid items-center gap-y-1 px-2 pt-9 pb-2 sm:pt-10"
          style={{
            gridTemplateColumns: `repeat(${columns}, minmax(28px, 1fr))`,
            minWidth: columns * 28 + 16,
          }}
        >
          <PointerLayer
            pointers={pointers}
            anchors={anchors}
            scopeId={primitive.id}
          />
          {track.boundaries.map((boundary, index) => {
            const style = boundaryStyles[boundary.status]
            const atBoundary = pointers.filter(
              (pointer) => pointer.targetId === boundary.id
            )
            return (
              <div
                key={boundary.id}
                ref={registerTarget(boundary.id)}
                style={{ gridColumn: index * 2 + 1, gridRow: "1 / 5" }}
                className="grid grid-rows-subgrid items-center self-stretch"
              >
                <div className="flex items-center justify-center">
                  <span className="font-mono text-xs font-medium text-muted-foreground sm:text-sm">
                    {index}
                  </span>
                </div>
                <div className="flex h-12 items-center justify-center sm:h-16">
                  <div
                    className={cn(
                      "h-full w-px bg-border",
                      atBoundary.length > 0 && "w-0.5 bg-cyan-400/80"
                    )}
                  />
                </div>
                <div
                  aria-label={`Boundary ${index}: ${boundary.status}, ${style.label}`}
                  data-testid={`track-boundary-${index}`}
                  data-boundary-status={boundary.status}
                  data-highlight-tone={style.tone}
                  className={cn(
                    "boundary-status mx-auto flex h-8 w-full max-w-20 items-center justify-center rounded-sm border font-mono text-[10px] font-semibold sm:h-10 sm:text-sm",
                    highlightToneClasses[style.tone]
                  )}
                >
                  {style.label}
                </div>
                <div className="h-4 text-center font-mono text-[10px] text-muted-foreground">
                  {boundary.parentIndex !== null
                    ? `←${boundary.parentIndex}`
                    : ""}
                </div>
              </div>
            )
          })}
          {track.symbols.map((symbol, index) => {
            const interval = track.intervals.find(
              (item) => index >= item.start && index < item.end
            )
            return (
              <div
                key={index}
                data-testid={`track-symbol-${index}`}
                data-interval-tone={interval?.tone ?? "none"}
                data-highlight-tone={interval?.tone ?? "default"}
                style={{ gridColumn: index * 2 + 2, gridRow: 2 }}
                className={cn(
                  "boundary-symbol mechanism-cell flex items-center justify-center rounded-sm border font-mono text-xl font-bold sm:text-3xl",
                  highlightToneClasses[interval?.tone ?? "default"]
                )}
              >
                {symbol}
              </div>
            )
          })}
          {track.intervals.map((interval, index) => (
            <div
              key={index}
              data-testid={`track-interval-${index}`}
              data-highlight-tone={interval.tone}
              aria-label={`Interval ${interval.start} to ${interval.end}: ${interval.label}`}
              style={{
                gridColumn: `${2 * interval.start + 1} / ${2 * interval.end + 2}`,
                gridRow: 5,
                marginInline: `${50 / (2 * (interval.end - interval.start) + 1)}%`,
              }}
              className={cn(
                "boundary-interval min-w-0 px-0.5 text-center font-mono text-[11px] font-bold sm:text-sm",
                highlightToneClasses[interval.tone]
              )}
            >
              {interval.label}
            </div>
          ))}
        </div>
        <div className="boundary-state-legend flex flex-wrap justify-between gap-2 pt-1 text-[10px] text-muted-foreground sm:text-xs">
          <span>Boundary state</span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(boundaryStyles).map(([name, style]) => (
              <span
                key={name}
                data-highlight-tone={style.tone}
                className={cn(
                  "boundary-legend px-1.5 py-0.5",
                  highlightToneClasses[style.tone]
                )}
              >
                {style.label} · {name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="boundary-observation">
        <div className="boundary-evidence-grid">
          {track.evidence.map((item) => (
            <div
              key={item.label}
              data-highlight-tone={item.tone}
              className={cn(
                "boundary-evidence min-w-0",
                highlightToneClasses[item.tone]
              )}
            >
              <p className="boundary-evidence-label">{item.label}</p>
              <p className="boundary-evidence-value font-mono text-sm font-semibold sm:text-lg">
                {item.value}
              </p>
            </div>
          ))}
        </div>
        <div className="boundary-witness font-mono text-sm font-medium text-foreground sm:text-base">
          {primitive.data.trailingLabel}
        </div>
      </div>
    </div>
  )
}

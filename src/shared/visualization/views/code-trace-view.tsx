import {
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { ArrowLeftRight, Braces, WrapText } from "lucide-react"
import { LayoutGroup, motion } from "motion/react"

import type { CodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import {
  PrimitiveRoleContext,
  PrimitiveShell,
} from "@/shared/visualization/primitive-shell"

export function CodeTraceView({
  primitive,
}: {
  primitive: CodeTracePrimitiveFrameState
}) {
  const role = useContext(PrimitiveRoleContext)
  const { animateTravel, transitions } = useMotionContract()
  const waiting = new Set(primitive.data.waitingLineIds ?? [])
  const returned = new Set(primitive.data.returnedLineIds ?? [])
  const viewport = useRef<HTMLDivElement>(null)
  const [wrap, setWrap] = useState(true)
  const isInspector = role === "reference"
  const wrapLines = isInspector && wrap
  const lines = primitive.data.lines

  useEffect(() => {
    const pane = viewport.current
    if (!pane) return

    const revealActiveLine = () => {
      const row = pane.querySelector<HTMLElement>('[aria-current="step"]')
      if (!row || pane.clientHeight === 0) return
      // Layout positions stay stable even while Motion animates row transforms.
      // The pane is the positioned containing block, so this offset is local.
      const top = row.offsetTop
      const bottom = top + row.offsetHeight
      if (top < pane.scrollTop || bottom > pane.scrollTop + pane.clientHeight) {
        // If a wrapped line itself exceeds the pane, start at the line rather
        // than centering and hiding its opening statement.
        pane.scrollTop = Math.max(
          0,
          row.offsetHeight >= pane.clientHeight
            ? top
            : top - (pane.clientHeight - row.offsetHeight) / 2
        )
      }
    }

    // The inspector changes height with each narration/viewport. Re-evaluate
    // after layout and when the pane is resized, not only when the line ID changes.
    let raf = requestAnimationFrame(() => {
      revealActiveLine()
      raf = requestAnimationFrame(revealActiveLine)
    })
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(revealActiveLine)
    observer?.observe(pane)
    const active = pane.querySelector<HTMLElement>('[aria-current="step"]')
    if (active) observer?.observe(active)
    revealActiveLine()
    return () => {
      cancelAnimationFrame(raf)
      observer?.disconnect()
    }
  }, [primitive.data.activeLineId, wrapLines])

  return (
    <PrimitiveShell primitive={primitive}>
      {isInspector && (
        <div className="studio-code-toolbar">
          <Braces size={15} aria-hidden="true" />
          <h3>Source</h3>
          <span className="studio-code-current">
            {primitive.data.activeLineId ?? "—"}
          </span>
          <button
            type="button"
            className="studio-code-wrap"
            aria-label="Wrap source lines"
            aria-pressed={wrapLines}
            title={
              wrapLines
                ? "Disable source line wrapping"
                : "Wrap long source lines"
            }
            onClick={() => {
              if (viewport.current) viewport.current.scrollLeft = 0
              setWrap((value) => !value)
            }}
          >
            <WrapText size={15} aria-hidden="true" />
            <span>Wrap</span>
          </button>
        </div>
      )}
      <div
        ref={viewport}
        tabIndex={isInspector ? 0 : undefined}
        role={isInspector ? "region" : undefined}
        aria-label={isInspector ? "Source listing" : undefined}
        data-wrap={wrapLines}
        className={cn(
          "studio-code-pane dark relative overflow-auto rounded-lg border border-border/70 p-3 font-mono text-sm",
          role === "reference" ? "min-h-0 flex-1" : "h-76 xl:h-92"
        )}
        style={{
          background:
            primitive.data.background ??
            "linear-gradient(180deg, rgba(15,23,34,1) 0%, rgba(20,28,43,1) 100%)",
        }}
      >
        <LayoutGroup id={`${primitive.id}-code-trace`}>
          <div
            className={cn(
              "studio-code-lines grid gap-1",
              wrapLines ? "min-w-0" : "min-w-max"
            )}
          >
            {lines.map((line) => {
              const isActive = primitive.data.activeLineId === line.id
              const indent =
                line.tokens
                  .map((token) => token.content)
                  .join("")
                  .match(/^\s*/)?.[0]
                  .replace(/\t/g, "  ").length ?? 0

              return (
                <motion.div
                  key={line.id}
                  data-code-line={line.id}
                  aria-current={isActive ? "step" : undefined}
                  layout={animateTravel && !isInspector}
                  transition={transitions.layout}
                  className={cn(
                    "studio-code-row relative overflow-hidden rounded-md px-2.5 py-1.5 whitespace-pre",
                    waiting.has(line.id) && "bg-white/5",
                    returned.has(line.id) && "bg-emerald-400/10"
                  )}
                >
                  {isActive ? (
                    <motion.div
                      layoutId={
                        animateTravel && !isInspector
                          ? `${primitive.id}-active-line`
                          : undefined
                      }
                      transition={transitions.pointer}
                      className="studio-code-highlight absolute inset-0 rounded-md border border-white/10 bg-white/8 shadow-[0_0_0_1px_rgba(56,189,248,0.18)]"
                    />
                  ) : null}
                  <div className="studio-code-row-content relative z-10">
                    <span
                      aria-hidden="true"
                      className="studio-code-number mr-3 inline-block w-7 text-right text-white/40"
                    >
                      {line.lineNumber}
                    </span>
                    <span
                      className="studio-code-text"
                      style={
                        {
                          "--code-indent": `${Math.min(indent, 8)}ch`,
                        } as CSSProperties
                      }
                    >
                      {line.tokens.map((token, index) => (
                        <span
                          key={`${line.id}-${index}-${token.content}`}
                          data-token-id={token.tokenId}
                          style={{
                            color:
                              token.color ??
                              primitive.data.foreground ??
                              "#e1e4e8",
                          }}
                        >
                          {token.tokenStyle ? (
                            <ExecutionTokenMark
                              label={token.content}
                              style={token.tokenStyle}
                              variant="text"
                            />
                          ) : (
                            token.content
                          )}
                        </span>
                      ))}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </LayoutGroup>
      </div>
      {isInspector && !wrapLines && (
        <div className="studio-code-scroll-hint">
          <ArrowLeftRight size={12} aria-hidden="true" /> Scroll horizontally
          for full lines
        </div>
      )}
    </PrimitiveShell>
  )
}

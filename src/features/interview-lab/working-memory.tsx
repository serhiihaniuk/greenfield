import type { PrimitiveFrameState } from "@/entities/visualization/types"
import type {
  HashMapPrimitiveFrameState,
  StackPrimitiveFrameState,
} from "@/entities/visualization/primitives"

/** Unfold just the useful sliver of secondary memory alongside the diagram.
 * Row content comes from this frame; pending keys never impersonate a cache. */
export function WorkingMemory({ items }: { items: PrimitiveFrameState[] }) {
  const stack = items.find(
    (p): p is StackPrimitiveFrameState => p.kind === "stack"
  )
  const memo = items.find(
    (p): p is HashMapPrimitiveFrameState => p.kind === "hash-map"
  )
  if (!stack && !memo) return null
  const frames = stack?.data.frames ?? []
  const active = frames.find((f) => f.status === "active")
  const entries = memo?.data.entries.filter((e) => e.value != null) ?? []
  return (
    <div
      className="field-memory"
      aria-label="Working memory summary"
      role="group"
      tabIndex={0}
    >
      {stack && (
        <span>
          <b>Stack</b>
          <code>
            {active?.label ?? (frames.length ? frames[0].label : "empty")}
          </code>
          <small>
            {frames.length} {frames.length === 1 ? "call" : "calls"}
          </small>
        </span>
      )}
      {memo && (
        <span>
          <b>Memo</b>
          <code>
            {entries.length
              ? entries.map((e) => e.key + ":" + e.value).join("  ")
              : "empty"}
          </code>
        </span>
      )}
    </div>
  )
}

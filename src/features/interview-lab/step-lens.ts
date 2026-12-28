import type { Frame } from "@/domains/projection/types"
import type {
  CallTreePrimitiveFrameState,
  QueuePrimitiveFrameState,
  SequencePrimitiveFrameState,
  StackPrimitiveFrameState,
} from "@/entities/visualization/primitives"
import { scalarDeltas } from "@/widgets/lesson-player/studio-stage-model"

/** A small, frame-local explanation of visible evidence. Never read a future
 * frame or execute a lesson-specific algorithm to manufacture causal claims. */
export type LensChange = { label: string; before: string; after: string }
export function stepLens(
  previous: Frame | undefined,
  current: Frame | undefined
): LensChange[] {
  if (!previous || !current) return []
  const changes: LensChange[] = []
  function add(label: string, before: string, after: string) {
    if (before !== after && (before || after))
      changes.push({
        label,
        before: before || "empty",
        after: after || "empty",
      })
  }
  for (const primitive of current.primitives) {
    const old = previous.primitives.find(
      (p) => p.kind === primitive.kind && p.id === primitive.id
    )
    if (!old) continue
    if (primitive.kind === "call-tree") {
      const was = (old as CallTreePrimitiveFrameState).data.nodes
      const now = (primitive as CallTreePrimitiveFrameState).data.nodes
      const label = (n: (typeof now)[number]) => n.stateValue || n.label
      const from = was.find((n) => n.status === "current")
      const to = now.find((n) => n.status === "current")
      if (from && to && from.id !== to.id)
        add("Active call", label(from), label(to))
      for (const n of now) {
        const earlier = was.find((o) => o.id === n.id)
        if (
          !earlier ||
          earlier.returnValue === n.returnValue ||
          n.returnValue == null
        )
          continue
        add(
          label(n),
          earlier.returnValue == null
            ? "awaiting return"
            : String(earlier.returnValue),
          "return " + n.returnValue
        )
      }
    } else if (primitive.kind === "queue") {
      const keys = (q: QueuePrimitiveFrameState) =>
        q.data.items.map((n) => n.label).join(", ")
      add(
        primitive.title ?? "Queue",
        "[" + keys(old as QueuePrimitiveFrameState) + "]",
        "[" + keys(primitive as QueuePrimitiveFrameState) + "]"
      )
    } else if (primitive.kind === "stack") {
      const top = (p: StackPrimitiveFrameState) =>
        p.data.frames.find((n) => n.status === "active")?.label ?? ""
      add(
        "Active stack frame",
        top(old as StackPrimitiveFrameState),
        top(primitive as StackPrimitiveFrameState)
      )
    } else if (primitive.kind === "sequence") {
      const before = (old as SequencePrimitiveFrameState).data.boundaryTrack
      const after = (primitive as SequencePrimitiveFrameState).data
        .boundaryTrack
      if (before && after)
        after.boundaries.forEach((b, i) => {
          const a = before.boundaries[i]
          if (a && a.status !== b.status) add("Prefix " + i, a.status, b.status)
        })
    }
  }
  for (const d of scalarDeltas(previous.primitives, current.primitives))
    add(d.label, String(d.before), String(d.after))
  return changes.slice(0, 3)
}

/** Why the highlighted instruction matters in lessons whose canonical traces
 * predate structured narration. Read only the current event's recorded values. */
export function mechanismReason(
  lessonId: string | undefined,
  frame: Frame | undefined,
  previous?: Frame
) {
  if (!frame) return ""
  const line = frame.codeLine
  const p = frame.narration.sourceValues
  const scalar = (key: string) => {
    const v = p[key]
    return typeof v === "number" || typeof v === "string"
      ? String(v)
      : undefined
  }
  if (lessonId === "coin-change") {
    const amount = scalar("remaining"),
      value = scalar("returnValue") ?? scalar("memoValue")
    if (line === "L5" && amount !== undefined && value !== undefined)
      return `memo[${amount}] already holds ${value}. This call returns the cached answer instead of trying every coin again.`
    if (line === "L3")
      return "A remainder of zero means the chosen coins already make the target. No extra coin is needed."
    if (line === "L4")
      return "This branch overshot the target. Infinity marks it as impossible, so its parent will not choose it."
    if (
      line === "L8" &&
      scalar("childRemaining") !== undefined &&
      scalar("childValue") !== undefined
    )
      return `The subproblem for ${scalar("childRemaining")} is finished. The parent now has its answer (${scalar("childValue")}) and can test that choice.`
    if (line === "L9")
      return "An impossible child cannot improve the best result; only a finite child answer can be extended."
    if (line === "L10") {
      const earlier = previous?.narration.sourceValues
      if (
        previous?.codeLine === "L9" &&
        earlier &&
        p.callId != null &&
        earlier.callId === p.callId &&
        earlier.coin === p.coin &&
        earlier.remaining === p.remaining &&
        typeof earlier.childValue === "number" &&
        typeof p.candidate === "number" &&
        typeof p.remaining === "number" &&
        typeof p.coin === "number"
      ) {
        return `dfs(${p.remaining - p.coin}) returned ${earlier.childValue}. In dfs(${p.remaining}), count the coin just used: ${earlier.childValue} + 1 = ${p.candidate}.`
      }
      return "The child counted coins for the smaller remainder. Add one for the coin that led to that child."
    }
    if (line === "L11")
      return "Only the cheapest valid branch seen so far is carried forward."
    if (line === "L13" && amount !== undefined)
      return `Every coin has been considered for remainder ${amount}. Later calls with the same remainder may reuse this answer.`
    if (line === "L7" && amount !== undefined && scalar("coin") !== undefined)
      return `Choosing ${scalar("coin")} means the child only has to solve ${amount} − ${scalar("coin")}.`
  }
  if (lessonId === "tree-dfs-traversal") {
    if (line === "L4")
      return "A stack removes its newest entry. All older entries wait while this node is visited."
    if (line === "L5")
      return "Preorder records the node before either of its children."
    if (line === "L6")
      return "Push the right child first so that the left child can sit above it on the stack."
    if (line === "L7")
      return "Pushed last, the left child is the next one popped."
  }
  if (lessonId === "house-robber") {
    if (line === "L4")
      return "Taking this house rules out its neighbor. Add its value to the best total from two houses ago."
    if (line === "L5")
      return "Skipping this house leaves the previous best total untouched."
    if (line === "L6")
      return "Take and skip cover every valid choice here. Keep the larger total, not their sum."
    if (line === "L7" || line === "L8")
      return "Slide the two saved totals forward so the next house can compare its take and skip options."
  }
  return ""
}

export function splitEvidence(
  lessonId: string | undefined,
  frame: Frame | undefined
) {
  if (lessonId !== "word-break" || !frame) return undefined
  const { phase, start, end, word, matches, reachable } =
    frame.narration.sourceValues
  if (
    phase !== "candidate" ||
    typeof start !== "number" ||
    typeof end !== "number" ||
    typeof word !== "string" ||
    typeof matches !== "boolean" ||
    typeof reachable !== "boolean"
  )
    return undefined
  return {
    slice: `s[${start}:${end}] = "${word}"`,
    prefix: `dp[${start}] = ${reachable}`,
    match: matches ? "in dictionary" : "not in dictionary",
  }
}

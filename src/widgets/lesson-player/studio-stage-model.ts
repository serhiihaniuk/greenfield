import type { PrimitiveFrameState } from "@/entities/visualization/types"
import type {
  StatePrimitiveFrameState,
  StateValue,
} from "@/entities/visualization/primitives"

export const SPATIAL_KINDS = new Set(["tree", "call-tree", "graph", "grid"])

interface ScenePlan {
  spatial: boolean
  side: PrimitiveFrameState[]
  before: PrimitiveFrameState[]
  after: PrimitiveFrameState[]
}

/** Visual placement only. Every object stays in the same canonical frame. */
export function planScene(
  primary: PrimitiveFrameState[],
  companions: PrimitiveFrameState[],
  context: PrimitiveFrameState[]
): ScenePlan {
  const spatial = primary.some((item) => SPATIAL_KINDS.has(item.kind))
  const side: PrimitiveFrameState[] = []
  const before: PrimitiveFrameState[] = []
  const after: PrimitiveFrameState[] = []
  for (const primitive of [...companions, ...context]) {
    if (spatial && primitive.kind === "stack") side.push(primitive)
    else if (spatial && primitive.kind === "array") before.push(primitive)
    else after.push(primitive)
  }
  return { spatial, side, before, after }
}

/** Array-first lessons benefit from keeping their scalar mechanism state in
 * the same scene. Spatial diagrams retain the inspector's state table;
 * boundary tracks already expose their decision evidence directly. */
export function inlineStateFor(
  primary: PrimitiveFrameState[],
  support: PrimitiveFrameState[],
  companions: PrimitiveFrameState[] = []
) {
  return companions.length === 0 &&
    primary.some((item) => item.kind === "array") &&
    !primary.some((item) => SPATIAL_KINDS.has(item.kind))
    ? support.filter((item) => item.kind === "state")
    : []
}

interface ScalarDelta {
  primitiveId: string
  label: string
  before: StateValue["value"]
  after: StateValue["value"]
  style?: StateValue["tokenStyle"]
}

/** Compare explicitly projected scalar values, not event guesses. At a
 * comparison-only step this can be empty, even when other marks change. */
export function scalarDeltas(
  previous: PrimitiveFrameState[],
  current: PrimitiveFrameState[]
): ScalarDelta[] {
  return current
    .filter(
      (entry): entry is StatePrimitiveFrameState => entry.kind === "state"
    )
    .flatMap((primitive) => {
      const old = previous.find(
        (entry): entry is StatePrimitiveFrameState =>
          entry.id === primitive.id && entry.kind === "state"
      )
      if (!old) return []
      return primitive.data.values.flatMap((value) => {
        const match = old.data.values.find(
          (entry) => entry.label === value.label
        )
        if (!match || match.value === value.value) return []
        return [
          {
            primitiveId: primitive.id,
            label: value.label,
            before: match.value,
            after: value.value,
            style: value.tokenStyle,
          },
        ]
      })
    })
}

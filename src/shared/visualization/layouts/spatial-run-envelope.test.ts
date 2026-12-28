import { describe, expect, it } from "vitest"
import { defineFrame } from "@/domains/projection/types"
import { defineCallTreePrimitiveFrameState } from "@/entities/visualization/primitives"
import { buildSpatialRunEnvelope } from "./spatial-run-envelope"

const root = {
  id: "root",
  label: "dfs",
  stateValue: "hidden-value",
  status: "current" as const,
}
const child = {
  id: "child",
  parentId: "root",
  label: "dfs",
  stateValue: "future-answer",
  status: "solved" as const,
  returnValue: "42",
}
function frame(nodes: (typeof root)[] | (typeof root | typeof child)[]) {
  return defineFrame({
    id: "frame",
    sourceEventId: "event",
    codeLine: "L1",
    visualChangeType: "enter",
    narration: { summary: "Enter" },
    primitives: [
      defineCallTreePrimitiveFrameState({
        id: "calls",
        kind: "call-tree",
        data: { rootId: "root", nodes },
      }),
    ],
    checks: [],
  })
}

describe("spatial run envelope", () => {
  it("reserves first-appearance topology without storing future labels, values, statuses or return values", () => {
    const envelope = buildSpatialRunEnvelope([
      frame([root]),
      frame([root, child]),
    ])
    expect(envelope.get("calls")).toEqual({
      kind: "call-tree",
      nodes: [
        { id: "root", parentId: undefined, depth: undefined },
        { id: "child", parentId: "root", depth: undefined },
      ],
    })
    const serialized = JSON.stringify([...envelope])
    expect(serialized).not.toContain("future-answer")
    expect(serialized).not.toContain("solved")
    expect(serialized).not.toContain("42")
  })
})

import { describe, expect, it } from "vitest"
import { inlineStateFor, planScene, scalarDeltas } from "./studio-stage-model"
import { defineStatePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { PrimitiveFrameState } from "@/entities/visualization/types"

const simple = (kind: PrimitiveFrameState["kind"], id = kind) =>
  ({ kind, id, data: {} }) as PrimitiveFrameState
const state = (lo: number, hi: number, id = "state") =>
  defineStatePrimitiveFrameState({
    kind: "state",
    id,
    data: {
      values: [
        { label: "lo", value: lo, tokenStyle: "accent-1" },
        { label: "hi", value: hi, tokenStyle: "accent-2" },
        { label: "target", value: 7 },
      ],
    },
  })

describe("studio scene planning", () => {
  it("allocates traversal worklists beside the tree and puts ordered output below", () => {
    const stack = simple("stack")
    const output = simple("sequence")
    expect(planScene([simple("tree")], [stack, output], [])).toEqual({
      spatial: true,
      side: [stack],
      before: [],
      after: [output],
    })
  })

  it("keeps heap input before the world, queue after the graph, and recursion aids separate", () => {
    const input = simple("array")
    const queue = simple("queue")
    expect(planScene([simple("tree")], [input], []).before).toEqual([input])
    expect(planScene([simple("graph")], [queue], []).after).toEqual([queue])
    expect(planScene([simple("call-tree")], [], []).side).toEqual([])
  })

  it("moves only standalone array scalar state into the world", () => {
    expect(inlineStateFor([simple("array")], [state(0, 5)])).toHaveLength(1)
    expect(
      inlineStateFor([simple("array")], [state(0, 5)], [simple("queue")])
    ).toEqual([])
    expect(inlineStateFor([simple("sequence")], [state(0, 5)])).toEqual([])
    expect(
      inlineStateFor([simple("tree"), simple("array")], [state(0, 5)])
    ).toEqual([])
  })
})

describe("adjacent frame scalar evidence", () => {
  it("reports actual changed values and preserves execution token style", () => {
    expect(scalarDeltas([state(0, 5)], [state(3, 5)])).toEqual([
      {
        primitiveId: "state",
        label: "lo",
        before: 0,
        after: 3,
        style: "accent-1",
      },
    ])
  })

  it("does not invent a change on the initial frame, an unchanged frame, or a different primitive", () => {
    expect(scalarDeltas([], [state(3, 5)])).toEqual([])
    expect(scalarDeltas([state(3, 5)], [state(3, 5)])).toEqual([])
    expect(scalarDeltas([state(0, 5, "old")], [state(3, 5)])).toEqual([])
  })
})

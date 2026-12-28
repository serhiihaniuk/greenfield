import { describe, expect, it } from "vitest"
import { coinChangeLesson } from "../../../content/lessons/coin-change/lesson"
import { graphBfsLesson } from "../../../content/lessons/graph-bfs/lesson"
import { wordBreakLesson } from "../../../content/lessons/word-break/lesson"
import { mechanismReason, splitEvidence, stepLens } from "./step-lens"

describe("explanations are grounded in the displayed execution", () => {
  it("connects the actual step-25 child, active parent and concrete value", () => {
    const a = coinChangeLesson.approaches[0],
      frames = a.project(a.trace(a.parseInput(a.presets[0].rawInput)), "full")
    expect(mechanismReason("coin-change", frames[24], frames[23])).toContain(
      "dfs(0) returned 0. In dfs(1), count the coin just used: 0 + 1 = 1."
    )
    expect(mechanismReason("coin-change", frames[24], frames[0])).not.toContain(
      "returned 0"
    )
  })
  it("shows a real memo cache hit and which call resumes after it", () => {
    const a = coinChangeLesson.approaches[0]
    const frames = a.project(
      a.trace(a.parseInput(a.presets[0].rawInput)),
      "full"
    )
    const index = frames.findIndex(
      (f) =>
        f.codeLine === "L5" && f.narration.sourceValues.parentCallId != null
    )
    expect(index).toBeGreaterThan(0)
    const f = frames[index],
      p = f.narration.sourceValues
    expect(mechanismReason("coin-change", f)).toContain(
      `memo[${p.remaining}] already holds ${p.returnValue}`
    )
    expect(
      stepLens(frames[index - 1], f).some(
        (d) => d.label === "Active stack frame" && d.before !== d.after
      )
    ).toBe(true)
    expect(stepLens(f, f)).toEqual([])
    expect(stepLens(undefined, f)).toEqual([])
  })
  it("distinguishes an actual BFS enqueue from a narration-only frame", () => {
    const a = graphBfsLesson.approaches[0]
    const fs = a.project(a.trace(a.parseInput(a.presets[0].rawInput)), "full")
    const enqueue = fs
      .flatMap((f, i) => stepLens(fs[i - 1], f))
      .find((d) => d.before === "[D]" && d.after === "[D, E]")
    expect(enqueue?.label).toMatch(/queue/i)
  })
  it("distinguishes membership from a reachable prefix at the tested boundaries", () => {
    const a = wordBreakLesson.approaches[0]
    const fs = a.project(
      a.trace(a.parseInput(JSON.stringify({ s: "zcat", wordDict: ["cat"] }))),
      "full"
    )
    const probe = fs
      .map((f) => splitEvidence("word-break", f))
      .find((d) => d?.slice === 's[1:4] = "cat"')
    expect(probe).toEqual({
      slice: 's[1:4] = "cat"',
      prefix: "dp[1] = false",
      match: "in dictionary",
    })
    expect(splitEvidence("word-break", fs[0])).toBeUndefined()
    expect(splitEvidence("coin-change", fs[0])).toBeUndefined()
  })
})

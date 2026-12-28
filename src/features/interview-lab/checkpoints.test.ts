import { describe, expect, it } from "vitest"
import { binarySearchLesson } from "../../../content/lessons/binary-search/lesson"
import { graphBfsLesson } from "../../../content/lessons/graph-bfs/lesson"
import { houseRobberLesson } from "../../../content/lessons/house-robber/lesson"
import { wordBreakLesson } from "../../../content/lessons/word-break/lesson"
import { coinChangeLesson } from "../../../content/lessons/coin-change/lesson"
import { rottingOrangesLesson } from "../../../content/lessons/rotting-oranges/lesson"
import { treeDfsTraversalLesson } from "../../../content/lessons/tree-dfs-traversal/lesson"
import { maximumDepthLesson } from "../../../content/lessons/maximum-depth/lesson"
import { heapTopKLesson } from "../../../content/lessons/heap-top-k/lesson"
import { slidingWindowMaximumLesson } from "../../../content/lessons/sliding-window-maximum/lesson"
import type { LessonDefinition, ParsedInput } from "@/domains/lessons/types"
import { buildCheckpoints } from "./checkpoints"

function run<T extends ParsedInput>(lesson: LessonDefinition<T>, raw: string) {
  const approach = lesson.approaches[0]
  const events = approach.trace(approach.parseInput(raw))
  const frames = approach.project(events, "full")
  const questions = buildCheckpoints(lesson.id, events, frames)
  return { events, frames, questions }
}

describe("trace-backed checkpoints", () => {
  for (const lesson of [
    binarySearchLesson,
    graphBfsLesson,
    houseRobberLesson,
    wordBreakLesson,
    coinChangeLesson,
    rottingOrangesLesson,
    treeDfsTraversalLesson,
    maximumDepthLesson,
    heapTopKLesson,
    slidingWindowMaximumLesson,
  ]) {
    it(`uses real frames and distinct choices for ${lesson.id} presets`, () => {
      for (const preset of lesson.approaches[0].presets) {
        const { frames, events, questions } = run(
          lesson as LessonDefinition,
          preset.rawInput
        )
        if (preset.id === "empty-string") {
          expect(questions).toEqual([])
          continue
        }
        expect(questions.length).toBeGreaterThanOrEqual(2)
        expect(questions.length).toBeLessThanOrEqual(4)
        expect(new Set(questions.map((q) => q.id)).size).toBe(questions.length)
        for (const [i, q] of questions.entries()) {
          expect(q.before).toBeGreaterThanOrEqual(0)
          expect(q.after).toBeGreaterThan(q.before)
          expect(q.after).toBeLessThan(frames.length)
          expect(frames[q.after].sourceEventId).not.toBe(
            frames[q.before].sourceEventId
          )
          expect(
            events.some((e) => e.id === frames[q.after].sourceEventId)
          ).toBe(true)
          expect(
            q.choices.filter((choice) => choice === q.answer)
          ).toHaveLength(1)
          expect(q.choices.length).toBeGreaterThanOrEqual(2)
          if (i > 0)
            expect(q.before).toBeGreaterThanOrEqual(questions[i - 1].after)
        }
        expect(buildCheckpoints(lesson.id, events, frames)).toEqual(questions)
      }
    })
  }

  it("uses custom binary search midpoint and boundary rather than a hardcoded preset", () => {
    const { questions, events, frames } = run(
      binarySearchLesson,
      '{"nums":[10,20,30,40,50],"target":49}'
    )
    expect(questions.find((q) => q.id.endsWith(":midpoint"))?.answer).toBe("2")
    const boundary = questions.find((q) => q.id.endsWith(":discard-left"))!
    expect(boundary.answer).toBe("lo = 3")
    expect(
      events.find((e) => e.id === frames[boundary.after].sourceEventId)?.payload
    ).toMatchObject({
      expression: "value < target",
      value: 30,
      target: 49,
    })
  })

  it("expresses equal House Robber candidates without falsely preferring one", () => {
    const { questions } = run(houseRobberLesson, '{"nums":[0,0]}')
    expect(questions.find((q) => q.id.endsWith(":tie"))?.answer).toBe(
      "Both are equally good"
    )
  })

  it("checks actual prefix reachability instead of dictionary matching alone", () => {
    const { questions } = run(
      wordBreakLesson,
      '{"s":"xcat","wordDict":["cat"]}'
    )
    const unreachable = questions.find((q) => q.id.endsWith(":unreachable"))!
    expect(unreachable.prompt).toContain('"cat"')
    expect(unreachable.answer).toBe(
      "No: the segment matches a dictionary word, but the prefix is unreachable"
    )
    expect(unreachable.explanation).toContain("dp[1] (false)")
  })

  it("reserves a checkpoint for the greedy-trap continuation and distinguishes both failure conditions", () => {
    const { questions, events, frames } = run(
      wordBreakLesson,
      wordBreakLesson.approaches[0].presets[0].rawInput
    )
    const final = questions.find((q) => q.id.endsWith(":final-extension"))!
    expect(final.prompt).toContain('"cd"')
    expect(final.prompt).toContain('"ab"')
    expect(final.prompt).toContain('"abc"')
    expect(final.answer).toBe(
      "Yes: the segment matches and the preceding prefix is reachable"
    )
    expect(
      events.find((e) => e.id === frames[final.after].sourceEventId)?.payload
    ).toMatchObject({
      start: 2,
      end: 4,
      word: "cd",
      matches: true,
      reachable: true,
      accepted: true,
    })
    const both = questions.find((q) => q.id.endsWith(":both-fail"))!
    expect(both.answer).toBe(
      "No: the segment does not match and the prefix is unreachable"
    )
    expect(both.choices).toContain(
      "No: the prefix is reachable, but the segment is not a dictionary word"
    )
    expect(both.choices).toContain(
      "No: the segment matches a dictionary word, but the prefix is unreachable"
    )
  })

  it("exposes memo reuse from the memo-hit event", () => {
    const { questions, events, frames } = run(
      coinChangeLesson,
      coinChangeLesson.approaches[0].presets[0].rawInput
    )
    const reuse = questions.find((q) => q.id.endsWith(":memo-hit"))!
    expect(reuse.answer).toBe("Reuse the cached answer")
    const evidence = events.find(
      (e) => e.id === frames[reuse.after].sourceEventId
    )
    expect(evidence?.type).toBe("memo-hit")
    expect(reuse.explanation).toContain(`memo[${evidence?.payload.remaining}]`)
  })

  it("does not show the orange wave announcement before the prediction", () => {
    const { questions, events, frames } = run(
      rottingOrangesLesson,
      rottingOrangesLesson.approaches[0].presets[0].rawInput
    )
    const wave = questions.find((q) => q.id.endsWith(":wave-minute"))!
    const evidence = events.find(
      (e) => e.id === frames[wave.after].sourceEventId
    )!
    expect(evidence.codeLine).toBe("L10")
    expect(wave.answer).toBe(`Minute ${evidence.payload.nextMinute}`)
    expect(wave.before).toBeLessThan(wave.after - 1)
  })

  it("asks both root threshold outcomes on the classic heap preset", () => {
    const { questions } = run(
      heapTopKLesson,
      heapTopKLesson.approaches[0].presets[0].rawInput
    )
    expect(questions.find((q) => q.id.endsWith(":replace-root"))?.answer).toBe(
      "Replace the root and repair the heap"
    )
    // A different input explicitly exercises discard.
    const { questions: smaller } = run(
      heapTopKLesson,
      '{"nums":[5,8,2,10],"k":2}'
    )
    expect(smaller.find((q) => q.id.endsWith(":skip-small"))?.answer).toBe(
      "Discard the incoming value"
    )
  })

  it("returns no invented checkpoints for an unsupported or unprojected trace", () => {
    const { events, frames } = run(
      binarySearchLesson,
      '{"nums":[1],"target":1}'
    )
    expect(buildCheckpoints("unsupported", events, frames)).toEqual([])
    expect(buildCheckpoints("binary-search", events, [])).toEqual([])
    expect(buildCheckpoints("binary-search", [], frames)).toEqual([])
  })
})

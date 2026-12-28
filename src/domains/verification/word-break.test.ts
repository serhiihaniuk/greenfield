import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { createElement } from "react"
import { render, screen, within } from "@testing-library/react"
import type { SequencePrimitiveFrameState } from "@/entities/visualization/primitives"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"
import { buildLessonRuntime } from "@/features/player/runtime"
import {
  createRuntimeGoldenSnapshot,
  serializeRuntimeGoldenSnapshot,
} from "@/domains/verification/goldens"
import { wordBreakLesson } from "../../../content/lessons/word-break/lesson"
import {
  parseWordBreakInput,
  traceWordBreak,
} from "../../../content/lessons/word-break/approaches/prefix-dp/trace"
import { projectWordBreak } from "../../../content/lessons/word-break/approaches/prefix-dp/project"
import { verifyWordBreak } from "../../../content/lessons/word-break/approaches/prefix-dp/verify"

const approach = wordBreakLesson.approaches[0]!
const fixture =
  "content/lessons/word-break/approaches/prefix-dp/goldens/focus-greedy-trap.json"

describe("Word Break prefix DP", () => {
  it.each([
    ["greedy-trap", [true, false, true, true, true]],
    ["unreachable-suffix", [true, false, false, false, false]],
    ["repeated-word", [true, false, true, false, true]],
    ["empty-string", [true]],
  ])("verifies every frame in preset %s", (id, expected) => {
    const preset = approach.presets.find((p) => p.id === id)!
    const runtime = buildLessonRuntime({
      lesson: wordBreakLesson,
      approach,
      mode: "full",
      rawInput: preset.rawInput,
    })
    expect(runtime.failure).toBeUndefined()
    expect(runtime.verification?.errors).toEqual([])
    expect(runtime.verification?.warnings).toEqual([])
    expect(runtime.trace.at(-1)?.snapshot.dp).toEqual(expected)
  })

  it.each([
    { s: "a".repeat(11), wordDict: ["a"] },
    { s: "a", wordDict: [""] },
    { s: "A", wordDict: ["a"] },
    { s: "a", wordDict: Array(13).fill("a") },
    { s: "a", wordDict: "a" },
    { s: "a", wordDict: ["a"], extra: true },
  ])("rejects out-of-contract custom input %#", (input) => {
    expect(() => parseWordBreakInput(JSON.stringify(input))).toThrow()
  })

  it("verifies the largest all-rejected custom trace", () => {
    const rawInput = JSON.stringify({ s: "abcdefghij", wordDict: [] })
    const runtime = buildLessonRuntime({
      lesson: wordBreakLesson,
      approach,
      mode: "full",
      rawInput,
    })
    expect(runtime.failure).toBeUndefined()
    expect(runtime.verification?.warnings).toEqual([])
    expect(runtime.frames).toHaveLength(68)
    expect(runtime.trace.at(-1)?.snapshot.answer).toBe(false)
  })

  it("accepts empty input and empty/duplicate dictionaries", () => {
    expect(parseWordBreakInput('{"s":"","wordDict":[]}')).toEqual({
      s: "",
      wordDict: [],
    })
    expect(
      parseWordBreakInput('{"s":"a","wordDict":["a","a"]}').wordDict
    ).toHaveLength(2)
  })

  it("explicitly exposes why a matching suffix cannot extend an unreachable prefix", () => {
    const trace = traceWordBreak({ s: "xcat", wordDict: ["cat"] })
    expect(trace.find((e) => e.payload.word === "cat")?.payload).toMatchObject({
      phase: "candidate",
      start: 1,
      end: 4,
      matches: true,
      reachable: false,
      accepted: false,
    })
  })

  it("renders the complete input and dictionary throughout and explains the suffix trap in the headline", () => {
    const trace = traceWordBreak({ s: "xcat", wordDict: ["cat"] })
    const frames = projectWordBreak(trace, "full")
    for (const frame of frames) {
      const track = (frame.primitives[0] as SequencePrimitiveFrameState).data
        .boundaryTrack
      expect(track?.symbols).toEqual(["x", "c", "a", "t"])
      expect(track?.context?.items).toEqual(["cat"])
    }
    const candidate = trace.find((e) => e.payload.word === "cat")!
    const frame = frames.find((f) => f.sourceEventId === candidate.id)!
    expect(frame.narration.summary).toBe(
      'Reject "cat": it matches, but dp[1] is false.'
    )
    render(
      createElement(PrimitiveRenderer, {
        primitive: frame.primitives[0]!,
        role: "primary",
      })
    )
    const board = screen.getByTestId("sequence-boundary-track")
    expect(within(board).getByText("cat")).toBeVisible()
    expect(within(board).getByTestId("track-boundary-1")).toHaveAttribute(
      "data-boundary-status",
      "blocked"
    )
    expect(within(board).getByTestId("track-boundary-4")).toHaveAttribute(
      "data-boundary-status",
      "pending"
    )
    expect(within(board).getByTestId("track-symbol-0")).toHaveAttribute(
      "data-interval-tone",
      "none"
    )
    expect(within(board).getByTestId("track-symbol-1")).toHaveAttribute(
      "data-interval-tone",
      "compare"
    )
    expect(within(board).getByTestId("track-interval-0")).toHaveAttribute(
      "aria-label",
      'Interval 1 to 4: "cat"'
    )
    expect(within(board).getByText("Origin dp[1]")).toBeVisible()
    const corrupted = structuredClone(frames)
    ;(
      corrupted[0]!.primitives[0] as SequencePrimitiveFrameState
    ).data.boundaryTrack!.context!.items = []
    expect(verifyWordBreak(trace, corrupted).isValid).toBe(false)
  })

  it("checks all short binary strings against independent brute-force segmentation", () => {
    const allWords = ["a", "b", "aa", "ab", "ba", "bb"]
    const brute = (s: string, dict: string[]): boolean =>
      s.length === 0 ||
      dict.some(
        (word) => s.startsWith(word) && brute(s.slice(word.length), dict)
      )
    for (let length = 0; length <= 3; length++) {
      for (let bits = 0; bits < 2 ** length; bits++) {
        const s = Array.from({ length }, (_, i) =>
          bits & (1 << i) ? "a" : "b"
        ).join("")
        for (let mask = 0; mask < 2 ** allWords.length; mask += 3) {
          const wordDict = allWords.filter((_, i) => mask & (1 << i))
          const trace = traceWordBreak({ s, wordDict })
          expect(trace.at(-1)?.snapshot.dp).toEqual(
            Array.from({ length: s.length + 1 }, (_, i) =>
              brute(s.slice(0, i), wordDict)
            )
          )
        }
      }
    }
  })

  it("rejects corrupted commit, candidate and visible boundary states", () => {
    const trace = traceWordBreak({ s: "abcd", wordDict: ["abc", "ab", "cd"] })
    const frames = projectWordBreak(trace, "full")
    expect(verifyWordBreak(trace, frames).isValid).toBe(true)
    const wrongCommit = structuredClone(trace)
    wrongCommit.find((e) => e.payload.phase === "commit")!.snapshot.dp = [
      true,
      true,
      null,
      null,
      null,
    ]
    expect(verifyWordBreak(wrongCommit, frames).isValid).toBe(false)
    const wrongCandidate = structuredClone(trace)
    wrongCandidate.find(
      (e) => e.payload.phase === "candidate"
    )!.payload.matches = true
    expect(verifyWordBreak(wrongCandidate, frames).isValid).toBe(false)
    const wrongFrame = structuredClone(frames)
    wrongFrame[1]!.primitives[0]!.data = {
      items: [{ id: "boundary-0", label: "false" }],
    }
    expect(verifyWordBreak(trace, wrongFrame).isValid).toBe(false)
  })

  it.each([
    [
      { s: "abcd", wordDict: ["abc", "ab", "cd"] },
      "Split: ab | cd",
      "Return true: ab | cd.",
    ],
    [
      { s: "gogo", wordDict: ["go"] },
      "Split: go | go",
      "Return true: go | go.",
    ],
    [
      { s: "", wordDict: [] },
      "Split: 0 words (empty input)",
      "Return true: 0 words (empty input).",
    ],
    [
      { s: "xcat", wordDict: ["cat"] },
      "No complete split",
      "Return false: no complete split reaches dp[4].",
    ],
  ] as const)(
    "shows a verified final segmentation or explicit failure %#",
    (input, label, headline) => {
      const trace = traceWordBreak({
        s: input.s,
        wordDict: [...input.wordDict],
      })
      const frames = projectWordBreak(trace, "full")
      const result = frames.at(-1)!
      expect(result.narration.summary).toBe(headline)
      const track = (result.primitives[0] as SequencePrimitiveFrameState).data
        .boundaryTrack!
      if (input.s === "abcd")
        expect(track.intervals).toEqual([
          { start: 0, end: 2, label: "ab", tone: "found" },
          { start: 2, end: 4, label: "cd", tone: "found" },
        ])
      render(
        createElement(PrimitiveRenderer, {
          primitive: result.primitives[0]!,
          role: "primary",
        })
      )
      expect(screen.getByText(label)).toBeVisible()
      expect(verifyWordBreak(trace, frames).isValid).toBe(true)
      const wrong = structuredClone(frames)
      wrong.at(-1)!.narration.summary = "Return true: abc | d."
      expect(verifyWordBreak(trace, wrong).isValid).toBe(false)
    }
  )

  it.each(["greedy-trap", "unreachable-suffix"])(
    "matches the checked-in %s runtime golden",
    (id) => {
      const path = fixture.replace("greedy-trap", id)
      const input = approach.parseInput(
        approach.presets.find((p) => p.id === id)!.rawInput
      )
      const trace = approach.trace(input)
      const frames = approach.project(trace, "full")
      const actual = serializeRuntimeGoldenSnapshot(
        createRuntimeGoldenSnapshot(trace, frames)
      )
      expect(JSON.parse(actual)).toEqual(JSON.parse(readFileSync(path, "utf8")))
    }
  )
})

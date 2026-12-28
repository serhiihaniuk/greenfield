import type { Frame } from "@/domains/projection/types"
import type { TraceEvent } from "@/domains/tracing/types"
import {
  createVerificationReport,
  type VerificationIssue,
} from "@/domains/verification/types"
import type {
  SequencePrimitiveFrameState,
  SequenceBoundaryTrack,
  StatePrimitiveFrameState,
} from "@/entities/visualization/primitives"
import { wordBreakInputSchema, type WordBreakSnapshot } from "./trace"

// Independent, forward reachability oracle: expand every reachable boundary
// along each dictionary word, instead of testing backward splits in the trace.
function prefixOracle(s: string, wordDict: string[]) {
  const reachable = Array<boolean>(s.length + 1).fill(false)
  const parents = Array<number | null>(s.length + 1).fill(null)
  reachable[0] = true
  for (let start = 0; start < s.length; start++) {
    if (!reachable[start]) continue
    for (const word of wordDict) {
      if (!s.startsWith(word, start)) continue
      const end = start + word.length
      if (!reachable[end]) {
        reachable[end] = true
        parents[end] = start
      }
    }
  }
  return { reachable, parents }
}

function same(a: unknown, b: unknown) {
  const stable = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(stable)
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, v]) => [key, stable(v)])
      )
    return value
  }
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b))
}

export function verifyWordBreak(events: TraceEvent[], frames: Frame[]) {
  const issues: VerificationIssue[] = []
  const report = (message: string, event?: TraceEvent, frame?: Frame) =>
    issues.push({
      code: frame ? "WORD_BREAK_FRAME_DRIFT" : "WORD_BREAK_SEMANTIC_DRIFT",
      kind: frame ? "frame" : "semantic",
      severity: "error",
      message,
      eventId: event?.id,
      frameId: frame?.id,
    })
  const input = wordBreakInputSchema.safeParse({
    s: events[0]?.snapshot.s,
    wordDict: events[0]?.snapshot.wordDict,
  })
  if (!input.success) {
    report("Trace must contain a valid initial Word Break input.")
    return createVerificationReport(issues)
  }
  const { s, wordDict } = input.data
  const oracle = prefixOracle(s, wordDict)
  // Reconstruct from the independent forward oracle, not projector or trace data.
  const oracleWords: string[] = []
  if (oracle.reachable[s.length]) {
    for (let end = s.length; end > 0; ) {
      const start = oracle.parents[end]!
      oracleWords.unshift(s.substring(start, end))
      end = start
    }
  }
  const witness = oracleWords.length
    ? oracleWords.join(" | ")
    : "0 words (empty input)"
  const dp = Array<boolean | null>(s.length + 1).fill(null)
  const parents = Array<number | null>(s.length + 1).fill(null)
  let cursor = 0
  let frameCursor = 0

  const check = (
    type: TraceEvent["type"],
    codeLine: string,
    payload: TraceEvent["payload"],
    end: number,
    candidate: Partial<
      Pick<
        WordBreakSnapshot,
        "start" | "word" | "matches" | "reachable" | "answer"
      >
    > = {}
  ) => {
    const expected: WordBreakSnapshot = {
      s,
      wordDict,
      dp: [...dp],
      parents: [...parents],
      end,
      start: null,
      word: null,
      matches: null,
      reachable: null,
      answer: null,
      ...candidate,
    }
    const event = events[cursor++]
    if (!event) {
      report(`Missing ${payload.phase} event at end ${end}.`)
      return
    }
    if (
      event.type !== type ||
      event.codeLine !== codeLine ||
      !same(event.payload, payload) ||
      Object.keys(expected).some(
        (key) =>
          !same(event.snapshot[key], expected[key as keyof WordBreakSnapshot])
      )
    ) {
      report(
        `Incorrect ${payload.phase} event or snapshot at end ${end}.`,
        event
      )
    }
    if (type === "complete") return
    const frame = frames[frameCursor++]
    if (!frame) {
      report(`Missing frame for ${event.id}.`, event)
      return
    }
    const boundary = frame.primitives.find(
      (p) => p.id === "prefix-boundaries" && p.kind === "sequence"
    ) as SequencePrimitiveFrameState | undefined
    const state = frame.primitives.find(
      (p) => p.id === "candidate-state" && p.kind === "state"
    ) as StatePrimitiveFrameState | undefined
    const display = (value: boolean | null) =>
      value === null ? "?" : String(value)
    const expectedItems = dp.map((v, i) => ({
      id: `boundary-${i}`,
      label: display(v),
      detail: `${i} · ${s[i - 1] ?? "∅"}${parents[i] !== null ? ` ←${parents[i]}` : ""}`,
    }))
    const expectedState = [
      { label: "prefix", value: s.slice(0, end) || "∅" },
      {
        label: "candidate",
        value: expected.word === null ? "—" : `"${expected.word}"`,
      },
      { label: "dictionary hit?", value: display(expected.matches) },
      { label: "dp[start]", value: display(expected.reachable) },
      { label: "parent", value: parents[end] ?? "—" },
      {
        label: "answer",
        value: expected.answer === null ? "—" : display(expected.answer),
      },
    ]
    const startPointer = boundary?.pointers?.find((p) => p.id === "start")
    const endPointer = boundary?.pointers?.find((p) => p.id === "end")
    const expectedHighlights = dp.map((v, i) => ({
      targetId: `boundary-${i}`,
      tone:
        type === "compare" &&
        expected.start !== null &&
        i > expected.start &&
        i <= end
          ? "compare"
          : v === true
            ? "found"
            : v === false
              ? "error"
              : "dim",
      emphasis: i === end || i === expected.start ? "strong" : "normal",
    }))
    const candidateKnown = expected.start !== null && expected.word !== null
    const accepted = expected.matches === true && expected.reachable === true
    let pathOffset = 0
    const expectedTrack: SequenceBoundaryTrack = {
      symbols: s.split(""),
      boundaries: dp.map((v, index) => ({
        id: `boundary-${index}`,
        status: v === null ? "pending" : v ? "reachable" : "blocked",
        parentIndex: parents[index],
      })),
      context: { label: "Dictionary", items: wordDict },
      intervals:
        type === "result"
          ? oracleWords.map((word) => {
              const start = pathOffset
              pathOffset += word.length
              return { start, end: pathOffset, label: word, tone: "found" }
            })
          : candidateKnown
            ? [
                {
                  start: expected.start!,
                  end,
                  label: `"${expected.word}"`,
                  tone:
                    payload.phase === "commit"
                      ? accepted
                        ? "found"
                        : "error"
                      : "compare",
                },
              ]
            : [],
      evidence: candidateKnown
        ? [
            {
              label: "Candidate",
              value: `"${expected.word}"`,
              tone: "compare",
            },
            {
              label: "Dictionary hit?",
              value: display(expected.matches),
              tone: expected.matches ? "found" : "error",
            },
            {
              label: `Origin dp[${expected.start}]`,
              value: display(expected.reachable),
              tone: expected.reachable ? "found" : "error",
            },
          ]
        : [],
    }
    const expectedTrailingLabel =
      type !== "result"
        ? undefined
        : expected.answer
          ? `Split: ${witness}`
          : "No complete split"
    const expectedResultHeadline = expected.answer
      ? `Return true: ${witness}.`
      : `Return false: no complete split reaches dp[${end}].`
    if (
      frame.sourceEventId !== event.id ||
      frame.codeLine !== codeLine ||
      frame.visualChangeType !==
        (type === "compare"
          ? "compare"
          : type === "result"
            ? "result"
            : "mutate") ||
      !same(boundary?.data.boundaryTrack, expectedTrack) ||
      boundary?.data.trailingLabel !== expectedTrailingLabel ||
      (type === "result" &&
        frame.narration.summary !== expectedResultHeadline) ||
      !same(boundary?.data.items, expectedItems) ||
      !same(state?.data.values, expectedState) ||
      !same(boundary?.highlights, expectedHighlights) ||
      endPointer?.targetId !== `boundary-${end}` ||
      (expected.start === null
        ? startPointer !== undefined
        : startPointer?.targetId !== `boundary-${expected.start}`) ||
      (expected.start !== null &&
        startPointer?.label !==
          (payload.phase === "commit" && dp[end] ? "parent" : "start")) ||
      (type === "compare" &&
        expected.matches === true &&
        expected.reachable === false &&
        !frame.narration.summary.includes(
          `it matches, but dp[${expected.start}] is false`
        )) ||
      !Object.keys(payload).every((key) =>
        same(frame.narration.sourceValues[key], payload[key])
      )
    ) {
      report(
        `Visible frame does not reproduce the verified boundary/candidate state of ${event.id}.`,
        event,
        frame
      )
    }
  }

  check("start", "L1", { phase: "setup" }, 0)
  dp[0] = true
  check("base-case", "L2", { phase: "base", end: 0, value: true }, 0)

  for (let end = 1; end <= s.length; end++) {
    const parent = oracle.parents[end]
    let candidate = {}
    // Inspect every split in order through the first valid predecessor, or all if none exist.
    for (let start = 0; start <= (parent ?? end - 1); start++) {
      const word = s.substring(start, end)
      const matches = wordDict.some((entry) => entry === word)
      const reachable = oracle.reachable[start]
      const accepted = matches && reachable
      candidate = { start, word, matches, reachable }
      check(
        "compare",
        "L6",
        { phase: "candidate", end, start, word, matches, reachable, accepted },
        end,
        candidate
      )
    }
    dp[end] = oracle.reachable[end]
    parents[end] = parent
    check(
      "mutate",
      "L10",
      { phase: "commit", end, value: dp[end], parent },
      end,
      candidate
    )
  }
  const answer = oracle.reachable[s.length]
  check("result", "L12", { phase: "result", answer }, s.length, { answer })
  check("complete", "L12", { phase: "complete", answer }, s.length, { answer })
  if (cursor !== events.length || frameCursor !== frames.length)
    report("Unexpected extra or missing events or frames.")
  return createVerificationReport(issues)
}

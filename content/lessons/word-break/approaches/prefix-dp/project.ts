import { defineStructuredNarration } from "@/domains/projection/narration"
import { defineFrame, type Frame } from "@/domains/projection/types"
import type { TraceEvent } from "@/domains/tracing/types"
import type { VisualizationMode } from "@/domains/lessons/types"
import {
  defineSequencePrimitiveFrameState,
  defineStatePrimitiveFrameState,
  type SequenceBoundaryTrack,
} from "@/entities/visualization/primitives"
import type { PointerSpec } from "@/entities/visualization/types"
import { type WordBreakSnapshot } from "./trace"
import { wordBreakCode } from "./code"
import { wordBreakViews } from "./views"

const status = (value: boolean | null) =>
  value === null ? "?" : value ? "true" : "false"

function resultIntervals(
  s: WordBreakSnapshot
): SequenceBoundaryTrack["intervals"] {
  if (s.answer !== true) return []
  const intervals: SequenceBoundaryTrack["intervals"] = []
  let end = s.s.length
  while (end > 0) {
    const start = s.parents[end]
    if (start === null || start === undefined || start < 0 || start >= end) {
      throw new Error("Word Break result has a missing or invalid parent.")
    }
    intervals.unshift({
      start,
      end,
      label: s.s.slice(start, end),
      tone: "found",
    })
    end = start
  }
  return intervals
}

function resultWitness(s: WordBreakSnapshot): string | null {
  if (s.answer !== true) return null
  return (
    resultIntervals(s)
      .map((interval) => interval.label)
      .join(" | ") || "0 words (empty input)"
  )
}

function buildBoundaryTrack(
  s: WordBreakSnapshot,
  phase: TraceEvent["payload"][string]
): SequenceBoundaryTrack {
  const hasCandidate = s.start !== null && s.word !== null
  const accepted = s.matches === true && s.reachable === true
  return {
    symbols: Array.from(s.s),
    boundaries: s.dp.map((value, index) => ({
      id: `boundary-${index}`,
      status: value === null ? "pending" : value ? "reachable" : "blocked",
      parentIndex: s.parents[index],
    })),
    context: { label: "Dictionary", items: s.wordDict },
    intervals:
      phase === "result"
        ? resultIntervals(s)
        : hasCandidate
          ? [
              {
                start: s.start!,
                end: s.end,
                label: `"${s.word}"`,
                tone:
                  phase === "commit"
                    ? accepted
                      ? "found"
                      : "error"
                    : "compare",
              },
            ]
          : [],
    evidence: hasCandidate
      ? [
          { label: "Candidate", value: `"${s.word}"`, tone: "compare" },
          {
            label: "Dictionary hit?",
            value: status(s.matches),
            tone: s.matches ? "found" : "error",
          },
          {
            label: `Origin dp[${s.start}]`,
            value: status(s.reachable),
            tone: s.reachable ? "found" : "error",
          },
        ]
      : [],
  }
}

function narration(event: TraceEvent, s: WordBreakSnapshot) {
  const phase = event.payload.phase
  const sourceValues = event.payload
  if (phase === "setup")
    return defineStructuredNarration({
      family: "setup",
      headline: "One DP cell per prefix boundary.",
      reason:
        "Boundary i is immediately after i letters. dp[i] answers whether the whole prefix is segmentable.",
      implication: "? means not evaluated yet.",
      sourceValues,
    })
  if (phase === "base")
    return defineStructuredNarration({
      family: "commit",
      headline: "The empty prefix is reachable.",
      reason: "It uses zero dictionary words.",
      implication: "dp[0] = true is the first possible starting boundary.",
      sourceValues,
    })
  if (phase === "candidate")
    return defineStructuredNarration({
      family: "compare",
      headline: !s.matches
        ? `Reject "${s.word}": not in the dictionary.`
        : s.reachable
          ? `Accept "${s.word}": it matches and dp[${s.start}] is true.`
          : `Reject "${s.word}": it matches, but dp[${s.start}] is false.`,
      reason: s.matches
        ? s.reachable
          ? "The word matches AND the prefix before it is reachable."
          : "The word matches, but the prefix before it is not reachable."
        : "This slice is not in the dictionary.",
      implication:
        s.matches && s.reachable
          ? "This split proves the target prefix is reachable."
          : "Reject this split; try another boundary if one remains.",
      sourceValues,
    })
  if (phase === "commit")
    return defineStructuredNarration({
      family: "commit",
      headline: `Commit dp[${s.end}] = ${s.dp[s.end]}.`,
      reason: s.dp[s.end]
        ? `Boundary ${s.parents[s.end]} supplies a valid preceding prefix plus "${s.word}".`
        : "Every possible split failed at least one of the two conditions.",
      implication: s.dp[s.end]
        ? "Later words can extend this boundary."
        : "This boundary cannot support later words.",
      sourceValues,
    })
  return defineStructuredNarration({
    family: "return",
    headline: s.answer
      ? `Return true: ${resultWitness(s)}.`
      : `Return false: no complete split reaches dp[${s.end}].`,
    reason:
      "The final cell describes the entire input, not just its last word.",
    implication: s.answer
      ? "A chain of valid words reaches the last boundary."
      : "No chain of valid words reaches the last boundary.",
    sourceValues,
  })
}

export function projectWordBreak(
  events: TraceEvent[],
  mode: VisualizationMode
): Frame[] {
  void mode
  return events
    .filter((event) => event.type !== "complete")
    .map((event, index) => {
      const s = event.snapshot as WordBreakSnapshot
      const phase = event.payload.phase
      const isCandidate = phase === "candidate"
      const isCommit = phase === "commit"
      const isResult = phase === "result"
      const pointers: PointerSpec[] = [
        {
          id: "end",
          targetId: `boundary-${s.end}`,
          label: "end",
          tone: "primary",
          placement: "top",
          status: isResult ? "done" : "active",
        },
      ]
      if (s.start !== null)
        pointers.push({
          id: "start",
          targetId: `boundary-${s.start}`,
          label: isCommit && s.dp[s.end] ? "parent" : "start",
          tone: "secondary",
          placement: "bottom",
          status: isCommit ? "done" : "active",
        })
      const boundary = defineSequencePrimitiveFrameState({
        id: "prefix-boundaries",
        kind: "sequence",
        title: wordBreakViews[0].title,
        subtitle:
          "dp[i] at boundary i answers whether the prefix before it can be split.",
        data: {
          boundaryTrack: buildBoundaryTrack(s, phase),
          leadingLabel: "Empty prefix",
          trailingLabel: isResult
            ? s.answer
              ? `Split: ${resultWitness(s)}`
              : "No complete split"
            : undefined,
          items: s.dp.map((value, i) => ({
            id: `boundary-${i}`,
            label: status(value),
            detail: `${i} · ${s.s[i - 1] ?? "∅"}${s.parents[i] !== null ? ` ←${s.parents[i]}` : ""}`,
          })),
        },
        pointers,
        highlights: s.dp.map((value, i) => ({
          targetId: `boundary-${i}`,
          tone:
            isCandidate && s.start !== null && i > s.start && i <= s.end
              ? "compare"
              : value === true
                ? "found"
                : value === false
                  ? "error"
                  : "dim",
          emphasis: i === s.end || i === s.start ? "strong" : "normal",
        })),
        viewport: wordBreakViews[0].viewport,
      })
      const state = defineStatePrimitiveFrameState({
        id: "candidate-state",
        kind: "state",
        title: wordBreakViews[1].title,
        data: {
          values: [
            { label: "prefix", value: s.s.slice(0, s.end) || "∅" },
            {
              label: "candidate",
              value: s.word === null ? "—" : `"${s.word}"`,
            },
            { label: "dictionary hit?", value: status(s.matches) },
            { label: "dp[start]", value: status(s.reachable) },
            { label: "parent", value: s.parents[s.end] ?? "—" },
            {
              label: "answer",
              value: s.answer === null ? "—" : status(s.answer),
            },
          ],
        },
        viewport: wordBreakViews[1].viewport,
      })
      return defineFrame({
        id: `frame-${index + 1}`,
        sourceEventId: event.id,
        codeLine: event.codeLine,
        visualChangeType: isCandidate
          ? "compare"
          : isResult
            ? "result"
            : "mutate",
        narration: narration(event, s),
        primitives: [boundary, state],
        checks: [
          {
            id: `check-${event.id}-code`,
            kind: "code-line-sync",
            status: wordBreakCode.lines.some(
              (line) => line.id === event.codeLine
            )
              ? "pass"
              : "fail",
            message:
              "The active Word Break code line exists in the visible template.",
          },
        ],
      })
    })
}

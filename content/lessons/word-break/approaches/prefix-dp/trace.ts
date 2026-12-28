import { z } from "zod"
import { defineTraceEvent, type TraceEvent } from "@/domains/tracing/types"

export const wordBreakInputSchema = z
  .object({
    s: z
      .string()
      .max(10)
      .regex(/^[a-z]*$/, "Use up to 10 lowercase English letters."),
    wordDict: z
      .array(
        z
          .string()
          .min(1)
          .max(10)
          .regex(/^[a-z]+$/)
      )
      .max(12),
  })
  .strict()

export type WordBreakInput = z.infer<typeof wordBreakInputSchema>
export type WordBreakSnapshot = WordBreakInput & {
  dp: (boolean | null)[]
  parents: (number | null)[]
  end: number
  start: number | null
  word: string | null
  matches: boolean | null
  reachable: boolean | null
  answer: boolean | null
}

export function parseWordBreakInput(raw: string): WordBreakInput {
  if (raw.length > 2048)
    throw new Error("Word Break input is limited to 2048 JSON characters.")
  return wordBreakInputSchema.parse(JSON.parse(raw))
}

export function traceWordBreak(input: WordBreakInput): TraceEvent[] {
  const events: TraceEvent[] = []
  const dp: WordBreakSnapshot["dp"] = Array(input.s.length + 1).fill(null)
  const parents: WordBreakSnapshot["parents"] = Array(input.s.length + 1).fill(
    null
  )

  const emit = (
    type: TraceEvent["type"],
    codeLine: string,
    payload: TraceEvent["payload"],
    candidate: Partial<
      Pick<
        WordBreakSnapshot,
        "start" | "word" | "matches" | "reachable" | "answer"
      >
    >,
    end: number
  ) => {
    events.push(
      defineTraceEvent({
        id: `event-${events.length + 1}`,
        type,
        codeLine,
        scopeId: "main",
        payload,
        snapshot: {
          ...input,
          dp: [...dp],
          parents: [...parents],
          end,
          start: null,
          word: null,
          matches: null,
          reachable: null,
          answer: null,
          ...candidate,
        },
      })
    )
  }
  emit("start", "L1", { phase: "setup" }, {}, 0)
  dp[0] = true
  emit("base-case", "L2", { phase: "base", end: 0, value: true }, {}, 0)

  for (let end = 1; end <= input.s.length; end++) {
    let parent: number | null = null
    let candidate = {}
    for (let start = 0; start < end; start++) {
      const word = input.s.slice(start, end)
      const matches = input.wordDict.includes(word)
      const reachable = dp[start] === true
      const accepted = matches && reachable
      candidate = { start, word, matches, reachable }
      emit(
        "compare",
        "L6",
        { phase: "candidate", end, start, word, matches, reachable, accepted },
        candidate,
        end
      )
      if (accepted) {
        parent = start
        break
      }
    }
    dp[end] = parent !== null
    parents[end] = parent
    emit(
      "mutate",
      "L10",
      { phase: "commit", end, value: dp[end], parent },
      candidate,
      end
    )
  }
  const answer = dp[input.s.length] === true
  emit("result", "L12", { phase: "result", answer }, { answer }, input.s.length)
  emit(
    "complete",
    "L12",
    { phase: "complete", answer },
    { answer },
    input.s.length
  )
  return events
}

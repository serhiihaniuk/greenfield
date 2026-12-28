import type { Frame } from "@/domains/projection/types"
import type { TraceEvent } from "@/domains/tracing/types"

export interface Checkpoint {
  id: string
  before: number
  after: number
  prompt: string
  choices: string[]
  answer: string
  explanation: string
}

type Candidate = Checkpoint & { concept: string }

const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)

const strings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string")

/** Predict before the first projected frame revealing the answer. */
export function buildCheckpoints(
  lessonId: string,
  events: TraceEvent[],
  frames: Frame[]
): Checkpoint[] {
  const candidates: Candidate[] = []
  const firstFrame = new Map<string, number>()
  frames.forEach((frame, index) => {
    if (!firstFrame.has(frame.sourceEventId))
      firstFrame.set(frame.sourceEventId, index)
  })

  function add(
    event: TraceEvent,
    concept: string,
    prompt: string,
    options: string[],
    answer: string,
    explanation: string,
    beforeEvent?: TraceEvent
  ) {
    const after = firstFrame.get(event.id)
    if (after === undefined || after === 0) return
    const before = beforeEvent ? firstFrame.get(beforeEvent.id) : after - 1
    const choices = [...new Set(options)]
    if (
      before === undefined ||
      before >= after ||
      choices.length < 2 ||
      !choices.includes(answer)
    )
      return
    candidates.push({
      concept,
      id: `${lessonId}:${event.id}:${concept}`,
      before,
      after,
      prompt,
      choices,
      answer,
      explanation,
    })
  }

  for (const [index, event] of events.entries()) {
    const p = event.payload
    const s = event.snapshot
    if (lessonId === "binary-search") {
      if (
        event.type === "pointer-update" &&
        p.variable === "mid" &&
        finite(p.lo) &&
        finite(p.hi) &&
        finite(p.next)
      ) {
        const { lo, hi } = p
        const choices = [lo, hi, p.next, p.next + 1].filter(
          (n) => n >= lo && n <= hi
        )
        add(
          event,
          "midpoint",
          `Which index is the next probe for lo = ${lo}, hi = ${hi}?`,
          choices.map(String),
          String(p.next),
          `The trace sets mid = floor((${lo} + ${hi}) / 2) = ${p.next}.`
        )
      }
      if (
        event.type === "compare" &&
        p.expression === "value === target" &&
        finite(p.value) &&
        finite(p.target) &&
        p.value === p.target &&
        finite(s.mid)
      ) {
        add(
          event,
          "match",
          `What should happen when nums[${s.mid}] is compared with target ${p.target}?`,
          [
            "Keep searching left",
            "Return the midpoint",
            "Keep searching right",
          ],
          "Return the midpoint",
          `nums[${s.mid}] = ${p.value} equals ${p.target}, so no other index needs to be examined.`
        )
      }
      if (
        event.type === "compare" &&
        p.expression === "value < target" &&
        finite(p.value) &&
        finite(p.target) &&
        p.value !== p.target &&
        finite(s.mid)
      ) {
        const right = p.value < p.target
        add(
          event,
          right ? "discard-left" : "discard-right",
          `The midpoint value is ${p.value}; the target is ${p.target}. Which boundary moves next?`,
          [`hi = ${s.mid - 1}`, `lo = ${s.mid + 1}`, "Keep both boundaries"],
          right ? `lo = ${s.mid + 1}` : `hi = ${s.mid - 1}`,
          right
            ? `${p.value} < ${p.target}: sorted order rules out every index through ${s.mid}, so lo moves to ${s.mid + 1}.`
            : `${p.value} > ${p.target}: sorted order rules out every index from ${s.mid} onward, so hi moves to ${s.mid - 1}.`
        )
      }
    }
    if (lessonId === "house-robber") {
      if (
        event.type === "mutate" &&
        p.variable === "take" &&
        finite(p.prevTwo) &&
        finite(p.currentValue) &&
        finite(p.next) &&
        finite(s.index) &&
        finite(s.prevOne)
      ) {
        add(
          event,
          "take",
          `What is the candidate total if you rob house ${s.index} (value ${p.currentValue})?`,
          [
            String(s.prevOne + p.currentValue),
            String(p.next),
            String(p.currentValue),
            String(s.prevOne),
          ],
          String(p.next),
          `The adjacent house cannot be included: use prevTwo + nums[index] = ${p.prevTwo} + ${p.currentValue} = ${p.next}.`
        )
      }
      if (
        event.type === "compare" &&
        finite(p.take) &&
        finite(p.skip) &&
        finite(p.best) &&
        finite(s.index)
      ) {
        const answer =
          p.take === p.skip
            ? "Both are equally good"
            : p.best === p.take
              ? "Take this house"
              : "Skip this house"
        add(
          event,
          p.take === p.skip
            ? "tie"
            : p.best === p.take
              ? "choose-take"
              : "choose-skip",
          `For house ${s.index}, take = ${p.take} and skip = ${p.skip}. Which candidate gives the best total?`,
          ["Take this house", "Skip this house", "Both are equally good"],
          answer,
          `best = max(${p.take}, ${p.skip}) = ${p.best}.${p.take === p.skip ? " Either choice gives the same total; the implementation breaks the tie toward take." : ""}`
        )
      }
      if (
        event.type === "mutate" &&
        p.variable === "prevTwo" &&
        finite(p.next) &&
        finite(s.best) &&
        finite(s.index) &&
        finite(s.take) &&
        finite(s.skip)
      ) {
        add(
          event,
          "roll",
          `After evaluating house ${s.index}, which variable supplies prevTwo for the next iteration?`,
          ["The old prevOne", "The new best", "The take candidate"],
          "The old prevOne",
          `prevTwo receives the old prevOne = ${p.next} before prevOne is replaced by best = ${s.best}; this preserves the non-adjacent subproblem.`
        )
      }
    }
    if (lessonId === "graph-bfs") {
      if (
        event.type === "compare" &&
        event.codeLine === "L7" &&
        typeof p.neighborId === "string" &&
        typeof p.currentId === "string" &&
        typeof p.alreadyVisited === "boolean" &&
        strings(s.visited)
      ) {
        add(
          event,
          p.alreadyVisited ? "skip-seen" : "discover",
          `While expanding ${p.currentId}, BFS inspects ${p.neighborId}. What should it do with this neighbor?`,
          [
            "Mark visited and enqueue at the back",
            "Skip the neighbor",
            "Enqueue again at the front",
          ],
          p.alreadyVisited
            ? "Skip the neighbor"
            : "Mark visited and enqueue at the back",
          `${p.neighborId} is ${p.alreadyVisited ? "already in" : "not in"} the visited set [${s.visited.join(", ")}]. ${p.alreadyVisited ? "Skipping prevents duplicate expansion." : "BFS marks it immediately so another edge cannot enqueue it twice."}`
        )
      }
      if (
        event.type === "mutate" &&
        event.codeLine === "L4" &&
        typeof p.currentId === "string"
      ) {
        const check = events[index - 1]
        const prior = events[index - 2]
        if (
          check?.codeLine === "L3" &&
          prior &&
          strings(check.snapshot.queue) &&
          check.snapshot.queue.length > 1
        ) {
          add(
            event,
            "fifo",
            "Which node will leave the frontier next?",
            check.snapshot.queue,
            p.currentId,
            `The trace takes ${p.currentId}, the front of [${check.snapshot.queue.join(", ")}]. FIFO expands earlier discoveries before later ones.`,
            prior
          )
        }
      }
      if (
        event.type === "compare" &&
        event.codeLine === "L5" &&
        typeof p.currentId === "string" &&
        typeof p.targetId === "string" &&
        typeof p.found === "boolean"
      ) {
        add(
          event,
          p.found ? "target-found" : "expand",
          `The active node is ${p.currentId} and the target is ${p.targetId}. Does BFS stop here or continue expanding?`,
          ["Stop and return this node", "Continue to inspect its neighbors"],
          p.found
            ? "Stop and return this node"
            : "Continue to inspect its neighbors",
          p.found
            ? "The dequeued node matches the target; FIFO has processed all earlier frontier levels."
            : "This node is not the target, but its unseen neighbors may extend the frontier toward it."
        )
      }
    }
    if (lessonId === "coin-change") {
      if (
        event.type === "memo-hit" &&
        finite(p.remaining) &&
        p.memoValue !== undefined
      ) {
        add(
          event,
          "memo-hit",
          `A call asks for remainder ${p.remaining}. What should the algorithm do next?`,
          [
            "Reuse the cached answer",
            "Explore every coin again",
            "Return zero",
          ],
          "Reuse the cached answer",
          `memo[${p.remaining}] already stores ${p.memoValue}; returning it avoids re-solving the same subproblem.`
        )
      }
      if (
        event.type === "base-case" &&
        finite(p.remaining) &&
        p.remaining < 0
      ) {
        add(
          event,
          "negative-remainder",
          `The call reaches remainder ${p.remaining}. Can this sequence of coins complete the amount?`,
          ["No: return INF", "Yes: return zero", "Yes: try smaller coins"],
          "No: return INF",
          `The remainder is negative, so this path overshot the amount. INF keeps an impossible branch out of the minimum.`
        )
      }
      if (
        event.type === "compare" &&
        event.codeLine === "L9" &&
        finite(p.remaining) &&
        typeof p.usable === "boolean" &&
        (finite(p.childValue) || p.childValue === "INF")
      ) {
        add(
          event,
          p.usable ? "usable-child" : "reject-child",
          `For remainder ${p.remaining}, a child returns ${p.childValue}. How should its result be used?`,
          [
            "Consider it with one additional coin",
            "Discard this impossible branch",
          ],
          p.usable
            ? "Consider it with one additional coin"
            : "Discard this impossible branch",
          p.usable
            ? `The child has a finite solution, so this route can contribute 1 + ${p.childValue} coins.`
            : "An INF child has no valid solution; adding a coin cannot turn it into a valid candidate."
        )
      }
    }

    if (lessonId === "rotting-oranges") {
      if (
        event.type === "compare" &&
        event.codeLine === "L8" &&
        p.neighbor &&
        typeof p.neighbor === "object" &&
        !Array.isArray(p.neighbor)
      ) {
        const neighbor = p.neighbor
        if (
          neighbor.inBounds === true &&
          typeof neighbor.isFresh === "boolean" &&
          finite(neighbor.row) &&
          finite(neighbor.col)
        ) {
          add(
            event,
            neighbor.isFresh ? "fresh-neighbor" : "skip-neighbor",
            `The current orange inspects grid cell (${neighbor.row}, ${neighbor.col}). Should that cell join the infection frontier?`,
            ["Rot it and enqueue it", "Skip this cell"],
            neighbor.isFresh ? "Rot it and enqueue it" : "Skip this cell",
            neighbor.isFresh
              ? "Only fresh orthogonal neighbors (value 1) can become new infection sources."
              : `The cell has value ${neighbor.value}; empty or already rotten cells must not be enqueued again.`
          )
        }
      }
      if (
        event.type === "mutate" &&
        event.codeLine === "L10" &&
        finite(p.nextMinute) &&
        Array.isArray(p.queue) &&
        events[index - 1]?.codeLine === "L8" &&
        events[index - 2]
      ) {
        add(
          event,
          "wave-minute",
          `An orange from minute ${p.nextMinute - 1} has found a fresh neighbor. Which wave does the new rotten orange join?`,
          [
            `Minute ${p.nextMinute - 1}`,
            `Minute ${p.nextMinute}`,
            `Minute ${p.nextMinute + 1}`,
          ],
          `Minute ${p.nextMinute}`,
          `The actual queue records the new orange at minute ${p.nextMinute}. Spread is simultaneous across a layer; each edge adds one minute.`,
          events[index - 2]
        )
      }
    }

    if (lessonId === "tree-dfs-traversal") {
      if (
        event.type === "result" &&
        event.codeLine === "L5" &&
        finite(p.currentValue)
      ) {
        add(
          event,
          "visit-preorder",
          `Node ${p.currentValue} has been popped. When is it appended to preorder output?`,
          [
            "Immediately, before its children",
            "After visiting its left child",
            "After both children",
          ],
          "Immediately, before its children",
          `The trace appends ${p.currentValue} before pushing children: preorder is root, left, right.`
        )
      }
      if (
        event.type === "mutate" &&
        event.codeLine === "L6" &&
        p.side === "right" &&
        finite(p.pushedValue) &&
        events[index + 1]?.payload.side === "left"
      ) {
        add(
          event,
          "stack-push-order",
          "Both children exist. Which one must be pushed first to visit the left child first?",
          ["Push the right child first", "Push the left child first"],
          "Push the right child first",
          `The trace pushes right child ${p.pushedValue} first. The left child is then on top of the LIFO stack and is popped before the right.`
        )
      }
    }

    if (
      lessonId === "maximum-depth" &&
      event.type === "result" &&
      event.codeLine === "L8" &&
      finite(p.returnValue) &&
      finite(p.leftDepth) &&
      finite(p.rightDepth)
    ) {
      add(
        event,
        p.leftDepth === p.rightDepth ? "equal-depth" : "unequal-depth",
        `Both child calls have returned: left depth ${p.leftDepth}, right depth ${p.rightDepth}. What depth does their parent return?`,
        [
          String(p.leftDepth + p.rightDepth + 1),
          String(p.returnValue),
          String(Math.max(p.leftDepth, p.rightDepth)),
        ],
        String(p.returnValue),
        `This node adds one level to the longer branch: 1 + max(${p.leftDepth}, ${p.rightDepth}) = ${p.returnValue}. Depth is not the sum of child depths.`
      )
    }

    if (lessonId === "heap-top-k" && event.type === "compare") {
      if (
        event.codeLine === "L3" &&
        finite(p.heapSize) &&
        finite(p.k) &&
        p.hasRoom === true
      ) {
        add(
          event,
          "heap-fill",
          `The heap holds ${p.heapSize} of ${p.k} values. How should the next value be considered?`,
          [
            "Insert it without comparing against the root",
            "Compare it to the root threshold",
          ],
          "Insert it without comparing against the root",
          "The heap is not full, so every value belongs to the top-k candidates so far."
        )
      }
      if (
        event.codeLine === "L6" &&
        finite(p.currentValue) &&
        finite(p.rootValue) &&
        typeof p.shouldReplace === "boolean"
      ) {
        add(
          event,
          p.shouldReplace ? "replace-root" : "skip-small",
          `The heap is full. Incoming value ${p.currentValue}; minimum root ${p.rootValue}. What happens?`,
          [
            "Replace the root and repair the heap",
            "Discard the incoming value",
          ],
          p.shouldReplace
            ? "Replace the root and repair the heap"
            : "Discard the incoming value",
          p.shouldReplace
            ? `${p.currentValue} > ${p.rootValue}; the weakest kept item is replaced and sift-down restores the min-heap.`
            : `${p.currentValue} is not greater than ${p.rootValue}; it cannot improve the k largest values.`
        )
      }
      if (
        event.codeLine === "L5" &&
        finite(p.parentValue) &&
        finite(p.childValue) &&
        typeof p.shouldSwap === "boolean"
      ) {
        add(
          event,
          "sift-up",
          `The child is ${p.childValue} and its parent is ${p.parentValue}. Does min-heap order require swapping them?`,
          ["Swap child and parent", "Keep them in place"],
          p.shouldSwap ? "Swap child and parent" : "Keep them in place",
          `A min-heap requires parent <= child. The trace ${p.shouldSwap ? "swaps" : "keeps"} these values to enforce that order.`
        )
      }
    }

    if (lessonId === "sliding-window-maximum" && event.type === "compare") {
      if (
        event.codeLine === "L5" &&
        finite(p.frontIndex) &&
        finite(p.windowFloor) &&
        typeof p.result === "boolean"
      ) {
        add(
          event,
          p.result ? "expire-front" : "keep-front",
          `The deque front is index ${p.frontIndex}; expired indices are <= ${p.windowFloor}. What happens to the front?`,
          ["Remove it from the front", "Keep it"],
          p.result ? "Remove it from the front" : "Keep it",
          p.result
            ? "That index lies outside the live window; it can no longer be its maximum."
            : "The front is still inside the live window and remains a valid maximum candidate."
        )
      }
      if (
        event.codeLine === "L8" &&
        finite(p.backValue) &&
        finite(p.currentValue) &&
        typeof p.result === "boolean"
      ) {
        add(
          event,
          p.result ? "dominate-back" : "keep-back",
          `Incoming value ${p.currentValue}, deque back value ${p.backValue}. Should the old back remain a maximum candidate?`,
          ["Pop the older value from the back", "Keep the older value"],
          p.result
            ? "Pop the older value from the back"
            : "Keep the older value",
          p.result
            ? "The new value is at least as large and expires later, so the old one is dominated."
            : "The older value is larger, so it remains a possible maximum until it expires."
        )
      }
    }

    if (
      lessonId === "word-break" &&
      event.type === "compare" &&
      p.phase === "candidate" &&
      typeof p.word === "string" &&
      finite(p.end) &&
      finite(p.start) &&
      typeof p.matches === "boolean" &&
      typeof p.reachable === "boolean" &&
      typeof p.accepted === "boolean"
    ) {
      const wrongWord =
        "No: the prefix is reachable, but the segment is not a dictionary word"
      const unreachable =
        "No: the segment matches a dictionary word, but the prefix is unreachable"
      const accepted =
        "Yes: the segment matches and the preceding prefix is reachable"
      const bothFail =
        "No: the segment does not match and the prefix is unreachable"
      const answer = p.accepted
        ? accepted
        : !p.matches && !p.reachable
          ? bothFail
          : !p.matches
            ? wrongWord
            : unreachable
      const finalExtension =
        p.accepted &&
        typeof s.s === "string" &&
        p.end === s.s.length &&
        p.start > 0
      const prefix = typeof s.s === "string" ? s.s.slice(0, p.start) : ""
      const { start, end } = p
      const laterReachable =
        finalExtension && Array.isArray(s.dp)
          ? s.dp.reduce<number>(
              (latest, value, boundary) =>
                value === true && boundary > start && boundary < end
                  ? boundary
                  : latest,
              -1
            )
          : -1
      const finalPrompt = finalExtension
        ? `Can the final segment "${p.word}" extend prefix "${prefix}" to finish the string?` +
          (typeof laterReachable === "number" &&
          laterReachable > p.start &&
          typeof s.s === "string"
            ? ` A longer prefix "${s.s.slice(0, laterReachable)}" was reachable earlier. Which conditions actually hold for this transition?`
            : " Which conditions actually hold?")
        : `Can "${p.word}" (indices ${p.start} to ${p.end - 1}) establish dp[${p.end}] = true from dp[${p.start}]? Which conditions actually hold?`
      add(
        event,
        finalExtension
          ? "final-extension"
          : p.accepted
            ? "extend"
            : p.matches
              ? "unreachable"
              : p.reachable
                ? "mismatch"
                : "both-fail",
        finalPrompt,
        [accepted, unreachable, wrongWord, bothFail],
        answer,
        `The trace checks dictionary membership (${p.matches ? "yes" : "no"}) and dp[${p.start}] (${p.reachable ? "true" : "false"}). Both must hold; this candidate is ${p.accepted ? "accepted" : "rejected"}.` +
          (finalExtension
            ? " Keeping each reachable prefix allows a successful continuation even if a longer dictionary word was available earlier."
            : "")
      )
    }
  }

  // Cover distinct concepts first; never invent questions on unsupported traces.
  const selected: Candidate[] = []
  const concepts = new Set<string>()
  const overlaps = (item: Candidate) =>
    selected.some(
      (other) => item.before < other.after && other.before < item.after
    )
  // Reserve space for the consequential final prefix transition, rather
  // than exhausting the round on early, shorter candidate checks.
  const prioritized = [
    ...candidates.filter(
      (candidate) => candidate.concept === "final-extension"
    ),
    ...candidates.filter(
      (candidate) => candidate.concept !== "final-extension"
    ),
  ]
  for (const candidate of prioritized) {
    if (selected.length >= 4) break
    if (concepts.has(candidate.concept) || overlaps(candidate)) continue
    selected.push(candidate)
    concepts.add(candidate.concept)
  }
  for (const candidate of candidates) {
    if (selected.length >= 2) break
    if (selected.includes(candidate) || overlaps(candidate)) continue
    selected.push(candidate)
  }
  return selected
    .sort((a, b) => a.before - b.before)
    .map(({ id, before, after, prompt, choices, answer, explanation }) => ({
      id,
      before,
      after,
      prompt,
      choices,
      answer,
      explanation,
    }))
}

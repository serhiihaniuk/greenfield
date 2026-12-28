import type { CatalogEntry } from "@/domains/lessons/catalog"

type FieldNote = {
  prompt: string
  reason: string
  anchor: string
}

const notes: Readonly<Record<string, FieldNote>> = {
  "maximum-depth": {
    prompt: "Find the maximum root-to-leaf depth of a binary tree.",
    reason: "Learn what a recursive call promises to return.",
    anchor: "A null subtree has depth 0; a node returns 1 + max(left, right).",
  },
  "coin-change": {
    prompt:
      "Find the fewest coins needed to make a target amount, or report that it is impossible.",
    reason: "See why different paths can solve the same subproblem.",
    anchor:
      "Memoize the minimum coin count for a remaining amount, including impossible amounts.",
  },
  "word-break": {
    prompt:
      "Decide whether a string can be split entirely into dictionary words.",
    reason:
      "Turn a branching search over word boundaries into reusable yes/no answers about prefixes.",
    anchor:
      "dp[end] means s[0:end] is segmentable. A dictionary word can extend only a reachable prefix (dp[start]).",
  },
  "house-robber": {
    prompt:
      "Find the largest possible sum of house values without choosing adjacent houses.",
    reason:
      "Reduce a DP table to the previous two answers once you know its state.",
    anchor:
      "best(i) = max(best(i−1), value(i) + best(i−2)). Never combine adjacent houses.",
  },
  "tree-dfs-traversal": {
    prompt:
      "Visit the nodes of a binary tree in preorder without using recursion.",
    reason: "Translate recursive execution into an explicit stack.",
    anchor: "For preorder, visit the popped node, then push right before left.",
  },
  "graph-bfs": {
    prompt:
      "Find a target starting from one graph node by exploring in breadth-first order.",
    reason: "Distinguish a frontier from the set of already discovered nodes.",
    anchor:
      "The queue processes nodes in nondecreasing distance; mark discovered on enqueue.",
  },
  "rotting-oranges": {
    prompt:
      "Determine how many minutes until all fresh oranges rot, or report impossibility.",
    reason:
      "Handle several simultaneous starting points without counting extra minutes.",
    anchor:
      "Seed the queue with all rotten oranges; each BFS layer is one minute.",
  },
  "binary-search": {
    prompt: "Find the target in a sorted array without scanning every cell.",
    reason:
      "Learn to discard candidates with a defensible invariant, not a memorized loop.",
    anchor:
      "In a closed interval, if the target exists, it stays inside [left, right].",
  },
  "heap-top-k": {
    prompt: "Find the k largest elements in the input.",
    reason: "Keep only information that can still affect the top-k answer.",
    anchor:
      "After each element, the heap contains the largest min(k, processed) values; its root is the cutoff.",
  },
  "sliding-window-maximum": {
    prompt: "Return the maximum value in every contiguous window of size k.",
    reason: "Use a deque to retain candidates without rescanning a window.",
    anchor:
      "Keep candidate indices in window order and their values nonincreasing; expire obsolete indices.",
  },
}

const sequences = [
  {
    id: "dp",
    title: "From recursion to DP",
    premise: "Define one subproblem → reuse the answer → compress the state.",
    ids: ["maximum-depth", "coin-change", "word-break", "house-robber"],
  },
  {
    id: "traversal",
    title: "Frontiers & traversal",
    premise:
      "Make the pending work visible, then decide when it becomes visited.",
    ids: ["tree-dfs-traversal", "graph-bfs", "rotting-oranges"],
  },
  {
    id: "selection",
    title: "Boundaries & candidates",
    premise:
      "Prove what you can safely eliminate instead of scanning everything.",
    ids: ["binary-search", "heap-top-k", "sliding-window-maximum"],
  },
] as const

export interface StudyMapLesson {
  entry: CatalogEntry
  note: FieldNote
}

export interface StudySequence {
  id: string
  title: string
  premise: string
  lessons: StudyMapLesson[]
}

/** The map orders real catalog entries, never unregistered or duplicate lessons. */
export function buildStudySequences(
  entries: readonly CatalogEntry[]
): StudySequence[] {
  const remaining = new Map(entries.map((entry) => [entry.id, entry]))
  const groups: StudySequence[] = []

  for (const sequence of sequences) {
    const lessons: StudyMapLesson[] = []
    for (const id of sequence.ids) {
      const entry = remaining.get(id)
      if (!entry) continue
      remaining.delete(id)
      lessons.push({ entry, note: notes[id] })
    }
    if (lessons.length) groups.push({ ...sequence, lessons })
  }

  if (remaining.size) {
    groups.push({
      id: "other",
      title: "More patterns",
      premise:
        "Find the state, name the invariant, and test the boundary cases.",
      lessons: [...remaining.values()]
        .sort((a, b) => a.featuredRank - b.featuredRank)
        .map((entry) => ({
          entry,
          note: {
            prompt: entry.summary,
            reason: entry.summary,
            anchor: entry.shortPatternNote,
          },
        })),
    })
  }
  return groups
}

/** A short task statement for the visual player, not a solution hint. */
export function getPrompt(lessonId: string): string {
  return notes[lessonId]?.prompt ?? ""
}

/** Mental-model note for the live execution inspector. */
export function getFieldNote(lessonId: string): FieldNote | undefined {
  return notes[lessonId]
}

/** Authored questions are prompts, not substitutes for projected runtime facts. */
const questions: Record<string, string> = {
  "maximum-depth": "What does one call return?",
  "coin-change": "When can you reuse a smaller answer?",
  "word-break": "Which word boundaries can you actually reach?",
  "house-robber": "When is skipping a house the better choice?",
  "tree-dfs-traversal": "Why push the right child first?",
  "graph-bfs": "Which node leaves the queue next?",
  "rotting-oranges": "Where does one minute end and the next begin?",
  "binary-search": "Which half can you safely rule out?",
  "heap-top-k": "Which value sets the cutoff?",
  "sliding-window-maximum": "Which candidates are still worth keeping?",
}
export function getPlate(lessonId?: string) {
  let index = 0
  for (const [chapter, group] of sequences.entries()) {
    for (const id of group.ids) {
      index += 1
      if (id === lessonId)
        return {
          family: group.id,
          chapter: chapter + 1,
          title: group.title,
          folio: String(index).padStart(2, "0"),
          question: questions[id],
        }
    }
  }
  return {
    family: "other",
    chapter: 0,
    title: "Algorithm studies",
    folio: "—",
    question: "What changes at this step?",
  }
}

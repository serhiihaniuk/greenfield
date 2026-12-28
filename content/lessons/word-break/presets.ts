import type { PresetDefinition } from "@/domains/lessons/types"

export const wordBreakPresets: PresetDefinition[] = [
  {
    id: "greedy-trap",
    label: "Greedy Trap",
    rawInput: JSON.stringify(
      { s: "abcd", wordDict: ["abc", "ab", "cd"] },
      null,
      2
    ),
    description:
      "Taking abc first strands d. Keep both reachable boundaries so ab + cd succeeds.",
  },
  {
    id: "unreachable-suffix",
    label: "Matching Suffix, Unreachable Prefix",
    rawInput: JSON.stringify({ s: "xcat", wordDict: ["cat"] }, null, 2),
    description:
      "The suffix cat exists in the dictionary, but boundary 1 cannot be reached.",
  },
  {
    id: "repeated-word",
    label: "Reuse a Word",
    rawInput: JSON.stringify({ s: "gogo", wordDict: ["go"] }, null, 2),
    description:
      "Dictionary words can be reused; the same transition reaches 2 and 4.",
  },
  {
    id: "empty-string",
    label: "Empty Prefix",
    rawInput: JSON.stringify({ s: "", wordDict: [] }, null, 2),
    description: "The empty prefix is already segmented with zero words.",
  },
]

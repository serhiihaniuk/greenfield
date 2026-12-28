import type { CodeTemplate } from "@/domains/lessons/types"

export const wordBreakCode: CodeTemplate = {
  language: "typescript",
  entryLine: "L1",
  lines: [
    {
      id: "L1",
      lineNumber: 1,
      text: "const dp = new Array<boolean>(s.length + 1)",
    },
    { id: "L2", lineNumber: 2, text: "dp[0] = true" },
    {
      id: "L3",
      lineNumber: 3,
      text: "for (let end = 1; end <= s.length; end++) {",
    },
    { id: "L4", lineNumber: 4, text: "  let parent: number | null = null" },
    {
      id: "L5",
      lineNumber: 5,
      text: "  for (let start = 0; start < end; start++) {",
    },
    {
      id: "L6",
      lineNumber: 6,
      text: "    if (wordDict.includes(s.slice(start, end)) && dp[start]) {",
    },
    { id: "L7", lineNumber: 7, text: "      parent = start; break" },
    { id: "L8", lineNumber: 8, text: "    }" },
    { id: "L9", lineNumber: 9, text: "  }" },
    { id: "L10", lineNumber: 10, text: "  dp[end] = parent !== null" },
    { id: "L11", lineNumber: 11, text: "}" },
    { id: "L12", lineNumber: 12, text: "return dp[s.length]" },
  ],
}

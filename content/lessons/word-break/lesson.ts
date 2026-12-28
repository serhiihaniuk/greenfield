import {
  defineApproachDefinition,
  defineLessonDefinition,
} from "@/domains/lessons/types"
import { toRequiredViews } from "@/domains/lessons/view-specs"
import { wordBreakCode } from "./approaches/prefix-dp/code"
import {
  parseWordBreakInput,
  traceWordBreak,
} from "./approaches/prefix-dp/trace"
import { projectWordBreak } from "./approaches/prefix-dp/project"
import { verifyWordBreak } from "./approaches/prefix-dp/verify"
import { wordBreakViews } from "./approaches/prefix-dp/views"
import { wordBreakPresets } from "./presets"

const approach = defineApproachDefinition({
  id: "prefix-dp",
  label: "Prefix DP",
  codeTemplate: wordBreakCode,
  parseInput: parseWordBreakInput,
  presets: wordBreakPresets,
  requiredViews: toRequiredViews(wordBreakViews),
  trace: traceWordBreak,
  project: projectWordBreak,
  verify: verifyWordBreak,
})

export const wordBreakLesson = defineLessonDefinition({
  id: "word-break",
  slug: "word-break",
  title: "Word Break",
  confusionType: "state-transition",
  shortPatternNote:
    "A dictionary suffix can extend a prefix only if that earlier prefix is already reachable.",
  approaches: [approach],
  defaultApproachId: approach.id,
  defaultMode: "full",
  viewportContract: {
    desktopMinWidth: 1366,
    desktopMinHeight: 768,
    avoidVerticalScroll: true,
    preferredLayout: "canvas-with-side-panels",
    maxVisibleSecondaryPanels: 1,
  },
})

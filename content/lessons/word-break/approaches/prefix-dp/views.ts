import { defineLessonViewSpecs } from "@/domains/lessons/view-specs"

export const wordBreakViews = defineLessonViewSpecs([
  {
    id: "prefix-boundaries",
    primitive: "sequence",
    title: "Prefix boundaries",
    role: "primary",
    viewport: { role: "primary" },
  },
  {
    id: "candidate-state",
    primitive: "state",
    title: "Candidate & dictionary",
    role: "support",
    viewport: { role: "support" },
  },
])

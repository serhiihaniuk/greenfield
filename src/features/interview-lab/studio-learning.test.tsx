import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { wordBreakLesson } from "../../../content/lessons/word-break/lesson"
import { listCatalogEntries } from "@/domains/lessons/catalog"
import { defineCodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import { buildPlainCodePresentation } from "@/features/player/code-presentation"
import { decorateCodePresentationWithExecutionTokens } from "@/features/player/code-trace-tokens"
import { defineStructuredNarration } from "@/domains/projection/narration"
import { getFieldNote } from "./field-notes"
import type { Frame } from "@/domains/projection/types"
import { CurriculumRail } from "./curriculum-rail"
import { ExecutionInspector } from "./execution-inspector"
import type { StudyProgress } from "./progress"

function codeFor(frame: Frame) {
  const approach = wordBreakLesson.approaches[0]
  const presentation = decorateCodePresentationWithExecutionTokens(
    buildPlainCodePresentation(approach.codeTemplate),
    frame
  )!
  return defineCodeTracePrimitiveFrameState({
    id: "code-trace",
    kind: "code-trace",
    data: { lines: presentation.lines, activeLineId: frame.codeLine },
  })
}

describe("studio learning surfaces", () => {
  it("uses the current real lesson, official track order, and only completed practice evidence", () => {
    const onSelect = vi.fn()
    const onOpenMap = vi.fn()
    const progress: StudyProgress = {
      version: 1,
      lessons: {
        "word-break": {
          completedRuns: 2,
          bestScore: { correct: 4, total: 4 },
          lastScore: { correct: 2, total: 4 },
        },
      },
    }
    render(
      <CurriculumRail
        entries={listCatalogEntries()}
        activeLessonId="binary-search"
        progress={progress}
        onSelect={onSelect}
        onOpenMap={onOpenMap}
      />
    )
    const nav = screen.getByRole("navigation", { name: "Curriculum" })
    const current = within(nav).getByRole("button", {
      name: /Binary Search, not practiced/,
    })
    expect(current).toHaveAttribute("aria-current", "page")
    const lesson = within(nav).getByRole("button", {
      name: /Word Break, last score 2 of 4, review missed predictions/,
    })
    expect(lesson).toHaveTextContent("2/4")
    expect(
      within(nav).getByRole("progressbar", { name: "Lessons practiced" })
    ).toHaveAttribute("aria-valuenow", "1")
    expect(within(nav).getByText("Review · 1")).toBeInTheDocument()
    fireEvent.click(lesson)
    expect(onSelect).toHaveBeenCalledWith("word-break")
    fireEvent.click(within(nav).getByRole("button", { name: "Open study map" }))
    expect(onOpenMap).toHaveBeenCalledOnce()
  })

  it("displays equivalent normalized authored statements only once, without hiding distinct reasons", () => {
    const approach = wordBreakLesson.approaches[0]
    const frame = approach.project(
      approach.trace(approach.parseInput(approach.presets[0].rawInput)),
      "full"
    )[0]
    const anchor = getFieldNote("word-break")!.anchor
    const distinctReason = "This exact transition records a candidate boundary."
    const duplicate = {
      ...frame,
      narration: defineStructuredNarration({
        family: "check",
        headline: anchor,
        reason: distinctReason,
        implication: anchor.toUpperCase() + " ",
      }),
    }
    render(
      <ExecutionInspector
        lessonId="word-break"
        frame={duplicate}
        frameIndex={0}
        frameCount={1}
      />
    )
    const inspector = screen.getByRole("complementary", {
      name: "Execution inspector",
    })
    expect(within(inspector).getAllByText(anchor)).toHaveLength(1)
    expect(within(inspector).getByText(distinctReason)).toBeInTheDocument()
    expect(
      within(inspector).queryByRole("region", { name: "Invariant" })
    ).toHaveTextContent("Stated in the current step.")
  })

  it("does not display unverified execution state or a highlighted source line in learner mode", () => {
    const approach = wordBreakLesson.approaches[0]
    const frame = approach.project(
      approach.trace(approach.parseInput(approach.presets[0].rawInput)),
      "full"
    )[0]
    render(
      <ExecutionInspector
        lessonId="word-break"
        frame={frame}
        frameIndex={0}
        frameCount={1}
        codePrimitive={codeFor(frame)}
        blockedMessage="Verification failed."
        statePrimitives={frame.primitives.filter(
          (primitive) => primitive.kind === "state"
        )}
      />
    )
    const inspector = screen.getByRole("complementary", {
      name: "Execution inspector",
    })
    expect(
      within(inspector).getByText("Verification failed.")
    ).toBeInTheDocument()
    expect(
      within(inspector).queryByRole("region", { name: "Current step" })
    ).not.toBeInTheDocument()
    expect(
      within(inspector).queryByRole("region", { name: "Current state" })
    ).not.toBeInTheDocument()
    expect(inspector.querySelector('[aria-current="step"]')).toBeNull()
  })

  it("updates the active line and current step from actual projected frames, and hides the next trace frame during practice", () => {
    const approach = wordBreakLesson.approaches[0]
    const events = approach.trace(
      approach.parseInput(approach.presets[0].rawInput)
    )
    const frames = approach.project(events, "full")
    const index = frames.findIndex((frame) => frame.codeLine === "L6")
    expect(index).toBeGreaterThan(0)
    const frame = frames[index]
    const previousFrame = frames[index - 1]
    const nextFrame = frames[index + 1]
    const { rerender } = render(
      <ExecutionInspector
        lessonId="word-break"
        frame={frame}
        frameIndex={index}
        frameCount={frames.length}
        codePrimitive={codeFor(frame)}
        previousFrame={previousFrame}
        nextFrame={nextFrame}
        statePrimitives={frame.primitives.filter(
          (primitive) => primitive.kind === "state"
        )}
      />
    )
    const inspector = screen.getByRole("complementary", {
      name: "Execution inspector",
    })
    expect(inspector.querySelector('[aria-current="step"]')).toHaveAttribute(
      "data-code-line",
      frame.codeLine
    )
    expect(
      within(inspector).getByRole("region", { name: "Current step" })
    ).toHaveTextContent(frame.codeLine)
    expect(
      within(inspector).getByRole("region", { name: "Invariant" })
    ).toHaveTextContent("dp[end]")
    expect(
      within(inspector).getByText(nextFrame.narration.summary)
    ).toBeInTheDocument()
    rerender(
      <ExecutionInspector
        lessonId="word-break"
        frame={nextFrame}
        frameIndex={index + 1}
        frameCount={frames.length}
        codePrimitive={codeFor(nextFrame)}
        previousFrame={frame}
        nextFrame={frames[index + 2]}
        practicing
      />
    )
    expect(inspector.querySelector('[aria-current="step"]')).toHaveAttribute(
      "data-code-line",
      nextFrame.codeLine
    )
    expect(
      within(inspector).queryByText(frames[index + 2].narration.summary)
    ).not.toBeInTheDocument()
  })
})

import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { listCatalogEntries } from "@/domains/lessons/catalog"
import { buildStudySequences, getPrompt } from "./field-notes"
import { recordPractice, resetProgress } from "./progress"
import { StudyMap } from "./study-map"

describe("study map", () => {
  it("orders every real lesson once and links the recursion and DP sequence", () => {
    const entries = listCatalogEntries()
    const groups = buildStudySequences([...entries, entries[0]])
    const lessons = groups.flatMap((group) => group.lessons)

    expect(new Set(lessons.map(({ entry }) => entry.id))).toEqual(
      new Set(entries.map(({ id }) => id))
    )
    expect(lessons.length).toBe(entries.length)
    expect(groups[0].lessons.map(({ entry }) => entry.id)).toEqual([
      "maximum-depth",
      "coin-change",
      "word-break",
      "house-robber",
    ])
    for (const { entry, note } of lessons) {
      expect(note.reason.length).toBeGreaterThan(15)
      expect(note.anchor.length).toBeGreaterThan(15)
      expect(getPrompt(entry.id).length).toBeGreaterThan(15)
    }
  })

  it("only maps lessons that exist in the provided catalog", () => {
    const entries = listCatalogEntries().filter(({ id }) => id === "word-break")
    const groups = buildStudySequences(entries)
    expect(
      groups.flatMap((group) => group.lessons).map(({ entry }) => entry.id)
    ).toEqual(["word-break"])
    expect(groups[0].lessons[0].note.anchor).toContain("dp[end]")
  })

  it("does not claim practice evidence for an unopened notebook", async () => {
    const onChoose = vi.fn()
    const onOpenChange = vi.fn()
    render(
      <StudyMap
        open
        entries={listCatalogEntries()}
        activeLessonId="binary-search"
        progress={resetProgress()}
        onChoose={onChoose}
        onOpenChange={onOpenChange}
      />
    )

    const dialog = await screen.findByRole("dialog", { name: "Study map" })
    expect(within(dialog).getAllByText("Not practiced")).toHaveLength(
      listCatalogEntries().length
    )
    const review = within(dialog).getByLabelText("Practice and review")
    expect(review).not.toHaveTextContent("Last")
    fireEvent.click(
      within(review).getByRole("button", {
        name: "Maximum Depth of Binary Tree",
      })
    )
    expect(onChoose).toHaveBeenCalledWith("maximum-depth")
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("returns directly to the real lesson with a missed latest practice", async () => {
    const onChoose = vi.fn()
    const onOpenChange = vi.fn()
    resetProgress()
    recordPractice("word-break", 3, 3)
    const progress = recordPractice("word-break", 1, 3)
    render(
      <StudyMap
        open
        entries={listCatalogEntries()}
        activeLessonId="binary-search"
        progress={progress}
        onChoose={onChoose}
        onOpenChange={onOpenChange}
      />
    )

    const dialog = await screen.findByRole("dialog", { name: "Study map" })
    const review = within(dialog).getByLabelText("Practice and review")
    expect(review).toHaveTextContent("Revisit a missed prediction")
    expect(within(dialog).getByText("Last 1/3 · Best 3/3")).toBeInTheDocument()
    fireEvent.click(within(review).getByRole("button", { name: /Word Break/ }))
    expect(onChoose).toHaveBeenCalledExactlyOnceWith("word-break")
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
  })
})

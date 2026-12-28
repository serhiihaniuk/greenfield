import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { loadProgress, recordPractice, resetProgress } from "./progress"

describe("device-local practice progress", () => {
  beforeEach(() => {
    localStorage.clear()
    resetProgress()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    resetProgress()
  })

  it("records only actual completed runs, preserves best score, and isolates lessons", () => {
    recordPractice("binary-search", 2, 3)
    recordPractice("binary-search", 3, 4)
    recordPractice("binary-search", 0, 2)
    recordPractice("house-robber", 1, 2)
    expect(loadProgress()).toEqual({
      version: 1,
      lessons: {
        "binary-search": {
          completedRuns: 3,
          bestScore: { correct: 3, total: 4 },
          lastScore: { correct: 0, total: 2 },
        },
        "house-robber": {
          completedRuns: 1,
          bestScore: { correct: 1, total: 2 },
          lastScore: { correct: 1, total: 2 },
        },
      },
    })
  })

  it("rejects empty/invalid scores and unsafe object keys", () => {
    recordPractice("binary-search", 0, 0)
    recordPractice("binary-search", -1, 2)
    recordPractice("binary-search", 3, 2)
    recordPractice("binary-search", 0.5, 2)
    recordPractice("binary-search", NaN, 2)
    recordPractice("__proto__", 2, 2)
    recordPractice("constructor", 2, 2)
    expect(loadProgress().lessons).toEqual({})
  })

  it("does not grant credit for corrupted or inconsistent storage records", () => {
    const key = "greenfield.interview-lab.progress.v1"
    localStorage.setItem(key, "this is not JSON")
    expect(loadProgress().lessons).toEqual({})
    localStorage.setItem(key, JSON.stringify({ version: 10, lessons: {} }))
    expect(loadProgress().lessons).toEqual({})
    localStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        lessons: {
          wrong: {
            completedRuns: 0,
            bestScore: { correct: 1, total: 1 },
            lastScore: { correct: 1, total: 1 },
          },
          invalid: {
            completedRuns: 1,
            bestScore: { correct: 1, total: 2 },
            lastScore: { correct: 2, total: 2 },
          },
          valid: {
            completedRuns: 1,
            bestScore: { correct: 1, total: 2 },
            lastScore: { correct: 1, total: 2 },
          },
        },
      })
    )
    expect(Object.keys(loadProgress().lessons)).toEqual(["valid"])
  })

  it("handles denied storage without losing session progress, even after a failed write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Quota exceeded")
    })
    recordPractice("word-break", 1, 2)
    recordPractice("word-break", 2, 2)
    expect(loadProgress().lessons["word-break"].completedRuns).toBe(2)
    expect(loadProgress().lessons["word-break"].bestScore).toEqual({
      correct: 2,
      total: 2,
    })
    expect(resetProgress().lessons).toEqual({})
  })

  it("does not modify unrelated local settings when clearing progress", () => {
    localStorage.setItem("other-key", "keep")
    recordPractice("graph-bfs", 1, 2)
    resetProgress()
    expect(localStorage.getItem("other-key")).toBe("keep")
    expect(loadProgress().lessons).toEqual({})
  })
})

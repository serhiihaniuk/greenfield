import { useState } from "react"
import { FieldPlate } from "./field-plate"
import { ArrowRight, BookOpen, CornerDownRight, RotateCcw } from "lucide-react"

import type { CatalogEntry } from "@/domains/lessons/catalog"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeaderClose,
  DialogTitle,
} from "@/shared/ui/dialog"
import { buildStudySequences } from "./field-notes"
import type { StudyProgress } from "./progress"
import "./study-map.css"
import "./studio-learning.css"

interface StudyMapProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: readonly CatalogEntry[]
  activeLessonId?: string
  onChoose: (slug: string) => void
  progress: StudyProgress
}

export function StudyMap({
  open,
  onOpenChange,
  entries,
  activeLessonId,
  onChoose,
  progress,
}: StudyMapProps) {
  const [chapter, setChapter] = useState("all")
  const groups = buildStudySequences(entries)
  const ordered = groups.flatMap((group) => group.lessons)
  const review = ordered.filter(({ entry }) => {
    const score = progress.lessons[entry.id]?.lastScore
    return score && score.correct < score.total
  })
  const unpracticed = ordered.find(
    ({ entry }) => !progress.lessons[entry.id]?.completedRuns
  )

  function choose(slug: string) {
    onOpenChange(false)
    onChoose(slug)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="study-map field-library"
        showCloseButton={false}
      >
        <header className="study-map-header">
          <div className="study-map-heading">
            <div className="study-map-kicker">
              <BookOpen size={15} aria-hidden="true" />
              Interview field guide
            </div>
            <DialogTitle className="study-map-title">Study map</DialogTitle>
            <DialogDescription className="study-map-subtitle">
              Learn a pattern, predict what happens next, and revisit what
              didn't stick.
            </DialogDescription>
          </div>
          <DialogHeaderClose
            srLabel="Close study map"
            className="study-map-close"
          />
        </header>

        <div
          className="field-library-filter"
          role="group"
          aria-label="Filter by chapter"
        >
          <span>Chapters</span>
          <button
            type="button"
            aria-pressed={chapter === "all"}
            onClick={() => setChapter("all")}
          >
            All lessons
          </button>
          {groups.map((group, i) => (
            <button
              key={group.id}
              type="button"
              aria-pressed={chapter === group.id}
              onClick={() => setChapter(group.id)}
            >
              {String(i + 1).padStart(2, "0")} · {group.title}
            </button>
          ))}
        </div>
        <div className="study-map-body">
          <aside className="study-map-review" aria-label="Practice and review">
            <div className="study-map-kicker">Review notebook</div>
            {review.length > 0 ? (
              <>
                <h3>Revisit a missed prediction</h3>
                <p>
                  These lessons had misses on your last completed practice. Open
                  one and use Predict again.
                </p>
                <ul className="study-map-review-list">
                  {review.map(({ entry }) => {
                    const score = progress.lessons[entry.id].lastScore
                    return (
                      <li key={entry.id}>
                        <Button
                          className="study-map-review-link"
                          variant="outline"
                          onClick={() => choose(entry.slug)}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>{entry.title}</span>
                          <span className="study-map-missed">
                            {score.correct}/{score.total}
                          </span>
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              </>
            ) : unpracticed ? (
              <>
                <h3>
                  {ordered.some(
                    ({ entry }) => progress.lessons[entry.id]?.completedRuns
                  )
                    ? "Try a new pattern"
                    : "Start with a subproblem"}
                </h3>
                <p>
                  No missed predictions from completed practice runs to review.
                  Try predicting the next change before revealing it.
                </p>
                <Button
                  className="study-map-next"
                  variant="outline"
                  onClick={() => choose(unpracticed.entry.slug)}
                >
                  <span>{unpracticed.entry.title}</span>
                  <ArrowRight size={14} aria-hidden="true" />
                </Button>
              </>
            ) : (
              <>
                <h3>
                  {ordered.length
                    ? "No current review items"
                    : "No available lessons"}
                </h3>
                <p>
                  {ordered.length
                    ? "No misses on your latest completed runs. Try another verified example without looking at the code."
                    : "Choose from a lesson when one is available in the catalog."}
                </p>
              </>
            )}
          </aside>

          <section
            className="study-map-sequences"
            aria-label="Learning sequences"
          >
            {groups.map((group, index) => (
              <section
                key={group.id}
                className="study-map-sequence"
                hidden={chapter !== "all" && chapter !== group.id}
                aria-labelledby={`study-map-${group.id}`}
              >
                <div className="study-map-sequence-heading">
                  <FieldPlate family={group.id} />
                  <span className="study-map-number" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 id={`study-map-${group.id}`}>{group.title}</h3>
                    <p>{group.premise}</p>
                  </div>
                </div>
                <ol className="study-map-lessons">
                  {group.lessons.map(({ entry, note }) => {
                    const current = entry.id === activeLessonId
                    const evidence = progress.lessons[entry.id]
                    const needsReview =
                      evidence &&
                      evidence.lastScore.correct < evidence.lastScore.total
                    return (
                      <li key={entry.id}>
                        <button
                          className="study-map-lesson"
                          type="button"
                          onClick={() => choose(entry.slug)}
                          aria-current={current ? "page" : undefined}
                        >
                          <div className="study-map-lesson-main">
                            <div className="study-map-lesson-heading">
                              <strong>{entry.title}</strong>
                              {current ? (
                                <span className="study-map-current">
                                  Current lesson
                                </span>
                              ) : null}
                            </div>
                            <span className="study-map-reason">
                              {note.reason}
                            </span>
                            <span className="study-map-anchor">
                              <CornerDownRight size={14} aria-hidden="true" />
                              <span>
                                <b>Anchor.</b> {note.anchor}
                              </span>
                            </span>
                          </div>
                          <div className="study-map-evidence">
                            {evidence?.completedRuns ? (
                              <>
                                <span
                                  className={
                                    needsReview
                                      ? "study-map-missed"
                                      : "study-map-correct"
                                  }
                                >
                                  {needsReview ? "Review" : "Practiced"}
                                </span>
                                <span>
                                  Last {evidence.lastScore.correct}/
                                  {evidence.lastScore.total} · Best{" "}
                                  {evidence.bestScore.correct}/
                                  {evidence.bestScore.total}
                                </span>
                              </>
                            ) : (
                              <span>Not practiced</span>
                            )}
                            <ArrowRight size={16} aria-hidden="true" />
                          </div>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </section>
            ))}
          </section>
          <aside className="study-map-notes" aria-label="Interview checklist">
            <div className="study-map-checklist">
              <h3>Before you write code</h3>
              <ol>
                <li>Name what the state means.</li>
                <li>Say what stays true after each step.</li>
                <li>Explain the base case or stopping rule.</li>
                <li>Test one counterexample.</li>
              </ol>
            </div>
            <p className="study-map-local">
              Scores reflect completed prediction exercises in this browser, not
              interview readiness.
            </p>
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  )
}

import {
  ArrowDownRight,
  ArrowUpRight,
  Circle,
  CheckCircle2,
  RotateCcw,
  Map,
} from "lucide-react"
import type { CatalogEntry } from "@/domains/lessons/catalog"
import { buildStudySequences } from "./field-notes"
import type { StudyProgress } from "./progress"
import "./studio-learning.css"

interface CurriculumRailProps {
  entries: readonly CatalogEntry[]
  activeLessonId?: string
  progress: StudyProgress
  onSelect: (slug: string) => void
  onOpenMap: () => void
}

const compactTitles: Record<string, string> = {
  "maximum-depth": "Maximum depth",
  "coin-change": "Coin change",
  "word-break": "Word break",
  "house-robber": "House robber",
  "tree-dfs-traversal": "Tree DFS",
  "graph-bfs": "Graph BFS",
  "rotting-oranges": "Rotting oranges",
  "binary-search": "Binary search",
  "heap-top-k": "Heap top-k",
  "sliding-window-maximum": "Window maximum",
}

const compactGroupTitles: Record<string, string> = {
  dp: "Recursion & DP",
  traversal: "Frontiers & traversal",
  selection: "Boundaries & candidates",
}

export function CurriculumRail({
  entries,
  activeLessonId,
  progress,
  onSelect,
  onOpenMap,
}: CurriculumRailProps) {
  const groups = buildStudySequences(entries)
  const lessons = groups.flatMap((group) => group.lessons)
  const practiced = lessons.filter(
    ({ entry }) => (progress.lessons[entry.id]?.completedRuns ?? 0) > 0
  )
  const missed = practiced.filter(({ entry }) => {
    const score = progress.lessons[entry.id].lastScore
    return score.correct < score.total
  })
  const suggested =
    missed[0] ??
    lessons.find(({ entry }) => !progress.lessons[entry.id]?.completedRuns)

  return (
    <nav className="studio-curriculum" aria-label="Curriculum">
      <div className="studio-rail-head">
        <span className="studio-eyebrow">Learning path</span>
        <button
          type="button"
          className="studio-icon-link"
          aria-label="Open study map"
          onClick={onOpenMap}
        >
          <Map size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="studio-rail-progress">
        <div className="studio-rail-progress-label">
          <span>
            <strong>{practiced.length}</strong>
            <span> / {lessons.length}</span>
          </span>
          <span>practiced</span>
        </div>
        <div
          className="studio-rail-progress-meter"
          role="progressbar"
          aria-label="Lessons practiced"
          aria-valuemin={0}
          aria-valuemax={Math.max(1, lessons.length)}
          aria-valuenow={practiced.length}
        >
          <span
            style={{
              width: `${lessons.length ? (practiced.length / lessons.length) * 100 : 0}%`,
            }}
          />
        </div>
        <span className="studio-rail-caption">
          Completed prediction runs only
        </span>
      </div>
      <div className="studio-rail-tracks">
        {groups.map((group, i) => (
          <section
            className="studio-rail-track"
            key={group.id}
            aria-labelledby={`studio-track-${group.id}`}
          >
            <h2 id={`studio-track-${group.id}`}>
              <span className="studio-track-number">
                {String(i + 1).padStart(2, "0")}
              </span>
              {compactGroupTitles[group.id] ?? group.title}
            </h2>
            <ol>
              {group.lessons.map(({ entry }) => {
                const active = entry.id === activeLessonId
                const record = progress.lessons[entry.id]
                const review =
                  record && record.lastScore.correct < record.lastScore.total
                const Icon = review
                  ? RotateCcw
                  : record?.completedRuns
                    ? CheckCircle2
                    : Circle
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      aria-current={active ? "page" : undefined}
                      aria-label={`${entry.title}${record?.completedRuns ? `, last score ${record.lastScore.correct} of ${record.lastScore.total}${review ? ", review missed predictions" : ""}` : ", not practiced"}`}
                      title={entry.title}
                      className="studio-rail-lesson"
                      onClick={() => onSelect(entry.slug)}
                    >
                      <Icon
                        className={`studio-rail-status ${review ? "needs-review" : record?.completedRuns ? "practiced" : ""}`}
                        size={13}
                        aria-hidden="true"
                      />
                      <span>{compactTitles[entry.id] ?? entry.title}</span>
                      {record?.completedRuns ? (
                        <span className="studio-rail-score">
                          {record.lastScore.correct}/{record.lastScore.total}
                        </span>
                      ) : (
                        active && (
                          <ArrowDownRight
                            className="studio-rail-active-arrow"
                            size={13}
                            aria-hidden="true"
                          />
                        )
                      )}
                    </button>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
      </div>
      <div className="studio-rail-next">
        <span className="studio-eyebrow">
          {missed.length
            ? `Review · ${missed.length}`
            : suggested
              ? "Suggested next"
              : "Notebook"}
        </span>
        {suggested ? (
          <button
            type="button"
            onClick={() => onSelect(suggested.entry.slug)}
            className="studio-next-link"
          >
            <span>
              {compactTitles[suggested.entry.id] ?? suggested.entry.title}
            </span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        ) : (
          <p>No current review items.</p>
        )}
        <button className="studio-map-link" type="button" onClick={onOpenMap}>
          View full study map <ArrowUpRight size={12} aria-hidden="true" />
        </button>
      </div>
    </nav>
  )
}

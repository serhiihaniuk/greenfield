import { useId, useRef, useState } from "react"
import { ChevronRight, Search } from "lucide-react"
import type { CatalogEntry } from "@/domains/lessons/catalog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeaderClose,
  DialogTitle,
} from "@/shared/ui/dialog"
import { buildStudySequences } from "./field-notes"
import type { StudyProgress } from "./progress"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  entries: readonly CatalogEntry[]
  activeLessonId?: string
  onChoose: (slug: string) => void
  progress: StudyProgress
}
const titles: Record<string, string> = {
  "maximum-depth": "Maximum depth",
  "coin-change": "Coin change",
  "word-break": "Word break",
  "house-robber": "House robber",
  "tree-dfs-traversal": "Tree DFS",
  "graph-bfs": "Graph BFS",
  "rotting-oranges": "Rotting oranges",
  "binary-search": "Binary search",
  "heap-top-k": "Top K with a heap",
  "sliding-window-maximum": "Sliding window maximum",
}
const groupNames: Record<string, string> = {
  dp: "Recursion & DP",
  traversal: "Trees & graphs",
  selection: "Search & selection",
}
export function StudyMap(p: Props) {
  return (
    <Dialog open={p.open} onOpenChange={p.onOpenChange}>
      {p.open && <Finder {...p} />}
    </Dialog>
  )
}
function Finder({
  entries,
  activeLessonId,
  onChoose,
  onOpenChange,
  progress,
}: Props) {
  const input = useRef<HTMLInputElement>(null),
    listId = useId()
  const [query, setQuery] = useState(""),
    [highlight, setHighlight] = useState<string | null>(null)
  const groups = buildStudySequences(entries),
    terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const filter = (entry: CatalogEntry, category: string) =>
    terms.every((t) =>
      [entry.title, entry.slug, titles[entry.id], category]
        .join(" ")
        .toLowerCase()
        .includes(t)
    )
  const filtered = groups
    .map((g) => ({
      ...g,
      lessons: g.lessons.filter(({ entry }) =>
        filter(entry, groupNames[g.id] ?? g.title)
      ),
    }))
    .filter((g) => g.lessons.length)
  const matches = filtered.flatMap((g) => g.lessons.map((l) => l.entry))
  const active =
    matches.find((e) => e.id === highlight) ??
    (!query ? matches.find((e) => e.id === activeLessonId) : undefined) ??
    matches[0]
  const practiced = entries.filter((e) => progress.lessons[e.id]?.completedRuns)
  function choose(slug: string) {
    onOpenChange(false)
    onChoose(slug)
  }
  function point(index: number) {
    const entry = matches[index]
    if (!entry) return
    setHighlight(entry.id)
    document
      .getElementById(listId + entry.id)
      ?.scrollIntoView?.({ block: "nearest" })
  }
  return (
    <DialogContent
      className="debug-finder"
      showCloseButton={false}
      initialFocus={input}
    >
      <DialogTitle className="sr-only">Find algorithm</DialogTitle>
      <DialogDescription className="sr-only">
        Search and open a problem. Use the arrow keys to choose and Enter to
        open.
      </DialogDescription>
      <div className="debug-find-head">
        <Search size={19} aria-hidden="true" />
        <input
          ref={input}
          role="combobox"
          aria-label="Find algorithm"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={active ? listId + active.id : undefined}
          autoComplete="off"
          placeholder="Find an algorithm…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setHighlight(null)
          }}
          onKeyDown={(e) => {
            const i = matches.findIndex((a) => a.id === active?.id),
              n = matches.length
            if (!n) return
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault()
              point((i + (e.key === "ArrowDown" ? 1 : n - 1)) % n)
            } else if (e.key === "Enter" && active) {
              e.preventDefault()
              choose(active.slug)
            }
          }}
        />
        <DialogHeaderClose srLabel="Close algorithm finder" />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Algorithms"
        className="debug-find-list"
      >
        {filtered.map((g) => (
          <div
            role="group"
            key={g.id}
            aria-labelledby={listId + g.id + "-group"}
          >
            <h3 id={listId + g.id + "-group"}>{groupNames[g.id] ?? g.title}</h3>
            {g.lessons.map(({ entry }) => (
              <button
                type="button"
                tabIndex={-1}
                role="option"
                key={entry.id}
                id={listId + entry.id}
                aria-label={entry.title}
                aria-current={entry.id === activeLessonId ? "page" : undefined}
                aria-selected={entry === active}
                onPointerMove={() => setHighlight(entry.id)}
                onClick={() => choose(entry.slug)}
              >
                <span>{titles[entry.id] ?? entry.title}</span>
                {entry.id === activeLessonId ? (
                  <small>Current</small>
                ) : progress.lessons[entry.id]?.completedRuns ? (
                  <small>Practiced</small>
                ) : null}
                {entry === active && (
                  <ChevronRight size={14} aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        ))}
      </div>
      {!matches.length && (
        <p role="status" className="debug-find-empty">
          No matching algorithms. Try another name.
        </p>
      )}
      {practiced.length > 0 && (
        <details className="debug-find-history">
          <summary>Practice history</summary>
          <ul>
            {practiced.map((entry) => {
              const p = progress.lessons[entry.id]
              return (
                <li key={entry.id}>
                  <button onClick={() => choose(entry.slug)}>
                    <b>{titles[entry.id] ?? entry.title}</b>
                    <span>
                      Last {p.lastScore.correct}/{p.lastScore.total} · Best{" "}
                      {p.bestScore.correct}/{p.bestScore.total}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </details>
      )}
    </DialogContent>
  )
}

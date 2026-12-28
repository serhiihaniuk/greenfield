export interface PracticeScore {
  correct: number
  total: number
}

export interface LessonProgress {
  completedRuns: number
  bestScore: PracticeScore
  lastScore: PracticeScore
}

export interface StudyProgress {
  version: 1
  lessons: Record<string, LessonProgress>
}

const STORAGE_KEY = "greenfield.interview-lab.progress.v1"
const empty = (): StudyProgress => ({ version: 1, lessons: {} })
let fallback = empty()
let pendingWrite = false

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function validId(id: string): boolean {
  return (
    /^[a-z0-9][a-z0-9-]{0,127}$/.test(id) &&
    id !== "constructor" &&
    id !== "prototype"
  )
}

function score(value: unknown): PracticeScore | undefined {
  if (!isObject(value)) return
  const { correct, total } = value
  if (
    typeof correct !== "number" ||
    typeof total !== "number" ||
    !Number.isSafeInteger(correct) ||
    !Number.isSafeInteger(total) ||
    total < 1 ||
    correct < 0 ||
    correct > total
  )
    return
  return { correct, total }
}

function better(a: PracticeScore, b: PracticeScore): boolean {
  return (
    a.correct / a.total > b.correct / b.total ||
    (a.correct / a.total === b.correct / b.total && a.total > b.total)
  )
}

function decode(value: unknown): StudyProgress {
  if (!isObject(value) || value.version !== 1 || !isObject(value.lessons))
    return empty()
  const lessons: Record<string, LessonProgress> = {}
  for (const [id, lesson] of Object.entries(value.lessons)) {
    if (!validId(id) || !isObject(lesson)) continue
    const { completedRuns } = lesson
    const bestScore = score(lesson.bestScore)
    const lastScore = score(lesson.lastScore)
    if (
      typeof completedRuns !== "number" ||
      !Number.isSafeInteger(completedRuns) ||
      completedRuns < 1 ||
      !bestScore ||
      !lastScore ||
      better(lastScore, bestScore)
    )
      continue
    lessons[id] = { completedRuns, bestScore, lastScore }
  }
  return { version: 1, lessons }
}

function copy(progress: StudyProgress): StudyProgress {
  return decode(progress)
}

function persist(progress: StudyProgress): StudyProgress {
  fallback = copy(progress)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress))
    pendingWrite = false
  } catch {
    // Private mode / quota / disabled storage must not interrupt practice.
    pendingWrite = true
  }
  return copy(fallback)
}

export function loadProgress(): StudyProgress {
  if (pendingWrite) return copy(fallback)
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) {
      fallback = empty()
    } else {
      try {
        fallback = decode(JSON.parse(raw) as unknown)
      } catch {
        fallback = empty()
      }
    }
  } catch {
    // Keep progress from this session if storage is not available.
  }
  return copy(fallback)
}

/** Call exactly once for a completed prediction run. Partial runs are not saved. */
export function recordPractice(
  lessonId: string,
  correct: number,
  total: number
): StudyProgress {
  const progress = loadProgress()
  const lastScore = score({ correct, total })
  if (!validId(lessonId) || !lastScore) return progress
  const previous = progress.lessons[lessonId]
  progress.lessons[lessonId] = {
    completedRuns: Math.min(
      Number.MAX_SAFE_INTEGER,
      (previous?.completedRuns ?? 0) + 1
    ),
    bestScore:
      previous && !better(lastScore, previous.bestScore)
        ? previous.bestScore
        : lastScore,
    lastScore,
  }
  return persist(progress)
}

/** Reset only Interview Lab progress, not preferences or other application data. */
export function resetProgress(): StudyProgress {
  return persist(empty())
}

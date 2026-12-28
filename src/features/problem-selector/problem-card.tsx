import { difficultyLabels, type CatalogEntry } from "@/domains/lessons/catalog"
import { getFieldNote, getPlate } from "@/features/interview-lab/field-notes"

/** Index entries, not a second grid of analytics cards and category badges. */
export function ProblemCard({
  entry,
  isActive,
  onSelect,
}: {
  entry: CatalogEntry
  isActive: boolean
  onSelect: () => void
}) {
  const plate = getPlate(entry.slug)
  return (
    <button
      type="button"
      className="field-index-entry"
      aria-current={isActive ? "page" : undefined}
      onClick={onSelect}
    >
      <span className="field-index-number">{plate.folio}</span>
      <span className="field-index-copy">
        <strong>{entry.title}</strong>
        <span>{getFieldNote(entry.slug)?.prompt ?? entry.summary}</span>
        <small>
          {difficultyLabels[entry.difficulty]}
          {isActive ? " · Currently open" : ""}
        </small>
      </span>
      <span aria-hidden="true" className="field-index-arrow">
        ↗
      </span>
    </button>
  )
}

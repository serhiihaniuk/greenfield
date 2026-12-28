import {
  BookOpenIcon,
  CompassIcon,
  CrosshairIcon,
  LayersIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
} from "lucide-react"
import { FieldPlate } from "./field-plate"
import { getPlate, getPrompt } from "./field-notes"

export type MobileView = "trace" | "source" | "context"

interface Props {
  title?: string
  lessonId?: string
  difficulty?: string
  mechanism?: string
  practicing: boolean
  canPredict: boolean
  onShowMap: () => void
  onStart: () => void
  onExit: () => void
  mobileView: MobileView
  onMobileView: (v: MobileView) => void
  hasSecondaryStage: boolean
  curriculumVisible: boolean
  onToggleCurriculum: () => void
  focusMode: boolean
  onToggleFocus: () => void
}

export function LabHeader({
  title,
  lessonId,
  difficulty,
  mechanism,
  practicing,
  canPredict,
  onShowMap,
  onStart,
  onExit,
  mobileView,
  onMobileView,
  hasSecondaryStage,
  curriculumVisible,
  onToggleCurriculum,
  focusMode,
  onToggleFocus,
}: Props) {
  const plate = getPlate(lessonId)
  return (
    <>
      <header className="lab-header">
        <div className="studio-brand-group">
          <button
            type="button"
            className="lab-brand"
            aria-label="Greenfield study map"
            disabled={practicing}
            onClick={onShowMap}
          >
            <img src="/greenfield.svg" alt="" width="34" height="34" />
            <span>
              greenfield<span className="lab-brand-dot">.</span>
            </span>
          </button>
          <button
            type="button"
            className="studio-header-icon studio-toggle-curriculum"
            aria-label="Toggle curriculum rail"
            aria-expanded={curriculumVisible && !focusMode}
            disabled={focusMode || practicing}
            title="Toggle lesson navigator"
            onClick={onToggleCurriculum}
          >
            {curriculumVisible ? (
              <PanelLeftCloseIcon size={19} />
            ) : (
              <PanelLeftOpenIcon size={19} />
            )}
          </button>
        </div>

        <span className="field-imprint">
          An illustrated algorithm companion
        </span>
        <div className="lab-header-actions">
          <button
            type="button"
            className="studio-header-icon studio-focus-mode"
            aria-label={focusMode ? "Exit focus mode" : "Focus visualization"}
            aria-pressed={focusMode}
            title={
              focusMode
                ? "Restore navigator and inspector"
                : "Expand the visualization"
            }
            onClick={onToggleFocus}
          >
            {focusMode ? (
              <PanelRightOpenIcon size={19} />
            ) : (
              <PanelRightCloseIcon size={19} />
            )}
            <span>{focusMode ? "Restore notes" : "Figure only"}</span>
          </button>
          <button
            type="button"
            className="lab-nav"
            aria-label="Study map"
            disabled={practicing}
            onClick={onShowMap}
          >
            <CompassIcon size={18} /> <span>Study map</span>
          </button>
          <button
            type="button"
            id="lab-practice-trigger"
            className="lab-action"
            disabled={!canPredict && !practicing}
            aria-pressed={practicing}
            title={
              practicing
                ? "Exit prediction practice"
                : canPredict
                  ? "Predict decisions and reveal the trace"
                  : "Prediction practice is unavailable for this run"
            }
            onClick={practicing ? onExit : onStart}
          >
            <CrosshairIcon size={18} />
            <span>{practicing ? "End drill" : "Predict"}</span>
          </button>
        </div>
      </header>

      <div className="field-titleband">
        <div className="field-folio" aria-hidden="true">
          <span>PLATE</span>
          <strong>{plate.folio}</strong>
        </div>
        <div className="field-titles">
          <div className="field-byline">
            <span>{plate.title}</span>
            <i aria-hidden="true">/</i>
            <span>{mechanism ?? "Walkthrough"}</span>
            {difficulty && (
              <>
                <i aria-hidden="true">/</i>
                <span>{difficulty}</span>
              </>
            )}
          </div>
          <h1>{title ?? "Opening trace…"}</h1>
          {lessonId && <p className="field-prompt">{getPrompt(lessonId)}</p>}
        </div>
        <FieldPlate family={plate.family} />
      </div>

      <nav className="lab-mobile-nav" aria-label="Workspace view">
        <button
          type="button"
          aria-pressed={
            mobileView === "trace" ||
            (mobileView === "context" && !hasSecondaryStage)
          }
          onClick={() => onMobileView("trace")}
        >
          <CrosshairIcon size={16} /> Trace
        </button>
        <button
          type="button"
          aria-pressed={mobileView === "source"}
          onClick={() => onMobileView("source")}
        >
          <BookOpenIcon size={16} /> Code & state
        </button>
        {hasSecondaryStage && (
          <button
            type="button"
            aria-pressed={mobileView === "context"}
            onClick={() => onMobileView("context")}
          >
            <LayersIcon size={16} /> Context
          </button>
        )}
      </nav>
    </>
  )
}

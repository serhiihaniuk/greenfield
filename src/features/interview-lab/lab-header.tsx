import {
  CompassIcon,
  CrosshairIcon,
  LayersIcon,
  PanelLeftIcon,
} from "lucide-react"
import { getPrompt } from "./field-notes"
export type MobileView = "trace" | "source" | "context"
interface Props {
  title?: string
  lessonId?: string
  practicing: boolean
  canPredict: boolean
  onShowMap: () => void
  onStart: () => void
  onExit: () => void
  mobileView: MobileView
  onMobileView: (v: MobileView) => void
  hasSecondaryStage: boolean
}
export function LabHeader({
  title,
  lessonId,
  practicing,
  canPredict,
  onShowMap,
  onStart,
  onExit,
  mobileView,
  onMobileView,
  hasSecondaryStage,
}: Props) {
  return (
    <>
      <header className="lab-header">
        <button
          type="button"
          className="lab-brand"
          aria-label="Greenfield study map"
          disabled={practicing}
          onClick={onShowMap}
        >
          <img src="/greenfield.svg" alt="" width="34" height="34" />
          <span>
            Greenfield<span className="lab-brand-dot">.</span>
          </span>
        </button>
        <div className="lab-current">
          <span className="lab-kicker">Algorithm studio</span>
          <h1>{title ?? "Opening trace…"}</h1>
        </div>
        <div className="lab-header-actions">
          <button
            type="button"
            className="lab-nav"
            aria-label="Study map"
            disabled={practicing}
            onClick={onShowMap}
          >
            <CompassIcon size={16} /> <span>Study map</span>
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
            <CrosshairIcon size={16} />{" "}
            <span>{practicing ? "End drill" : "Predict"}</span>
          </button>
        </div>
      </header>
      {lessonId && (
        <div className="lab-brief">
          <span className="lab-kicker">Problem</span>
          <p>{getPrompt(lessonId)}</p>
        </div>
      )}
      <nav className="lab-mobile-nav" aria-label="Workspace view">
        <button
          type="button"
          aria-pressed={
            mobileView === "trace" ||
            (mobileView === "context" && !hasSecondaryStage)
          }
          onClick={() => onMobileView("trace")}
        >
          <CrosshairIcon size={14} /> Trace
        </button>
        <button
          type="button"
          aria-pressed={mobileView === "source"}
          onClick={() => onMobileView("source")}
        >
          <PanelLeftIcon size={14} /> Code & state
        </button>
        {hasSecondaryStage && (
          <button
            type="button"
            aria-pressed={mobileView === "context"}
            onClick={() => onMobileView("context")}
          >
            <LayersIcon size={14} /> Context
          </button>
        )}
      </nav>
    </>
  )
}

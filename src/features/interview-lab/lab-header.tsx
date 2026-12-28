import type { ReactNode } from "react"
import {
  BookOpenIcon,
  ChevronDownIcon,
  CrosshairIcon,
  LayersIcon,
  SearchIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
} from "lucide-react"
export type MobileView = "trace" | "source" | "context"
interface Props {
  title?: string
  caseControls: ReactNode
  showContext: boolean
  onToggleContext: () => void
  practicing: boolean
  canPredict: boolean
  onShowMap: () => void
  onStart: () => void
  onExit: () => void
  mobileView: MobileView
  onMobileView: (v: MobileView) => void
  hasSecondaryStage: boolean
  focusMode: boolean
  onToggleFocus: () => void
}
export function LabHeader({
  title,
  caseControls,
  showContext,
  onToggleContext,
  practicing,
  canPredict,
  onShowMap,
  onStart,
  onExit,
  mobileView,
  onMobileView,
  hasSecondaryStage,
  focusMode,
  onToggleFocus,
}: Props) {
  return (
    <>
      <header
        className="lab-header debug-toolbar"
        aria-label="Debugger toolbar"
      >
        <h1 className="debug-lesson" aria-label={title ?? "Opening algorithm"}>
          <button
            type="button"
            aria-label="Find algorithm"
            title="Find algorithm (E)"
            onClick={onShowMap}
            disabled={practicing}
          >
            <SearchIcon size={16} />
            {title ?? "Opening trace…"}
            <ChevronDownIcon size={14} />
          </button>
        </h1>
        <div className="studio-case debug-scenario">{caseControls}</div>
        <div className="lab-header-actions">
          {hasSecondaryStage && (
            <button
              type="button"
              className="field-context-toggle debug-memory-control"
              onClick={onToggleContext}
              aria-pressed={showContext}
              aria-label={
                showContext ? "Hide working memory" : "Working memory"
              }
              title="Inspect stack and memo"
            >
              <LayersIcon size={15} />
              <span>Memory</span>
            </button>
          )}
          <button
            type="button"
            className="studio-header-icon studio-focus-mode"
            aria-label={focusMode ? "Exit focus mode" : "Focus visualization"}
            aria-pressed={focusMode}
            onClick={onToggleFocus}
            title={focusMode ? "Restore code and notes" : "Focus visualization"}
          >
            {focusMode ? (
              <PanelRightOpenIcon size={16} />
            ) : (
              <PanelRightCloseIcon size={16} />
            )}
            <span>{focusMode ? "Restore" : "Focus"}</span>
          </button>
          <button
            type="button"
            id="lab-practice-trigger"
            aria-label={practicing ? "End drill" : "Predict"}
            className="lab-action"
            disabled={!canPredict && !practicing}
            aria-pressed={practicing}
            onClick={practicing ? onExit : onStart}
          >
            <CrosshairIcon size={15} />
            <span>{practicing ? "End drill" : "Predict"}</span>
          </button>
        </div>
      </header>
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

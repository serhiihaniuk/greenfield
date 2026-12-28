import {
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  useCallback,
  useLayoutEffect,
  useRef,
  type CSSProperties,
} from "react"
import { useNavigate } from "react-router"
import {
  ChevronDownIcon,
  SearchIcon,
  ZapIcon,
  PlayIcon,
  PauseIcon,
  EllipsisIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  KeyboardIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
} from "lucide-react"

import { buildCheckpoints } from "@/features/interview-lab/checkpoints"
import { loadProgress, recordPractice } from "@/features/interview-lab/progress"
import { PracticeCoach } from "@/features/interview-lab/practice-coach"
import { StudyMap } from "@/features/interview-lab/study-map"
import { LabHeader, type MobileView } from "@/features/interview-lab/lab-header"
import { FramePin } from "@/features/interview-lab/frame-pin"
import { CurriculumRail } from "@/features/interview-lab/curriculum-rail"
import { ExecutionInspector } from "@/features/interview-lab/execution-inspector"
import { StudioStage } from "@/widgets/lesson-player/studio-stage"
import { inlineStateFor } from "@/widgets/lesson-player/studio-stage-model"
import type { PlaybackSpeed } from "@/features/player/types"
import "@/features/interview-lab/lab.css"
import { listLessons } from "@/domains/lessons/loaders"
import {
  listCatalogEntries,
  mechanismLabels,
  difficultyLabels,
} from "@/domains/lessons/catalog"
import type { Frame } from "@/domains/projection/types"
import { defineCodeTracePrimitiveFrameState } from "@/entities/visualization/primitives"
import type { PrimitiveFrameState } from "@/entities/visualization/types"
import { CommandShortcutHints } from "@/features/commands/shortcut-presentation"
import { useCommandHotkeys } from "@/features/commands/use-command-hotkeys"
import { isCommandEnabled, type AppCommand } from "@/features/commands/types"
import {
  buildLessonCommandPalette,
  commandDisabled,
  getStaticLessonCommands,
  groupVisibleCommands,
  type LessonPlayerCommandContext,
} from "@/features/player/commands"
import { PLAYBACK_SPEED_MS } from "@/features/player/runtime"
import {
  buildPlainCodePresentation,
  type CodePresentation,
} from "@/features/player/code-presentation"
import { decorateCodePresentationWithExecutionTokens } from "@/features/player/code-trace-tokens"
import { useLessonPlayerStore } from "@/features/player/store"
import { AuthorReview } from "@/widgets/author-review/author-review"
import { PresetStudioDialog } from "@/widgets/lesson-player/preset-studio-dialog"
import { VerificationBlockerDialog } from "@/widgets/lesson-player/verification-blocker-dialog"
import { ProblemSelectorDialog } from "@/features/problem-selector/problem-selector-dialog"
import { collectRelatedIssues } from "@/widgets/author-review/model"

import { Button } from "@/shared/ui/button"
import { Badge } from "@/shared/ui/badge"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/shared/ui/command"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/select"
import {
  Dialog,
  DialogDescription,
  DialogContent,
  DialogHeaderClose,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { ThemeCustomizer } from "@/shared/ui/theme-customizer"

type LessonPlayerProps = {
  lessonId?: string
}

const STATIC_COMMANDS = getStaticLessonCommands()

type StageCompositionRole =
  | "support"
  | "primary"
  | "co-primary"
  | "secondary"
  | "context"

function getStageCompositionRole(
  primitive: PrimitiveFrameState
): StageCompositionRole {
  const role = primitive.viewport?.role

  if (role === "support") {
    return "support"
  }

  if (role === "primary") {
    return "primary"
  }

  if (role === "co-primary") {
    return "co-primary"
  }

  if (role === "secondary") {
    return "secondary"
  }

  if (role === "context") {
    return "context"
  }

  if (primitive.kind === "state") {
    return "support"
  }

  if (role === "tertiary") {
    return "support"
  }

  return "primary"
}

function splitPrimitives(primitives: PrimitiveFrameState[]) {
  const supportPrimitives = primitives.filter(
    (primitive) => getStageCompositionRole(primitive) === "support"
  )
  const primaryPrimitives = primitives.filter(
    (primitive) => getStageCompositionRole(primitive) === "primary"
  )
  const coPrimaryPrimitives = primitives.filter(
    (primitive) => getStageCompositionRole(primitive) === "co-primary"
  )
  const secondaryPrimitives = primitives.filter(
    (primitive) => getStageCompositionRole(primitive) === "secondary"
  )
  const contextPrimitives = primitives.filter(
    (primitive) => getStageCompositionRole(primitive) === "context"
  )

  return {
    primaryPrimitives:
      primaryPrimitives.length > 0
        ? primaryPrimitives
        : primitives.filter((primitive) => {
            const role = getStageCompositionRole(primitive)
            return role !== "support" && role !== "secondary"
          }),
    supportPrimitives,
    coPrimaryPrimitives,
    secondaryPrimitives,
    contextPrimitives,
  }
}

function buildCodeTracePrimitive(
  code: CodePresentation | undefined,
  activeFrame: Frame | undefined
) {
  const decoratedCode = decorateCodePresentationWithExecutionTokens(
    code,
    activeFrame
  )

  return defineCodeTracePrimitiveFrameState({
    id: "code-trace",
    kind: "code-trace",
    title: "Code Trace",
    subtitle:
      "Active line highlighting stays synchronized to the current frame.",
    data: {
      lines: decoratedCode?.lines ?? [],
      activeLineId: activeFrame?.codeLine,
      background: decoratedCode?.background,
      foreground: decoratedCode?.foreground,
    },
    viewport: {
      role: "secondary",
      preferredWidth: 380,
      minHeight: 360,
    },
  })
}

export function LessonPlayer({ lessonId }: LessonPlayerProps) {
  const {
    lesson,
    approach,
    approachId,
    inputSource,
    selectedPresetId,
    rawInput,
    parsedInput,
    trace,
    frames,
    currentFrameIndex,
    playbackStatus,
    playbackSpeed,
    verification,
    authorMode,
    failure,
    initialize,
    setLessonId,
    setApproachId,
    selectPreset,
    setRawInput,
    applyCustomInput,
    play,
    pause,
    previousFrame,
    nextFrame,
    jumpToFirst,
    jumpToLast,
    reset,
    scrubTo,
    setPlaybackSpeed,
    toggleAuthorMode,
  } = useLessonPlayerStore((state) => state)

  const [studyMapOpen, setStudyMapOpen] = useState(false)
  const [curriculumVisible, setCurriculumVisible] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [practiceTrace, setPracticeTrace] = useState<Frame[] | null>(null)
  const [mobileView, setMobileView] = useState<MobileView>("trace")
  const [studyProgress, setStudyProgress] = useState(loadProgress)
  const practicing =
    practiceTrace === frames &&
    frames.length > 0 &&
    verification?.isValid === true
  const checkpoints = useMemo(
    () =>
      verification?.isValid && lesson
        ? buildCheckpoints(lesson.id, trace, frames)
        : [],
    [lesson, frames, trace, verification]
  )
  const eventIds = useMemo(() => frames.map((f) => f.sourceEventId), [frames])
  const pinIdentity = useMemo(
    () => JSON.stringify([approachId, parsedInput, frames.length]),
    [approachId, parsedInput, frames.length]
  )
  const closePractice = useCallback(() => {
    setPracticeTrace(null)
    window.requestAnimationFrame(() =>
      document
        .getElementById("lab-practice-trigger")
        ?.focus({ preventScroll: true })
    )
  }, [])
  useEffect(() => {
    if (!practicing) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        closePractice()
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [practicing, closePractice])

  const [codePresentation, setCodePresentation] = useState<CodePresentation>()
  const [presetStudioOpen, setPresetStudioOpen] = useState(false)
  const [presetStudioView, setPresetStudioView] = useState<
    "presets" | "custom"
  >("presets")
  const [hotkeysOpen, setHotkeysOpen] = useState(false)
  const [commandOpen, setCommandOpen] = useState(false)
  const [problemSelectorOpen, setProblemSelectorOpen] = useState(false)
  const [selectedPrimitiveId, setSelectedPrimitiveId] = useState<string>()
  const lessons = useMemo(() => listLessons(), [])
  const catalogEntries = useMemo(() => listCatalogEntries(), [])
  const navigate = useNavigate()
  const activeFrame = frames[currentFrameIndex]
  const mobileCaptionRef = useRef<HTMLParagraphElement>(null)
  useLayoutEffect(() => {
    if (mobileCaptionRef.current) mobileCaptionRef.current.scrollTop = 0
  }, [activeFrame?.id])
  const previousVisibleFrame =
    currentFrameIndex > 0 ? frames[currentFrameIndex - 1] : undefined
  const nextVisibleFrame =
    currentFrameIndex + 1 < frames.length
      ? frames[currentFrameIndex + 1]
      : undefined
  const activeEvent = trace.find(
    (event) => event.id === activeFrame?.sourceEventId
  )
  const activePrimitives = useMemo(
    () => activeFrame?.primitives ?? [],
    [activeFrame]
  )
  const {
    primaryPrimitives,
    supportPrimitives,
    coPrimaryPrimitives,
    secondaryPrimitives,
    contextPrimitives,
  } = splitPrimitives(activePrimitives)
  const inlineState = inlineStateFor(
    primaryPrimitives,
    supportPrimitives,
    coPrimaryPrimitives
  )
  const inspectorState = supportPrimitives.filter(
    (primitive) => !inlineState.some((item) => item.id === primitive.id)
  )
  const hasSecondaryStage = secondaryPrimitives.length > 0
  const activeCatalogEntry = catalogEntries.find(
    (entry) => entry.id === lesson?.id
  )
  const currentFrameLabel =
    frames.length === 0 ? "0/0" : `${currentFrameIndex + 1}/${frames.length}`
  const visualChangeLabel = activeFrame?.visualChangeType ?? "-"
  const verificationBlocked = verification?.isValid === false
  const learnerModeBlocked = verificationBlocked && !authorMode
  const verificationBlockerOpen = learnerModeBlocked && !presetStudioOpen
  const blockingIssues = collectRelatedIssues(
    verification,
    activeFrame,
    activeEvent,
    3
  )
  const codeTracePrimitive = buildCodeTracePrimitive(
    codePresentation,
    activeFrame
  )
  const activePreset =
    approach?.presets.find((preset) => preset.id === selectedPresetId) ??
    approach?.presets[0]

  const inspectFrameById = useCallback(
    (frameId: string) => {
      const frameIndex = frames.findIndex(
        (candidate) => candidate.id === frameId
      )
      if (frameIndex >= 0) {
        scrubTo(frameIndex)
      }
    },
    [frames, scrubTo]
  )

  const inspectEventById = useCallback(
    (eventId: string) => {
      const frameIndex = frames.findIndex(
        (candidate) => candidate.sourceEventId === eventId
      )
      if (frameIndex >= 0) {
        scrubTo(frameIndex)
      }
    },
    [frames, scrubTo]
  )

  useEffect(() => {
    initialize(lessonId)
  }, [initialize, lessonId])

  useEffect(() => {
    if (!approach) return
    let cancelled = false
    setCodePresentation(buildPlainCodePresentation(approach.codeTemplate))

    import("@/features/player/code")
      .then(({ tokenizeCodeTemplate }) =>
        tokenizeCodeTemplate(approach.codeTemplate)
      )
      .then((presentation) => {
        if (!cancelled) setCodePresentation(presentation)
      })
      .catch(() => {
        // Leave the plain-text presentation in place if highlighting fails.
      })

    return () => {
      cancelled = true
    }
  }, [approach])

  useEffect(() => {
    if (failure?.kind === "input-parse") {
      setPresetStudioView("custom")
      setPresetStudioOpen(true)
    }
  }, [failure])

  useEffect(() => {
    if (
      selectedPrimitiveId &&
      !activePrimitives.some(
        (primitive) => primitive.id === selectedPrimitiveId
      )
    ) {
      setSelectedPrimitiveId(undefined)
    }
  }, [activePrimitives, selectedPrimitiveId])

  const stepPlayback = useEffectEvent(() => {
    if (playbackStatus === "playing") nextFrame()
  })

  useEffect(() => {
    if (playbackStatus !== "playing") return
    const timer = window.setTimeout(
      stepPlayback,
      PLAYBACK_SPEED_MS[playbackSpeed]
    )
    return () => {
      window.clearTimeout(timer)
    }
  }, [currentFrameIndex, playbackSpeed, playbackStatus])

  const openPresetStudio = useCallback(
    (view: "presets" | "custom" = "presets") => {
      setPresetStudioView(view)
      setPresetStudioOpen(true)
    },
    []
  )

  const togglePlayback = useCallback(
    () => (playbackStatus === "playing" ? pause() : play()),
    [playbackStatus, pause, play]
  )

  const commandContext = useMemo<LessonPlayerCommandContext>(
    () => ({
      lessons,
      lesson,
      approachId,
      selectedPresetId,
      playbackSpeed,
      playbackStatus,
      learnerModeBlocked,
      authorMode,
      problemSelectorOpen,
      commandOpen,
      hotkeysOpen,
      presetStudioOpen,
      hasFrames: frames.length > 0,
      hasPreviousFrame: currentFrameIndex > 0,
      hasNextFrame: currentFrameIndex + 1 < frames.length,
      setLessonId,
      setApproachId,
      selectPreset,
      setPlaybackSpeed,
      play,
      pause,
      togglePlayback,
      previousFrame,
      nextFrame,
      jumpToFirst,
      jumpToLast,
      reset,
      toggleAudit: toggleAuthorMode,
      openProblemSelector: () => setProblemSelectorOpen(true),
      openCommandPalette: () => setCommandOpen(true),
      closeCommandPalette: () => setCommandOpen(false),
      toggleHotkeys: () => setHotkeysOpen((value) => !value),
      openPresetStudio,
    }),
    [
      approachId,
      authorMode,
      commandOpen,
      currentFrameIndex,
      frames.length,
      hotkeysOpen,
      openPresetStudio,
      jumpToFirst,
      jumpToLast,
      learnerModeBlocked,
      lesson,
      lessons,
      nextFrame,
      pause,
      playbackSpeed,
      playbackStatus,
      play,
      previousFrame,
      problemSelectorOpen,
      presetStudioOpen,
      reset,
      selectPreset,
      selectedPresetId,
      setApproachId,
      setLessonId,
      setPlaybackSpeed,
      toggleAuthorMode,
      togglePlayback,
    ]
  )
  const paletteCommands = useMemo(() => buildLessonCommandPalette(), [])
  // A palette choice is dispatched after the palette closes. Keyboard commands
  // still use the real modal state and cannot advance the trace behind it.
  const paletteContext = useMemo(
    () => ({ ...commandContext, commandOpen: false }),
    [commandContext]
  )
  const paletteGroups = useMemo(
    () => Object.entries(groupVisibleCommands(paletteCommands, paletteContext)),
    [paletteContext, paletteCommands]
  )
  const hotkeyCommands = useMemo(
    () => STATIC_COMMANDS.filter((command) => command.shortcuts?.length),
    []
  )
  const hotkeyHelpCommands = useMemo(
    () =>
      hotkeyCommands.filter((command) =>
        command.scope === "player" ? true : command.scope !== undefined
      ),
    [hotkeyCommands]
  )
  const commandById = useMemo(
    () => new Map(STATIC_COMMANDS.map((command) => [command.id, command])),
    []
  )

  useCommandHotkeys(
    practicing || studyMapOpen ? [] : hotkeyCommands,
    commandContext
  )

  const runCommand = useCallback(
    (command: AppCommand<LessonPlayerCommandContext>) => {
      if (!isCommandEnabled(command, commandContext)) {
        return
      }

      command.run(commandContext)
    },
    [commandContext]
  )
  const firstFrameCommand = commandById.get("jump-first")
  const previousFrameCommand = commandById.get("previous-frame")
  const nextFrameCommand = commandById.get("next-frame")
  const lastFrameCommand = commandById.get("jump-last")
  const resetPlaybackCommand = commandById.get("reset-playback")
  const problemSelectorCommand = commandById.get("open-problem-selector")
  const presetStudioCommand = commandById.get("open-preset-studio")
  const customInputCommand = commandById.get("open-custom-input")
  const auditCommand = commandById.get("toggle-audit")
  const shortcutsCommand = commandById.get("toggle-hotkeys")

  function showStudyMap() {
    pause()
    setStudyProgress(loadProgress())
    setStudyMapOpen(true)
  }

  function chooseLesson(slug: string) {
    setCurriculumVisible(false)
    setStudyMapOpen(false)
    setMobileView("trace")
    navigate("/lessons/" + slug)
  }

  const caseControls = (
    <div className="studio-case-controls" aria-label="Execution scenario">
      <button
        type="button"
        className="studio-case-picker"
        aria-label="Open preset studio"
        disabled={practicing}
        onClick={() =>
          presetStudioCommand
            ? runCommand(presetStudioCommand)
            : openPresetStudio()
        }
      >
        <span className="studio-case-label">
          {inputSource === "custom" ? "custom" : "Case"}
        </span>
        <span className="studio-case-name">
          {inputSource === "custom"
            ? "Your input"
            : (activePreset?.label ?? "Choose example")}
        </span>
        <ChevronDownIcon size={16} aria-hidden="true" />
      </button>
      <span className="studio-case-separator" />
      <Select
        value={approachId || null}
        disabled={practicing}
        onValueChange={(value) => value && setApproachId(value)}
      >
        <SelectTrigger
          size="sm"
          aria-label="Approach"
          className="studio-approach"
        >
          <SelectValue placeholder="Approach" className="studio-approach-label">
            {approach?.label ?? "Approach"}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Approaches</SelectLabel>
            {lesson?.approaches.map((entry) => (
              <SelectItem key={entry.id} value={entry.id}>
                {entry.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <button
        type="button"
        className="studio-ghost-icon studio-edit-input"
        aria-label="Custom input"
        title="Edit the example input"
        disabled={
          practicing ||
          (customInputCommand
            ? commandDisabled(customInputCommand, commandContext)
            : false)
        }
        onClick={() => customInputCommand && runCommand(customInputCommand)}
      >
        <SlidersHorizontalIcon size={18} />
        <span>Edit input</span>
      </button>
    </div>
  )

  const effectiveMobileView =
    mobileView === "context" && !hasSecondaryStage ? "trace" : mobileView
  return (
    <main
      className="lab-shell field-guide"
      data-mobile-view={effectiveMobileView}
      data-nav={curriculumVisible && !practicing && !focusMode}
      data-focus={focusMode}
      data-practicing={practicing}
    >
      <LabHeader
        title={lesson?.title}
        lessonId={lesson?.id}
        difficulty={
          activeCatalogEntry
            ? difficultyLabels[activeCatalogEntry.difficulty]
            : undefined
        }
        mechanism={
          activeCatalogEntry?.mechanisms[0]
            ? mechanismLabels[activeCatalogEntry.mechanisms[0]]
            : undefined
        }
        practicing={practicing}
        canPredict={
          checkpoints.length > 0 &&
          verification?.isValid === true &&
          !authorMode
        }
        mobileView={mobileView}
        onMobileView={setMobileView}
        hasSecondaryStage={hasSecondaryStage}
        curriculumVisible={curriculumVisible}
        onToggleCurriculum={() => setCurriculumVisible((visible) => !visible)}
        focusMode={focusMode}
        onToggleFocus={() => setFocusMode((enabled) => !enabled)}
        onShowMap={showStudyMap}
        onExit={closePractice}
        onStart={() => {
          if (!checkpoints[0]) return
          pause()
          scrubTo(checkpoints[0].before)
          setMobileView("trace")
          setFocusMode(false)
          setPracticeTrace(frames)
        }}
      />

      <div className="lab-workspace">
        <aside className="studio-navigator">
          <CurriculumRail
            entries={catalogEntries}
            activeLessonId={lesson?.id}
            progress={studyProgress}
            onSelect={chooseLesson}
            onOpenMap={showStudyMap}
          />
        </aside>

        <StudioStage
          runIdentity={(lesson?.id ?? "none") + pinIdentity}
          runFrames={frames}
          frame={activeFrame}
          previousFrame={previousVisibleFrame}
          primary={primaryPrimitives}
          companions={coPrimaryPrimitives}
          context={contextPrimitives}
          secondary={secondaryPrimitives}
          inlineState={inlineState}
          selectedPrimitiveId={selectedPrimitiveId}
          codePrimitive={codeTracePrimitive}
          caseControls={caseControls}
          practicing={practicing}
          verified={verification?.isValid === true}
        />

        <div
          id="left"
          data-testid="support-column"
          className="studio-reference"
        >
          <ExecutionInspector
            key={(lesson?.id ?? "") + (effectiveMobileView === "source" ? ":source" : ":trace")}
            initialReading={effectiveMobileView === "source" ? "source" : "notes"}
            lessonId={lesson?.id}
            frame={activeFrame}
            frameIndex={currentFrameIndex}
            frameCount={frames.length}
            codePrimitive={codeTracePrimitive}
            statePrimitives={inspectorState}
            selectedPrimitiveId={selectedPrimitiveId}
            previousFrame={previousVisibleFrame}
            nextFrame={nextVisibleFrame}
            practicing={practicing}
            blockedMessage={
              learnerModeBlocked
                ? "Learner mode is blocked until verification issues are inspected in lesson audit."
                : undefined
            }
          />
          {failure && (
            <div className="studio-runtime-failure">
              <strong>Runtime failure · {failure.kind}</strong>
              <p>{failure.message}</p>
            </div>
          )}
        </div>

        <VerificationBlockerDialog
          open={verificationBlockerOpen}
          verification={verification}
          failure={failure}
          blockingIssues={blockingIssues.blocking}
          onOpenAuditMode={toggleAuthorMode}
          onInspectInput={() => openPresetStudio("custom")}
        />

        {authorMode ? (
          <div
            data-testid="author-review-drawer"
            className="absolute inset-x-0 bottom-0 z-10 border-t border-border/40 bg-card/95 backdrop-blur-sm"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border/20 px-4 py-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">lesson audit</Badge>
                  <Badge variant="outline">frame {currentFrameLabel}</Badge>
                  <Badge variant="outline">change {visualChangeLabel}</Badge>
                  <Badge variant="outline">status {playbackStatus}</Badge>
                </div>
                <div>
                  <h2 className="text-sm font-medium text-foreground">
                    Audit the live runtime
                  </h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Verification, frame diffs, narration binding, and event
                    history stay attached to the same state the learner sees.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Badge
                  variant={
                    verification?.isValid === false ? "destructive" : "outline"
                  }
                >
                  verification{" "}
                  {verification?.isValid === false ? "blocked" : "ok"}
                </Badge>
                <Badge variant="outline">
                  code {activeFrame?.codeLine ?? "-"}
                </Badge>
                <Badge variant="outline">
                  views{" "}
                  {primaryPrimitives.length +
                    coPrimaryPrimitives.length +
                    secondaryPrimitives.length +
                    contextPrimitives.length}
                </Badge>
                <Button size="xs" variant="ghost" onClick={toggleAuthorMode}>
                  <CommandShortcutHints command={auditCommand} />
                  Close
                </Button>
              </div>
            </div>
            <div className="flex items-center gap-2 border-b border-border/20 px-4 py-1.5 text-xs text-muted-foreground">
              <ShieldCheckIcon className="size-3.5" />
              Runtime audit is internal QA tooling. Use it to verify trust, not
              to replace the learner-facing view.
            </div>
            <div className="max-h-90 overflow-y-auto p-4">
              <AuthorReview
                frame={activeFrame}
                previousFrame={previousVisibleFrame}
                nextFrame={nextVisibleFrame}
                event={activeEvent}
                verification={verification}
                trace={trace}
                frames={frames}
                selectedPrimitiveId={selectedPrimitiveId}
                onInspectPreviousFrame={previousFrame}
                onInspectNextFrame={nextFrame}
                onJumpToFrameId={inspectFrameById}
                onJumpToEventId={inspectEventById}
                onFocusPrimitiveId={setSelectedPrimitiveId}
              />
            </div>
          </div>
        ) : null}
      </div>

      {!practicing && activeFrame && !learnerModeBlocked && (
        <p
          className="lab-mobile-caption"
          ref={mobileCaptionRef}
          tabIndex={0}
          aria-label="Current step narration"
        >
          <span>{activeFrame.codeLine}</span>
          {activeFrame.narration.summary}
        </p>
      )}
      {practicing && lesson ? (
        <PracticeCoach
          checkpoints={checkpoints}
          scrubTo={scrubTo}
          onClose={closePractice}
          onComplete={(correct, total) =>
            setStudyProgress(recordPractice(lesson.id, correct, total))
          }
        />
      ) : null}
      <footer hidden={practicing} className="lab-footer">
        <div className="studio-scrub-row">
          <div className="studio-step-label" aria-hidden="true">
            <span>Step</span>
            <strong>
              {String(frames.length ? currentFrameIndex + 1 : 0).padStart(
                2,
                "0"
              )}
            </strong>
            <span>/ {frames.length}</span>
          </div>
          <div
            className="studio-timeline"
            style={
              {
                "--studio-progress": `${frames.length > 1 ? (currentFrameIndex / (frames.length - 1)) * 100 : 0}%`,
              } as CSSProperties
            }
          >
            <div className="studio-timeline-track" aria-hidden="true">
              {checkpoints.map((checkpoint) => (
                <span
                  key={checkpoint.id}
                  className="studio-timeline-mark"
                  style={{
                    left: `${(checkpoint.before / Math.max(1, frames.length - 1)) * 100}%`,
                  }}
                  title="Prediction checkpoint"
                />
              ))}
            </div>
            <input
              aria-label="Timeline"
              disabled={frames.length <= 1 || learnerModeBlocked}
              max={Math.max(frames.length - 1, 0)}
              min={0}
              onChange={(event) => scrubTo(Number(event.currentTarget.value))}
              step={1}
              type="range"
              value={Math.min(
                currentFrameIndex,
                Math.max(frames.length - 1, 0)
              )}
            />
          </div>
          <span className="studio-scrub-caption">
            {playbackStatus === "playing"
              ? "Playing"
              : playbackStatus === "ended"
                ? "Complete"
                : "Step through"}
          </span>
        </div>
        <div className="studio-control-row">
          <div className="studio-transport-left">
            <button
              type="button"
              className="studio-tool-button"
              aria-label="Open problem selector"
              onClick={() =>
                problemSelectorCommand
                  ? runCommand(problemSelectorCommand)
                  : setProblemSelectorOpen(true)
              }
              disabled={
                problemSelectorCommand
                  ? commandDisabled(problemSelectorCommand, commandContext)
                  : false
              }
            >
              <SearchIcon size={18} />
              <span>Find a lesson</span>
              <CommandShortcutHints command={problemSelectorCommand} />
            </button>
            {lesson && activeFrame && verification?.isValid && (
              <FramePin
                key={lesson.id + pinIdentity}
                lesson={lesson.id}
                run={pinIdentity}
                eventIds={eventIds}
                index={currentFrameIndex}
                onJump={scrubTo}
              />
            )}
          </div>

          <div className="lab-transport" aria-label="Playback controls">
            <button
              type="button"
              className="studio-transport-icon"
              aria-label="First frame"
              title="First frame"
              onClick={() => firstFrameCommand && runCommand(firstFrameCommand)}
              disabled={
                firstFrameCommand
                  ? commandDisabled(firstFrameCommand, commandContext)
                  : learnerModeBlocked
              }
            >
              <ChevronFirstIcon size={21} />
            </button>
            <button
              type="button"
              className="studio-transport-step"
              aria-label="Previous frame"
              title="Previous frame (A or ←)"
              onClick={() =>
                previousFrameCommand && runCommand(previousFrameCommand)
              }
              disabled={
                previousFrameCommand
                  ? commandDisabled(previousFrameCommand, commandContext)
                  : learnerModeBlocked
              }
            >
              <ChevronLeftIcon size={20} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="studio-play"
              aria-label={
                playbackStatus === "playing" ? "Pause playback" : "Play trace"
              }
              title={
                playbackStatus === "playing"
                  ? "Pause playback (Space)"
                  : "Play trace (Space)"
              }
              disabled={learnerModeBlocked || frames.length < 2}
              onClick={() => {
                if (
                  playbackStatus !== "playing" &&
                  currentFrameIndex === frames.length - 1
                )
                  jumpToFirst()
                togglePlayback()
              }}
            >
              {playbackStatus === "playing" ? (
                <PauseIcon size={20} />
              ) : (
                <PlayIcon size={20} />
              )}
            </button>
            <button
              type="button"
              className="studio-transport-step studio-transport-next"
              aria-label="Next frame"
              title="Next frame (D or →)"
              onClick={() => nextFrameCommand && runCommand(nextFrameCommand)}
              disabled={
                nextFrameCommand
                  ? commandDisabled(nextFrameCommand, commandContext)
                  : learnerModeBlocked
              }
            >
              <span>Next</span>
              <ChevronRightIcon size={20} />
            </button>
            <button
              type="button"
              className="studio-transport-icon"
              aria-label="Last frame"
              title="Last frame"
              onClick={() => lastFrameCommand && runCommand(lastFrameCommand)}
              disabled={
                lastFrameCommand
                  ? commandDisabled(lastFrameCommand, commandContext)
                  : learnerModeBlocked
              }
            >
              <ChevronLastIcon size={21} />
            </button>
            <button
              type="button"
              className="studio-transport-icon studio-reset"
              aria-label="Reset playback"
              title="Reset playback"
              onClick={() =>
                resetPlaybackCommand && runCommand(resetPlaybackCommand)
              }
              disabled={
                resetPlaybackCommand
                  ? commandDisabled(resetPlaybackCommand, commandContext)
                  : learnerModeBlocked
              }
            >
              <RotateCcwIcon size={17} />
            </button>
          </div>

          <div className="studio-transport-right">
            <Select
              value={playbackSpeed}
              onValueChange={(value) =>
                value && setPlaybackSpeed(value as PlaybackSpeed)
              }
            >
              <SelectTrigger
                size="sm"
                aria-label="Playback speed"
                className="studio-speed"
              >
                <ZapIcon size={15} />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Playback speed</SelectLabel>
                  {Object.keys(PLAYBACK_SPEED_MS).map((speed) => (
                    <SelectItem key={speed} value={speed}>
                      {speed}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <button
              type="button"
              className="studio-tool-button studio-audit"
              aria-label="Lesson audit"
              aria-pressed={authorMode}
              data-blocked={learnerModeBlocked}
              title="Inspect verification and frame diffs"
              onClick={() => auditCommand && runCommand(auditCommand)}
              disabled={
                auditCommand
                  ? commandDisabled(auditCommand, commandContext)
                  : false
              }
            >
              <ShieldCheckIcon size={18} />
              <span>Audit</span>
            </button>
            <button
              type="button"
              className="studio-ghost-icon studio-help"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              onClick={() => shortcutsCommand && runCommand(shortcutsCommand)}
              disabled={
                shortcutsCommand
                  ? commandDisabled(shortcutsCommand, commandContext)
                  : false
              }
            >
              <KeyboardIcon size={18} />
            </button>
            <ThemeCustomizer className="studio-ghost-icon studio-theme" />
            <button
              className="studio-ghost-icon lab-mobile-more"
              type="button"
              aria-label="Workspace actions"
              onClick={() => setCommandOpen(true)}
            >
              <EllipsisIcon size={21} />
            </button>
          </div>
        </div>
      </footer>

      <StudyMap
        open={studyMapOpen}
        onOpenChange={setStudyMapOpen}
        entries={catalogEntries}
        activeLessonId={lesson?.id}
        progress={studyProgress}
        onChoose={chooseLesson}
      />
      <CommandDialog
        open={commandOpen}
        onOpenChange={setCommandOpen}
        title="Command Palette"
        description="Run playback, audit, and workspace actions from the shared command registry."
      >
        <CommandInput placeholder="Search playback, audit, and workspace actions..." />
        <CommandList>
          <CommandEmpty>No matching workspace actions.</CommandEmpty>
          {paletteGroups.map(([group, commands]) => (
            <CommandGroup key={group} heading={group}>
              {commands.map((command) => (
                <CommandItem
                  key={command.id}
                  value={`${command.title} ${command.description ?? ""}`}
                  keywords={command.keywords}
                  disabled={commandDisabled(command, paletteContext)}
                  onSelect={() => {
                    setCommandOpen(false)
                    if (isCommandEnabled(command, paletteContext))
                      command.run(paletteContext)
                  }}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate font-medium text-foreground">
                      {command.title}
                    </div>
                    {command.description ? (
                      <div className="truncate text-xs text-muted-foreground">
                        {command.description}
                      </div>
                    ) : null}
                  </div>
                  {command.shortcutHints?.length ? (
                    <CommandShortcut>
                      <CommandShortcutHints command={command} />
                    </CommandShortcut>
                  ) : null}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>

      <Dialog open={hotkeysOpen} onOpenChange={setHotkeysOpen}>
        <DialogContent
          className="field-dialog flex max-h-[min(90vh,40rem)] flex-col overflow-hidden p-0 sm:max-w-lg"
          showCloseButton={false}
        >
          <DialogHeader className="border-b border-border/30 px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <DialogTitle>Commands & Shortcuts</DialogTitle>
                <DialogDescription>
                  Keep your eyes on the trace. Use these keys to move through a run.
                </DialogDescription>
              </div>
              <DialogHeaderClose srLabel="Close keyboard shortcuts" />
            </div>
          </DialogHeader>
          <div className="grid max-h-112 gap-1 overflow-y-auto p-3">
            {hotkeyHelpCommands.map((command) => (
              <div
                key={command.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted/50"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-foreground">{command.title}</div>
                  {command.description ? (
                    <div className="text-xs leading-relaxed text-muted-foreground">
                      {command.description}
                    </div>
                  ) : null}
                </div>
                <CommandShortcutHints
                  command={command}
                  className="shrink-0 justify-end self-start"
                />
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {presetStudioOpen ? (
        <PresetStudioDialog
          open={presetStudioOpen}
          onOpenChange={setPresetStudioOpen}
          approach={approach}
          inputSource={inputSource}
          selectedPresetId={selectedPresetId}
          rawInput={rawInput}
          preferredView={presetStudioView}
          shortcutHints={presetStudioCommand?.shortcutHints}
          onSelectPreset={selectPreset}
          onApplyCustomInput={(nextRawInput) => {
            setRawInput(nextRawInput)
            applyCustomInput()
          }}
        />
      ) : null}

      {problemSelectorOpen ? (
        <ProblemSelectorDialog
          open={problemSelectorOpen}
          onOpenChange={setProblemSelectorOpen}
          activeLessonId={lesson?.id}
          entries={catalogEntries}
          shortcutHints={problemSelectorCommand?.shortcutHints}
          onSelectLesson={(slug) => {
            navigate(`/lessons/${slug}`)
            setProblemSelectorOpen(false)
          }}
        />
      ) : null}
    </main>
  )
}

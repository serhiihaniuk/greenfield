import { useMemo, useState } from "react"
import { PlayIcon } from "lucide-react"

import type { ApproachDefinition } from "@/domains/lessons/types"
import { CommandShortcutHints } from "@/features/commands/shortcut-presentation"
import type { InputSource } from "@/features/player/types"
import { Button } from "@/shared/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeaderClose,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog"
import { Textarea } from "@/shared/ui/textarea"

const CUSTOM_ENTRY_ID = "__custom__"

type PresetStudioView = "presets" | "custom"

type PresetStudioDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  approach?: ApproachDefinition
  inputSource: InputSource
  selectedPresetId?: string
  rawInput: string
  preferredView: PresetStudioView
  shortcutHints?: readonly (readonly string[])[]
  onSelectPreset: (presetId: string) => void
  onApplyCustomInput: (rawInput: string) => void
}

export function PresetStudioDialog({
  open,
  onOpenChange,
  approach,
  inputSource,
  selectedPresetId,
  rawInput,
  preferredView,
  shortcutHints,
  onSelectPreset,
  onApplyCustomInput,
}: PresetStudioDialogProps) {
  const [selectedEntryId, setSelectedEntryId] = useState<string>(() =>
    preferredView === "custom"
      ? CUSTOM_ENTRY_ID
      : (selectedPresetId ?? approach?.presets[0]?.id ?? CUSTOM_ENTRY_ID)
  )
  const [customDraft, setCustomDraft] = useState(() => rawInput)

  const activePreset = useMemo(
    () => approach?.presets.find((preset) => preset.id === selectedPresetId),
    [approach?.presets, selectedPresetId]
  )
  const selectedPreset = useMemo(
    () =>
      selectedEntryId === CUSTOM_ENTRY_ID
        ? undefined
        : approach?.presets.find((preset) => preset.id === selectedEntryId),
    [approach?.presets, selectedEntryId]
  )
  const detailPreset = selectedPreset ?? activePreset ?? approach?.presets[0]
  const selectedIsActive =
    !!detailPreset &&
    detailPreset.id === selectedPresetId &&
    inputSource === "preset"
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="field-dialog debug-presets"
        showCloseButton={false}
      >
        <DialogHeader className="border-b border-border/30 px-5 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <DialogTitle>Preset Studio</DialogTitle>
              <DialogDescription className="sr-only">
                Select an input scenario for the current approach.
              </DialogDescription>
              {shortcutHints?.length ? (
                <CommandShortcutHints shortcutHints={shortcutHints} />
              ) : null}
            </div>
            <DialogHeaderClose srLabel="Close preset studio" />
          </div>
        </DialogHeader>

        <div className="debug-preset-content">
          <div
            className="debug-preset-choices"
            role="group"
            aria-label="Input scenarios"
          >
            {approach?.presets.map((preset) => (
              <button
                type="button"
                key={preset.id}
                aria-pressed={selectedEntryId === preset.id}
                onClick={() => setSelectedEntryId(preset.id)}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={selectedEntryId === CUSTOM_ENTRY_ID}
              onClick={() => setSelectedEntryId(CUSTOM_ENTRY_ID)}
            >
              Custom input
            </button>
          </div>
          {selectedEntryId === CUSTOM_ENTRY_ID ? (
            <>
              <label className="debug-preset-label" htmlFor="custom-json">
                Input JSON
              </label>
              <Textarea
                id="custom-json"
                aria-label="Custom input editor"
                value={customDraft}
                onChange={(event) => setCustomDraft(event.target.value)}
                rows={8}
                spellCheck={false}
              />
              {activePreset && (
                <button
                  className="debug-preset-reset"
                  onClick={() => setCustomDraft(activePreset.rawInput)}
                >
                  Load from {activePreset.label}
                </button>
              )}
            </>
          ) : (
            <>
              {detailPreset?.description && <p>{detailPreset.description}</p>}
              <pre tabIndex={0} aria-label="Input JSON">
                <code>{detailPreset?.rawInput}</code>
              </pre>
            </>
          )}
        </div>
        <div className="debug-preset-actions">
          {selectedEntryId === CUSTOM_ENTRY_ID ? (
            <>
              {selectedPresetId && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    onSelectPreset(selectedPresetId)
                    onOpenChange(false)
                  }}
                >
                  Use active preset
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => {
                  onApplyCustomInput(customDraft)
                  onOpenChange(false)
                }}
              >
                Apply custom input
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCustomDraft(detailPreset?.rawInput ?? "")
                  setSelectedEntryId(CUSTOM_ENTRY_ID)
                }}
              >
                Edit as custom
              </Button>
              <Button
                size="sm"
                disabled={!detailPreset || selectedIsActive}
                onClick={() => {
                  if (detailPreset) {
                    onSelectPreset(detailPreset.id)
                    onOpenChange(false)
                  }
                }}
              >
                <PlayIcon data-icon="inline-start" />
                {selectedIsActive ? "Active" : "Run preset"}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

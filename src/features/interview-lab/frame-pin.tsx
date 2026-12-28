import { useState } from "react"
import { Bookmark, CornerDownLeft, X } from "lucide-react"
const key = (lesson: string) => "greenfield:frame-pin:v1:" + lesson
type Pin = { run: string; event: string; index: number }
type Props = {
  lesson: string
  run: string
  eventIds: string[]
  index: number
  onJump: (index: number) => void
}

function readPin(lesson: string): Pin | null {
  try {
    const item = JSON.parse(
      localStorage.getItem(key(lesson)) || "null"
    ) as Pin | null
    return item &&
      Number.isSafeInteger(item.index) &&
      typeof item.event === "string" &&
      typeof item.run === "string"
      ? item
      : null
  } catch {
    return null
  }
}

export function FramePin({ lesson, run, eventIds, index, onJump }: Props) {
  const [pin, setPin] = useState(() => readPin(lesson))
  const valid =
    pin &&
    pin.run === run &&
    pin.index >= 0 &&
    eventIds[pin.index] === pin.event
  const here = valid && pin.index === index
  function save(next: Pin | null) {
    setPin(next)
    try {
      if (next) localStorage.setItem(key(lesson), JSON.stringify(next))
      else localStorage.removeItem(key(lesson))
    } catch {
      /* Still pinned for this session. */
    }
  }
  return (
    <div className="lab-pin" data-valid-pin={Boolean(valid)}>
      <button
        className="lab-icon-button"
        type="button"
        aria-pressed={Boolean(here)}
        title={here ? "Remove pinned step" : "Pin this step for later"}
        aria-label={here ? "Remove pinned step" : "Pin current step"}
        onClick={() =>
          save(here ? null : { run, event: eventIds[index], index })
        }
      >
        {here ? <X size={15} /> : <Bookmark size={15} />}
      </button>
      {valid && !here ? (
        <button
          type="button"
          className="lab-pin-link"
          title="Return to your pinned step"
          onClick={() => onJump(pin.index)}
        >
          <CornerDownLeft size={13} /> Pin {pin.index + 1}
        </button>
      ) : null}
      {here ? <span className="lab-pin-link">Pinned</span> : null}
    </div>
  )
}

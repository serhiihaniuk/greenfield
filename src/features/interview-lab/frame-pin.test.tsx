import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest"
import { FramePin } from "./frame-pin"

describe("frame pin", () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)
  it("only restores the matching input and evidence, not just another trace of the same length", () => {
    const props = {
      lesson: "lesson",
      run: "x",
      eventIds: ["a", "b"],
      index: 1,
      onJump: vi.fn(),
    }
    const mounted = render(<FramePin {...props} />)
    fireEvent.click(screen.getByRole("button", { name: "Pin current step" }))
    mounted.unmount()
    const next = render(<FramePin {...props} run="y" index={0} />)
    expect(screen.queryByRole("button", { name: "Pin 2" })).toBeNull()
    next.rerender(
      <FramePin {...props} eventIds={["a", "different"]} index={0} />
    )
    expect(screen.queryByRole("button", { name: "Pin 2" })).toBeNull()
    next.rerender(<FramePin {...props} index={0} />)
    fireEvent.click(screen.getByRole("button", { name: "Pin 2" }))
    expect(props.onJump).toHaveBeenCalledWith(1)
  })
})

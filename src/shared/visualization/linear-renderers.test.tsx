import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import {
  defineArrayPrimitiveFrameState,
  defineSequencePrimitiveFrameState,
  defineQueuePrimitiveFrameState,
  defineStackPrimitiveFrameState,
  defineHashMapPrimitiveFrameState,
  defineStatePrimitiveFrameState,
} from "@/entities/visualization/primitives"
import { PrimitiveRenderer } from "@/shared/visualization/primitive-renderer"

describe("mechanism diagrams", () => {
  it("renders authored array decisions at their actual cells without losing pointer identity", () => {
    const primitive = defineArrayPrimitiveFrameState({
      id: "array",
      kind: "array",
      data: {
        cells: [
          { id: "a", index: 0, value: 1 },
          { id: "b", index: 1, value: 3 },
        ],
      },
      annotations: [
        {
          id: "decision",
          targetId: "b",
          kind: "badge",
          text: "go right",
          tone: "active",
        },
      ],
      pointers: [
        {
          id: "mid",
          targetId: "b",
          label: "mid",
          tone: "compare",
          placement: "bottom",
        },
      ],
    })
    render(<PrimitiveRenderer primitive={primitive} role="primary" />)
    const cell = screen.getByText("3").closest(".mechanism-slot")!
    expect(within(cell as HTMLElement).getByText("go right")).toBeVisible()
    expect(screen.getByTestId("pointer-stack-bottom-b")).toHaveTextContent(
      "mid"
    )
  })
  it("keeps direction, detail and authored deque annotation together", () => {
    render(
      <PrimitiveRenderer
        primitive={defineSequencePrimitiveFrameState({
          id: "deque",
          kind: "sequence",
          data: {
            leadingLabel: "front",
            trailingLabel: "back",
            items: [{ id: "n", label: "2", detail: "val 9" }],
          },
          annotations: [
            {
              id: "emitted",
              kind: "badge",
              targetId: "n",
              text: "emit",
              tone: "success",
            },
          ],
        })}
        role="primary"
      />
    )
    expect(screen.getByText("front")).toBeVisible()
    expect(screen.getByText("back")).toBeVisible()
    expect(
      screen.getByText("val 9").closest(".mechanism-slot")
    ).toHaveTextContent("emit")
  })
  it("renders explicit empty queue, memo and stack states", () => {
    render(
      <>
        <PrimitiveRenderer
          primitive={defineQueuePrimitiveFrameState({
            id: "queue",
            kind: "queue",
            data: { items: [] },
          })}
        />
        <PrimitiveRenderer
          primitive={defineStackPrimitiveFrameState({
            id: "stack",
            kind: "stack",
            data: { frames: [] },
          })}
        />
        <PrimitiveRenderer
          primitive={defineHashMapPrimitiveFrameState({
            id: "memo",
            kind: "hash-map",
            data: { entries: [] },
          })}
        />
      </>
    )
    expect(screen.getByText("Queue is empty")).toBeVisible()
    expect(screen.getByText("Stack is empty")).toBeVisible()
    expect(screen.getByText("Table is empty")).toBeVisible()
    expect(screen.getByText("Key")).toBeVisible()
    expect(screen.getByText("Value")).toBeVisible()
  })
  it("pins queue endpoint labels to the current members and immediately removes dequeued elements", () => {
    const queue = (ids: string[]) =>
      defineQueuePrimitiveFrameState({
        id: "queue",
        kind: "queue",
        data: {
          frontLabel: "front",
          backLabel: "back",
          items: ids.map((id) => ({ id, label: id, status: "waiting" })),
        },
      })
    const { rerender, container } = render(
      <PrimitiveRenderer primitive={queue(["A", "B", "C"])} role="primary" />
    )
    const item = (id: string) =>
      container.querySelector(`[data-queue-item-id="${id}"]`) as HTMLElement
    const order = () =>
      [...container.querySelectorAll("[data-queue-item-id]")].map((node) =>
        node.getAttribute("data-queue-item-id")
      )
    expect(order()).toEqual(["A", "B", "C"])
    expect(within(item("A")).getByText("front")).toBeVisible()
    expect(within(item("C")).getByText("back")).toBeVisible()
    expect(item("B")).toHaveAttribute("data-queue-position", "middle")
    rerender(<PrimitiveRenderer primitive={queue(["B", "C"])} role="primary" />)
    expect(order()).toEqual(["B", "C"])
    expect(item("A")).toBeNull()
    expect(within(item("B")).getByText("front")).toBeVisible()
    rerender(<PrimitiveRenderer primitive={queue(["C"])} role="primary" />)
    expect(order()).toEqual(["C"])
    expect(item("C")).toHaveAttribute("data-queue-position", "both")
    expect(within(item("C")).getByText("front")).toBeVisible()
    expect(within(item("C")).getByText("back")).toBeVisible()
    rerender(<PrimitiveRenderer primitive={queue([])} role="primary" />)
    expect(order()).toEqual([])
    expect(screen.getByTestId("queue-empty")).toBeVisible()
    expect(screen.queryByText("front")).not.toBeInTheDocument()
    expect(screen.queryByText("back")).not.toBeInTheDocument()
  })
  it("renders a popped stack frame only in the frame it belongs to", () => {
    const stack = (ids: string[]) =>
      defineStackPrimitiveFrameState({
        id: "stack",
        kind: "stack",
        data: {
          frames: ids.map((id) => ({ id, label: id, status: "waiting" })),
        },
      })
    const { rerender, container } = render(
      <PrimitiveRenderer primitive={stack(["A", "B"])} role="secondary" />
    )
    expect(container.querySelectorAll("[data-stack-frame-id]")).toHaveLength(2)
    rerender(<PrimitiveRenderer primitive={stack(["B"])} role="secondary" />)
    expect(container.querySelectorAll("[data-stack-frame-id]")).toHaveLength(1)
    expect(screen.queryByText("A")).not.toBeInTheDocument()
    rerender(<PrimitiveRenderer primitive={stack([])} role="secondary" />)
    expect(container.querySelectorAll("[data-stack-frame-id]")).toHaveLength(0)
    expect(screen.getByText("Stack is empty")).toBeVisible()
  })
  it("keeps the original state labels and values directly readable", () => {
    render(
      <PrimitiveRenderer
        primitive={defineStatePrimitiveFrameState({
          id: "state",
          kind: "state",
          data: {
            values: [
              { label: "take", value: 12 },
              { label: "skip", value: 9 },
            ],
          },
        })}
      />
    )
    expect(
      screen.getByText("take").closest(".telemetry-state-row")
    ).toHaveTextContent("12")
    expect(
      screen.getByText("skip").closest(".telemetry-state-row")
    ).toHaveTextContent("9")
  })
})

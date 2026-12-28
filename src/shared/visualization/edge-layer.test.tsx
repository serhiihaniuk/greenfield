import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { EdgeLayer } from "./edge-layer"

const nodes = [
  { id: "p", x: 150, y: 40 },
  { id: "a", x: 40, y: 150 },
  { id: "b", x: 260, y: 150 },
]
const edges = [
  { id: "p->a", sourceId: "p", targetId: "a" },
  { id: "p->b", sourceId: "p", targetId: "b" },
]

describe("spatial edge highlights", () => {
  it("uses explicit endpoint identity when an authored highlight has an event-specific identifier", () => {
    const { container } = render(
      <EdgeLayer
        nodes={nodes}
        edges={edges}
        width={300}
        height={200}
        edgeHighlights={[
          {
            id: "event-21-push-edge",
            sourceId: "p",
            targetId: "b",
            tone: "active",
            emphasis: "strong",
          },
        ]}
      />
    )
    const paths = container.querySelectorAll("path")
    expect(paths[0]).toHaveAttribute("data-edge-id", "p->a")
    expect(paths[0]).toHaveAttribute("data-edge-tone", "default")
    expect(paths[1]).toHaveAttribute("data-edge-id", "p->b")
    expect(paths[1]).toHaveAttribute("data-edge-tone", "active")
  })

  it("resolves reversed explicit endpoints only in the undirected graph variant", () => {
    const props = {
      nodes,
      edges,
      width: 300,
      height: 200,
      edgeHighlights: [
        {
          id: "reversed",
          sourceId: "a",
          targetId: "p",
          tone: "compare" as const,
        },
      ],
    }
    const { container, rerender } = render(<EdgeLayer {...props} />)
    expect(container.querySelector('[data-edge-id="p->a"]')).toHaveAttribute(
      "data-edge-tone",
      "default"
    )
    rerender(<EdgeLayer {...props} variant="graph" />)
    expect(container.querySelector('[data-edge-id="p->a"]')).toHaveAttribute(
      "data-edge-tone",
      "compare"
    )
    expect(container.querySelector('[data-edge-id="p->b"]')).toHaveAttribute(
      "data-edge-tone",
      "default"
    )
  })
})

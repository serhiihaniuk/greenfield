import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import type { SpatialSize } from "./layouts/spatial-fit"

/** Observe the scrollport, not the intrinsic drawing, so scrolling never grows the world. */
export function useSpatialScene(
  initial: SpatialSize = { width: 540, height: 300 }
) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(initial)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => {
      const width = node.clientWidth
      const height = node.clientHeight
      if (width > 0 && height > 0)
        setSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height }
        )
    }
    update()
    // ResizeObserver measures the final CSS camera; a window resize listener
    // also covers changes to responsive camera rules in the same frame.
    window.addEventListener("resize", update)
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null
    observer?.observe(node)
    return () => {
      observer?.disconnect()
      window.removeEventListener("resize", update)
    }
  }, [])
  return { ref, size }
}

/** On a semantic focus change, reveal the actual current/frontier node if
 * a dense drawing exceeds the scrollport. Do not pan during manual scrolling. */
export function useSpatialFocus(
  ref: RefObject<HTMLDivElement | null>,
  point: { id: string; x: number; y: number } | undefined,
  footprint: SpatialSize
) {
  const previous = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !point) {
      previous.current = undefined
      return
    }
    if (!node.clientWidth || !node.clientHeight) return
    // Same semantic focus can move when the tree expands or the scene resizes.
    const key = `${point.id}:${point.x}:${point.y}:${footprint.width}:${footprint.height}:${node.clientWidth}:${node.clientHeight}`
    if (previous.current === key) return
    previous.current = key
    const reveal = (
      center: number,
      extent: number,
      scroll: number,
      viewport: number
    ) => {
      const first = center - extent / 2 - 12
      const last = center + extent / 2 + 12
      return first < scroll
        ? Math.max(0, first)
        : last > scroll + viewport
          ? Math.max(0, last - viewport)
          : scroll
    }
    node.scrollLeft =
      node.scrollWidth <= node.clientWidth + 1
        ? 0
        : reveal(point.x, footprint.width, node.scrollLeft, node.clientWidth)
    node.scrollTop =
      node.scrollHeight <= node.clientHeight + 1
        ? 0
        : reveal(point.y, footprint.height, node.scrollTop, node.clientHeight)
  }, [ref, point, footprint])
}

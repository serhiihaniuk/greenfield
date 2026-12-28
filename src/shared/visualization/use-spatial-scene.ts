import { useLayoutEffect, useRef, useState, type RefObject } from "react"
import type { SpatialSize } from "./layouts/spatial-fit"

/** Observe the scrollport, not the intrinsic drawing, so scrolling never grows the world. */
export function useSpatialScene(
  initial: SpatialSize = { width: 540, height: 300 }
) {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(initial)
  const measured = useRef(initial)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const publish = (width: number, height: number) => {
      // A clientWidth/clientHeight read is integer-rounded by the browser.
      // Never round *up* the usable fractional CSS-pixel box: drawing even
      // a fraction outside it can trigger a real classic scrollbar. That
      // would shrink the opposite axis and feed another layout back into RO.
      if (!Number.isFinite(width) || !Number.isFinite(height)) return
      const next = { width: Math.floor(width), height: Math.floor(height) }
      if (next.width <= 0 || next.height <= 0) return
      if (
        measured.current.width === next.width &&
        measured.current.height === next.height
      )
        return
      measured.current = next
      setSize(next)
    }
    const measureFallback = () => {
      // The exact fractional measurement has not arrived (or RO is absent).
      // One conservative CSS pixel covers integer client-size rounding.
      if (node.clientWidth > 0 && node.clientHeight > 0)
        publish(
          Math.max(1, node.clientWidth - 1),
          Math.max(1, node.clientHeight - 1)
        )
    }
    measureFallback()
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measureFallback)
      return () => window.removeEventListener("resize", measureFallback)
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries.find((candidate) => candidate.target === node)
      if (!entry) return
      // RO's content box is measured in CSS pixels and reflects real
      // scrollbar occupancy. Do not mix it with an integer resize listener.
      publish(
        Math.min(entry.contentRect.width, node.clientWidth),
        Math.min(entry.contentRect.height, node.clientHeight)
      )
    })
    observer.observe(node)
    return () => observer.disconnect()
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

import type { CSSProperties } from "react"
import type { PointerSpec } from "@/entities/visualization/types"

/** The maximum stack depth at either edge determines the overlay's reserved inset.
 * This is view geometry derived only from the frame's pointers. */
export function trackStyle(
  count: number,
  pointers: PointerSpec[] = []
): CSSProperties {
  const edgePad = (edge: "top" | "bottom") => {
    const groups = new Map<string, number>()
    for (const pointer of pointers) {
      const placement = pointer.placement ?? "top"
      if (!placement.startsWith(edge)) continue
      const key = `${pointer.targetId}:${placement}`
      groups.set(key, (groups.get(key) ?? 0) + 1)
    }
    const depth = Math.max(0, ...groups.values())
    return depth ? `${35 + (depth - 1) * 16}px` : "7px"
  }
  return {
    "--track-count": Math.max(1, count),
    "--pointer-top-pad": edgePad("top"),
    "--pointer-bottom-pad": edgePad("bottom"),
  } as CSSProperties
}

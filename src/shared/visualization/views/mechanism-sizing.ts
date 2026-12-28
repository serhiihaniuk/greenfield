import type { CSSProperties } from "react"

/** Input-sized arrays retain their authored spacing. Dynamic worklists use a
 * fixed slot size in CSS; queue growth cannot resize a cell or its lane. */
export function trackStyle(count: number): CSSProperties {
  return { "--track-count": Math.max(1, count) } as CSSProperties
}

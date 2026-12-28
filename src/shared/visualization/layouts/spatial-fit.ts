export type SpatialSize = { width: number; height: number }
type Point = { id: string; x: number; y: number }

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

/**
 * Work exclusively in CSS pixels. Grow the gaps between authored coordinates
 * and keep the labels/nodes in native DOM pixels. Dense diagrams can exceed
 * the viewport and scroll rather than compressing into unreadable glyphs.
 */
export function fitSpatialPoints<T extends Point>(
  points: T[],
  viewport: SpatialSize,
  footprint: SpatialSize,
  options: {
    paddingX?: number
    paddingY?: number
    maxSpreadX?: number
    maxSpreadY?: number
    minSpreadX?: number
    minSpreadY?: number
  } = {}
) {
  const x = points.map((point) => point.x)
  const y = points.map((point) => point.y)
  const minX = x.length ? Math.min(...x) : 0
  const maxX = x.length ? Math.max(...x) : 0
  const minY = y.length ? Math.min(...y) : 0
  const maxY = y.length ? Math.max(...y) : 0
  const spanX = maxX - minX
  const spanY = maxY - minY
  const insetX = footprint.width / 2 + (options.paddingX ?? 24)
  const insetY = footprint.height / 2 + (options.paddingY ?? 20)
  const minSpreadX = options.minSpreadX ?? 1
  const width = Math.max(viewport.width, spanX * minSpreadX + insetX * 2)
  const minSpreadY = options.minSpreadY ?? 1
  const height = Math.max(viewport.height, spanY * minSpreadY + insetY * 2)
  const spreadX = spanX
    ? clamp(
        (width - insetX * 2) / spanX,
        minSpreadX,
        Math.max(minSpreadX, options.maxSpreadX ?? 3.5)
      )
    : 1
  const spreadY = spanY
    ? clamp(
        (height - insetY * 2) / spanY,
        minSpreadY,
        Math.max(minSpreadY, options.maxSpreadY ?? 3)
      )
    : 1
  return {
    width,
    height,
    points: points.map((point) => ({
      ...point,
      x: width / 2 + (point.x - (minX + maxX) / 2) * spreadX,
      y: height / 2 + (point.y - (minY + maxY) / 2) * spreadY,
    })),
  }
}

export function spatialNodeSize(
  viewport: SpatialSize,
  minimum = 52,
  maximum = 88
) {
  return Math.round(
    clamp(
      Math.min(viewport.width / 10.5, viewport.height / 3.7),
      minimum,
      maximum
    )
  )
}

/** Authored graph coordinates can compress horizontally or vertically only
 * when physical node/label separation remains safe. Never overlap native
 * text or node faces merely to fit a small camera. */
export function fitGraphPoints<
  T extends Point & {
    label: string
    tokenStyle?: string
    tokenLabel?: string
    annotation?: string
  },
>(points: T[], viewport: SpatialSize, diameter: number) {
  const footprint = { width: diameter + 10, height: diameter + 30 }
  const padY = 12
  const padX = 24
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const spanX = xs.length ? Math.max(...xs) - Math.min(...xs) : 0
  const spanY = ys.length ? Math.max(...ys) - Math.min(...ys) : 0
  let safeX = spanX
    ? clamp((viewport.width - footprint.width - padX * 2) / spanX, 0.25, 3.5)
    : 1
  let safeY = spanY
    ? clamp((viewport.height - footprint.height - padY * 2) / spanY, 0.25, 3)
    : 1
  function labelWidth(point: T) {
    return Math.max(
      diameter,
      (point.annotation?.length ?? 0) * 7 + 12,
      (point.tokenStyle ? (point.tokenLabel ?? point.label).length : 0) * 7 + 12
    )
  }
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const first = points[i],
        second = points[j]
      const dx = Math.abs(first.x - second.x)
      const upper = first.y <= second.y ? first : second
      const lower = first.y <= second.y ? second : first
      const dy = lower.y - upper.y
      const gapX = (labelWidth(first) + labelWidth(second)) / 2 + 6
      const gapY =
        diameter + (upper.annotation ? 25 : 0) + (lower.tokenStyle ? 22 : 0) + 8
      if (dx * safeX >= gapX || dy * safeY >= gapY) continue
      const needX = dx ? gapX / dx : Infinity
      const needY = dy ? gapY / dy : Infinity
      // Only expand the less costly dimension. Exact duplicate authored
      // coordinates cannot be resolved by affine geometry; never invent jitter.
      if (!Number.isFinite(needX) && !Number.isFinite(needY)) continue
      if (needX / safeX <= needY / safeY) safeX = needX
      else safeY = needY
    }
  }
  return fitSpatialPoints(points, viewport, footprint, {
    paddingX: padX,
    paddingY: padY,
    minSpreadX: safeX,
    minSpreadY: safeY,
  })
}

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

type GraphPoint = Point & {
  label: string
  tokenStyle?: string
  tokenLabel?: string
  annotation?: string
}

type GraphPairSpacing = {
  dx: number
  dy: number
  // Maximum contemporaneous label dimensions, not future label text.
  // The graph uses plain text labels (no padded chips); dimensions track that grammar.
  variants: { firstWidth: number; secondWidth: number; verticalExtra: number }[]
}
export type GraphSpacing = GraphPairSpacing[]

/** Record only dimensions on the same pair in the same frame. Keeping
 * contemporaneous extrema avoids inventing collisions from two unrelated
 * token labels appearing at different times in an execution. */
export function buildGraphSpacing<T extends GraphPoint>(
  frames: readonly T[][]
): GraphSpacing {
  const pairs = new Map<string, GraphPairSpacing>()
  function labelWidth(point: T) {
    return Math.max(
      (point.annotation?.length ?? 0) * 7 + 6,
      (point.tokenStyle ? (point.tokenLabel ?? point.label).length : 0) * 7 + 6
    )
  }
  for (const points of frames)
    for (let i = 0; i < points.length; i++)
      for (let j = i + 1; j < points.length; j++) {
        const first = points[i],
          second = points[j]
        const upper = first.y <= second.y ? first : second
        const lower = first.y <= second.y ? second : first
        const key = JSON.stringify([
          first.id,
          second.id,
          first.x,
          first.y,
          second.x,
          second.y,
        ])
        const pair = pairs.get(key) ?? {
          dx: Math.abs(first.x - second.x),
          dy: lower.y - upper.y,
          variants: [],
        }
        const variant = {
          firstWidth: labelWidth(first),
          secondWidth: labelWidth(second),
          verticalExtra:
            (upper.annotation ? 20 : 0) + (lower.tokenStyle ? 20 : 0),
        }
        if (
          !pair.variants.some(
            (v) =>
              v.firstWidth === variant.firstWidth &&
              v.secondWidth === variant.secondWidth &&
              v.verticalExtra === variant.verticalExtra
          )
        )
          pair.variants.push(variant)
        pairs.set(key, pair)
      }
  return [...pairs.values()]
}

/** Authored graph coordinates may compress only when physical nodes and
 * contemporaneous labels remain separate. The optional verified-run spacing
 * keeps the camera and authored node positions independent of active labels. */
export function fitGraphPoints<T extends GraphPoint>(
  points: T[],
  viewport: SpatialSize,
  diameter: number,
  spacing: GraphSpacing = buildGraphSpacing([points])
) {
  const footprint = { width: diameter + 10, height: diameter + 30 }
  const padY = 12
  const padX = 12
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
  for (const { dx, dy, variants } of spacing)
    for (const variant of variants) {
      const gapX =
        (Math.max(diameter, variant.firstWidth) +
          Math.max(diameter, variant.secondWidth)) /
          2 +
        6
      const gapY = diameter + variant.verticalExtra + 8
      if (dx * safeX >= gapX || dy * safeY >= gapY) continue
      const needX = dx ? gapX / dx : Infinity
      const needY = dy ? gapY / dy : Infinity
      // Only expand the less costly dimension. Exact duplicate authored
      // coordinates cannot be resolved by affine geometry; never invent jitter.
      if (!Number.isFinite(needX) && !Number.isFinite(needY)) continue
      if (needX / safeX <= needY / safeY) safeX = needX
      else safeY = needY
    }
  return fitSpatialPoints(points, viewport, footprint, {
    paddingX: padX,
    paddingY: padY,
    minSpreadX: safeX,
    minSpreadY: safeY,
  })
}

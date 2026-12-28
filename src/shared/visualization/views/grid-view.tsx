import { AnimatePresence, motion } from "motion/react"

import type {
  GridOverlay,
  GridPrimitiveFrameState,
} from "@/entities/visualization/primitives"
import { cn } from "@/shared/lib/utils"
import { useMotionContract } from "@/shared/motion/contract"
import { PrimitiveShell } from "@/shared/visualization/primitive-shell"
import { ExecutionTokenMark } from "@/shared/visualization/execution-token-mark"
import {
  useSpatialFocus,
  useSpatialScene,
} from "@/shared/visualization/use-spatial-scene"
import "../spatial-studio.css"

const CELL_GAP = 10
const COORDINATE_GUTTER = 30

const cellClasses = {
  default: "border-border/70 bg-card text-card-foreground",
  blocked: "border-border/40 bg-muted/10 text-muted-foreground/70",
  open: "border-sky-400/40 bg-sky-400/8 text-sky-100",
  visited: "border-cyan-400/50 bg-cyan-400/10 text-cyan-50",
  frontier: "border-amber-400/55 bg-amber-400/10 text-amber-50",
  source: "border-emerald-400/55 bg-emerald-400/10 text-emerald-50",
  target: "border-fuchsia-400/55 bg-fuchsia-400/10 text-fuchsia-50",
  path: "border-violet-400/55 bg-violet-400/10 text-violet-50",
  region: "border-teal-400/50 bg-teal-400/10 text-teal-50",
  done: "border-emerald-500/40 bg-emerald-500/8 text-emerald-100",
  dim: "border-border/40 bg-muted/8 text-muted-foreground/60",
} as const

const overlayStrokeClasses = {
  default: "stroke-cyan-300/85",
  muted: "stroke-muted-foreground/60",
  active: "stroke-cyan-300",
  success: "stroke-emerald-300",
  warning: "stroke-amber-300",
  error: "stroke-rose-300",
  memo: "stroke-violet-300",
  special: "stroke-fuchsia-300",
} as const

const overlayFillClasses = {
  default: "fill-cyan-300/12",
  muted: "fill-muted-foreground/10",
  active: "fill-cyan-300/12",
  success: "fill-emerald-300/12",
  warning: "fill-amber-300/12",
  error: "fill-rose-300/12",
  memo: "fill-violet-300/12",
  special: "fill-fuchsia-300/12",
} as const

function getCellOrigin(
  row: number,
  col: number,
  showRows: boolean,
  showCols: boolean,
  cellSize: number
) {
  return {
    x: (showRows ? COORDINATE_GUTTER : 0) + col * (cellSize + CELL_GAP),
    y: (showCols ? COORDINATE_GUTTER : 0) + row * (cellSize + CELL_GAP),
  }
}

function getCellCenter(
  row: number,
  col: number,
  showRows: boolean,
  showCols: boolean,
  cellSize: number
) {
  const origin = getCellOrigin(row, col, showRows, showCols, cellSize)
  return {
    x: origin.x + cellSize / 2,
    y: origin.y + cellSize / 2,
  }
}

function shortenArrow(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  inset: number
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.sqrt(dx * dx + dy * dy)
  if (len < inset * 2) {
    return { x1, y1, x2, y2 }
  }
  const nx = dx / len
  const ny = dy / len
  return {
    x1: x1 + nx * inset,
    y1: y1 + ny * inset,
    x2: x2 - nx * inset,
    y2: y2 - ny * inset,
  }
}

function renderOverlay(
  overlay: GridOverlay,
  cellMap: Map<string, { row: number; col: number }>,
  showRows: boolean,
  showCols: boolean,
  cellSize: number
) {
  const tone = overlay.tone ?? "active"
  const strokeClass = overlayStrokeClasses[tone]
  const fillClass = overlayFillClasses[tone]

  if (
    overlay.kind === "neighbor-arrow" &&
    overlay.sourceCellId &&
    overlay.targetCellId
  ) {
    const source = cellMap.get(overlay.sourceCellId)
    const target = cellMap.get(overlay.targetCellId)
    if (!source || !target) {
      return null
    }

    const sc = getCellCenter(
      source.row,
      source.col,
      showRows,
      showCols,
      cellSize
    )
    const tc = getCellCenter(
      target.row,
      target.col,
      showRows,
      showCols,
      cellSize
    )

    const dx = tc.x - sc.x
    const dy = tc.y - sc.y
    const dist = Math.sqrt(dx * dx + dy * dy)
    const isHorizontal = Math.abs(dx) >= Math.abs(dy)
    const angle = Math.atan2(dy, dx) * (180 / Math.PI)

    // Midpoint between cell centers (sits in the gap)
    const mx = (sc.x + tc.x) / 2
    const my = (sc.y + tc.y) / 2

    // For non-adjacent cells, show a subtle connecting line
    const isAdjacent = dist < cellSize + CELL_GAP * 3
    const shortened = shortenArrow(sc.x, sc.y, tc.x, tc.y, cellSize / 2 + 2)

    return (
      <g key={overlay.id}>
        {/* Connecting line for non-adjacent cells */}
        {!isAdjacent ? (
          <line
            x1={shortened.x1}
            y1={shortened.y1}
            x2={shortened.x2}
            y2={shortened.y2}
            className={strokeClass}
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity={0.5}
          />
        ) : null}

        {/* Directional chevron in the gap */}
        <path
          d="M -4 -5.5 L 5 0 L -4 5.5"
          transform={`translate(${mx}, ${my}) rotate(${angle})`}
          fill="none"
          className={strokeClass}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Label offset perpendicular to direction */}
        {overlay.label ? (
          <text
            x={mx + (isHorizontal ? 0 : 20)}
            y={my + (isHorizontal ? -18 : 0)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-muted-foreground font-mono text-xs"
          >
            {overlay.label}
          </text>
        ) : null}
      </g>
    )
  }

  if (overlay.kind === "frontier-ring" && overlay.targetCellId) {
    const target = cellMap.get(overlay.targetCellId)
    if (!target) {
      return null
    }
    const center = getCellCenter(
      target.row,
      target.col,
      showRows,
      showCols,
      cellSize
    )
    return (
      <circle
        key={overlay.id}
        cx={center.x}
        cy={center.y}
        r={cellSize / 2 + 6}
        className={cn(strokeClass, "fill-none")}
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
    )
  }

  if (
    (overlay.kind === "region-outline" || overlay.kind === "path-segment") &&
    overlay.cellIds?.length
  ) {
    const cells = overlay.cellIds
      .map((cellId) => {
        const cell = cellMap.get(cellId)
        if (!cell) {
          return undefined
        }
        return getCellOrigin(cell.row, cell.col, showRows, showCols, cellSize)
      })
      .filter((value): value is { x: number; y: number } => Boolean(value))

    if (cells.length === 0) {
      return null
    }

    const left = Math.min(...cells.map((cell) => cell.x)) - 5
    const top = Math.min(...cells.map((cell) => cell.y)) - 5
    const right = Math.max(...cells.map((cell) => cell.x)) + cellSize + 5
    const bottom = Math.max(...cells.map((cell) => cell.y)) + cellSize + 5

    return (
      <rect
        key={overlay.id}
        x={left}
        y={top}
        width={right - left}
        height={bottom - top}
        rx="16"
        className={cn(
          strokeClass,
          overlay.kind === "region-outline" ? fillClass : "fill-none"
        )}
        strokeWidth="1.5"
        strokeDasharray={overlay.kind === "path-segment" ? "6 4" : undefined}
      />
    )
  }

  if (overlay.kind === "focus-cell" && overlay.targetCellId) {
    const target = cellMap.get(overlay.targetCellId)
    if (!target) {
      return null
    }
    const origin = getCellOrigin(
      target.row,
      target.col,
      showRows,
      showCols,
      cellSize
    )
    return (
      <rect
        key={overlay.id}
        x={origin.x - 4}
        y={origin.y - 4}
        width={cellSize + 8}
        height={cellSize + 8}
        rx="16"
        className={cn(strokeClass, "fill-none")}
        strokeWidth="2"
      />
    )
  }

  return null
}

export function GridView({
  primitive,
}: {
  primitive: GridPrimitiveFrameState
}) {
  const { animateTravel, transitions } = useMotionContract()
  const { ref, size } = useSpatialScene()
  const showRows = primitive.data.coordinateLabels?.rows ?? false
  const showCols = primitive.data.coordinateLabels?.cols ?? false

  // Floor the available cell budget; rounding up across every row or
  // column can create a self-induced scrollbar and camera feedback.
  const cellSize = Math.floor(
    Math.max(
      56,
      Math.min(
        160,
        (size.width -
          30 -
          (showRows ? COORDINATE_GUTTER : 0) -
          (primitive.data.cols - 1) * CELL_GAP) /
          primitive.data.cols,
        (size.height -
          30 -
          (showCols ? COORDINATE_GUTTER : 0) -
          (primitive.data.rows - 1) * CELL_GAP) /
          primitive.data.rows
      )
    )
  )
  const boardWidth =
    primitive.data.cols * cellSize +
    Math.max(primitive.data.cols - 1, 0) * CELL_GAP +
    (showRows ? COORDINATE_GUTTER : 0)
  const boardHeight =
    primitive.data.rows * cellSize +
    Math.max(primitive.data.rows - 1, 0) * CELL_GAP +
    (showCols ? COORDINATE_GUTTER : 0)

  // The coordinate board has a fixed scrollable capacity. When a dense
  // custom board requires local scrolling, reveal the committed current
  // cell without moving the shell or resizing the board.
  const focusCell = primitive.data.cells.find(
    (cell) => cell.tokenId === "current"
  )
  const focus = focusCell
    ? getCellCenter(focusCell.row, focusCell.col, showRows, showCols, cellSize)
    : undefined
  useSpatialFocus(
    ref,
    focusCell && focus
      ? {
          id: focusCell.id,
          x: focus.x + (Math.max(size.width, boardWidth + 24) - boardWidth) / 2,
          y:
            focus.y +
            (Math.max(size.height, boardHeight + 24) - boardHeight) / 2,
        }
      : undefined,
    { width: cellSize, height: cellSize }
  )

  const cellMap = new Map(
    primitive.data.cells.map((cell) => [
      cell.id,
      { row: cell.row, col: cell.col },
    ])
  )

  return (
    <PrimitiveShell primitive={primitive} className="studio-spatial-shell">
      <div className="studio-grid-body">
        {primitive.data.legend.length > 0 ? (
          <div
            className="studio-spatial-legend"
            aria-label="Grid states"
            tabIndex={0}
          >
            {primitive.data.legend.map((item) => (
              <div
                key={`${item.state}-${item.label}`}
                className="studio-legend-item"
              >
                <span
                  data-grid-state={item.state}
                  className={cn(
                    "studio-grid-state size-2.5 rounded-sm border",
                    cellClasses[item.state]
                  )}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        ) : null}
        <div
          ref={ref}
          className="studio-spatial-scene"
          data-testid={`${primitive.id}-canvas`}
        >
          <div
            className="studio-grid-centering"
            style={{ minWidth: boardWidth + 24, minHeight: boardHeight + 24 }}
          >
            <div
              className="relative"
              style={{
                width: boardWidth,
                height: boardHeight,
              }}
            >
              {showCols ? (
                <div className="absolute inset-x-0 top-0 flex">
                  {Array.from({ length: primitive.data.cols }, (_, col) => (
                    <div
                      key={`col-${col}`}
                      className="absolute font-mono text-sm text-muted-foreground/70"
                      style={{
                        left:
                          (showRows ? COORDINATE_GUTTER : 0) +
                          col * (cellSize + CELL_GAP),
                        width: cellSize,
                        textAlign: "center",
                      }}
                    >
                      {col}
                    </div>
                  ))}
                </div>
              ) : null}
              {showRows ? (
                <div className="absolute inset-y-0 left-0">
                  {Array.from({ length: primitive.data.rows }, (_, row) => (
                    <div
                      key={`row-${row}`}
                      className="absolute font-mono text-sm text-muted-foreground/70"
                      style={{
                        top:
                          (showCols ? COORDINATE_GUTTER : 0) +
                          row * (cellSize + CELL_GAP) +
                          cellSize / 2 -
                          9,
                        width: COORDINATE_GUTTER - 8,
                        textAlign: "right",
                      }}
                    >
                      {row}
                    </div>
                  ))}
                </div>
              ) : null}

              {/* Cells layer */}
              {primitive.data.cells.map((cell) => {
                const origin = getCellOrigin(
                  cell.row,
                  cell.col,
                  showRows,
                  showCols,
                  cellSize
                )
                return (
                  <motion.div
                    key={cell.id}
                    data-token-id={cell.tokenId}
                    data-spatial-grid-cell={cell.id}
                    aria-label={`Cell ${cell.row}, ${cell.col}: ${cell.value ?? ""}, ${cell.state}${cell.annotation ? `, ${cell.annotation}` : ""}`}
                    className={cn(
                      "studio-grid-cell studio-grid-state absolute flex flex-col items-center justify-center rounded-lg border font-mono transition-[background-color,border-color,color] duration-200 ease-out",
                      cellClasses[cell.state]
                    )}
                    data-grid-state={cell.state}
                    style={{
                      left: origin.x,
                      top: origin.y,
                      width: cellSize,
                      height: cellSize,
                    }}
                    transition={transitions.highlight}
                  >
                    {/* Stable, independent rows keep moving/cross-view labels
                        from ever crossing into a neighboring text row. */}
                    <div
                      className="studio-grid-value-slot"
                      style={{
                        height: Math.round(Math.max(16, cellSize * 0.28)),
                      }}
                    >
                      <motion.span
                        key={`${cell.id}-v-${cell.value}`}
                        className="studio-grid-value leading-none font-semibold"
                        style={{
                          fontSize: Math.round(Math.max(16, cellSize * 0.28)),
                        }}
                        initial={animateTravel ? { opacity: 0.6 } : false}
                        animate={{ opacity: 1 }}
                        transition={transitions.valueCommit}
                      >
                        {cell.value ?? ""}
                      </motion.span>
                    </div>
                    <div
                      className="studio-grid-annotation-slot"
                      style={{
                        height: Math.max(10, Math.min(14, cellSize * 0.11)),
                      }}
                    >
                      {cell.annotation ? (
                        <motion.span
                          key={`${cell.id}-a-${cell.annotation}`}
                          className="studio-grid-annotation font-mono leading-none text-inherit"
                          style={{
                            fontSize: Math.max(
                              10,
                              Math.min(14, cellSize * 0.11)
                            ),
                          }}
                          initial={animateTravel ? { opacity: 0.65 } : false}
                          animate={{ opacity: 1 }}
                          transition={transitions.shell}
                        >
                          {cell.annotation}
                        </motion.span>
                      ) : null}
                    </div>
                    <div className="studio-grid-token-slot">
                      {cell.tokenStyle ? (
                        <motion.span
                          key={`${cell.id}-t-${cell.tokenLabel}`}
                          className="studio-grid-token"
                          initial={animateTravel ? { opacity: 0.75 } : false}
                          animate={{ opacity: 1 }}
                          transition={transitions.shell}
                        >
                          <ExecutionTokenMark
                            label={
                              cell.tokenLabel ?? String(cell.value ?? cell.id)
                            }
                            style={cell.tokenStyle}
                            variant="text"
                          />
                        </motion.span>
                      ) : null}
                    </div>
                  </motion.div>
                )
              })}

              {/* Overlays layer — above cells */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-visible"
                width={boardWidth}
                height={boardHeight}
                style={{ zIndex: 10 }}
              >
                <AnimatePresence initial={false}>
                  {primitive.data.overlays.map((overlay) => {
                    const element = renderOverlay(
                      overlay,
                      cellMap,
                      showRows,
                      showCols,
                      cellSize
                    )
                    if (!element) return null
                    return (
                      <motion.g
                        key={overlay.id}
                        initial={animateTravel ? { opacity: 0 } : false}
                        animate={{ opacity: 1 }}
                        exit={animateTravel ? { opacity: 0 } : { opacity: 0 }}
                        transition={transitions.shell}
                      >
                        {element}
                      </motion.g>
                    )
                  })}
                </AnimatePresence>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </PrimitiveShell>
  )
}

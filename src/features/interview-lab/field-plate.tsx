/** A chapter frontispiece, not execution data. Vary only by study family.
 * Each drawing decomposes the same greenfield leaf into a different pattern. */
export function FieldPlate({ family = "dp" }: { family?: string }) {
  const branch = family === "dp"
  const traversal = family === "traversal"
  return (
    <svg
      className="field-plate"
      viewBox="0 0 170 76"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {branch ? (
          <>
            <path d="M7 64C32 55 54 35 83 21S122 14 153 8M38 47C35 31 44 14 63 8C65 26 56 41 38 47ZM61 32C77 32 91 40 95 51C80 52 67 44 61 32ZM91 18C96 8 108 3 120 4C117 13 107 20 91 18ZM115 13C124 16 132 22 136 32C126 31 117 23 115 13Z" />
            <path d="M38 46L61 10M46 35L44 24M48 30L58 24M62 32L92 49M74 39L73 33M91 18L117 6" />
          </>
        ) : traversal ? (
          <>
            <path d="M9 61Q41 58 51 35T87 15T123 37L153 19M14 54C36 52 43 40 47 28S72 4 91 7S119 23 125 29L151 12M14 68C47 66 56 49 59 39S80 17 89 21S113 43 123 46L155 27" />
            {[
              [10, 61],
              [51, 35],
              [87, 15],
              [123, 37],
              [153, 19],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="3" fill="var(--guide-mast)" />
            ))}
          </>
        ) : (
          <>
            <path d="M10 62L42 50L74 28L109 32L155 9M10 69L42 57L74 35L109 39L155 16M10 55L42 43L74 21L109 25L155 2" />
            {[23, 44, 65, 86, 107, 128, 149].map((x, i) => (
              <path key={x} d={`M${x} 68v-${i % 2 === 0 ? 8 : 4}`} />
            ))}
          </>
        )}
      </g>
    </svg>
  )
}

export interface SparklineSeries {
  values: readonly number[]
  color: string
}

export function sparklinePaths(
  values: readonly number[],
  width: number,
  height: number,
  max?: number,
): { line: string; area: string } | null {
  if (values.length < 2) return null
  const peak = max && max > 0 ? max : Math.max(1, ...values) * 1.15
  const points = values.map((value, index) => {
    const x = ((index / (values.length - 1)) * width).toFixed(1)
    const y = (height - 2 - (Math.max(0, value) / peak) * (height - 4)).toFixed(1)
    return `${x} ${y}`
  })
  const line = `M${points.join('L')}`
  const area = `${line}L${width} ${height}L0 ${height}Z`
  return { line, area }
}

export function Sparkline({
  series,
  width,
  height,
  className,
  id,
  max,
}: {
  series: SparklineSeries[]
  width: number
  height: number
  className?: string
  id?: string
  max?: number
}) {
  const computedMax = max && max > 0
    ? max
    : Math.max(1, ...series.flatMap((entry) => entry.values)) * 1.15

  return (
    <svg
      id={id}
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {series.map((entry, idx) => {
        const paths = sparklinePaths(entry.values, width, height, computedMax)
        if (!paths) return null
        return (
          <g key={idx}>
            <path d={paths.area} style={{ fill: entry.color }} opacity={0.16} />
            <path
              d={paths.line}
              fill="none"
              style={{ stroke: entry.color }}
              strokeWidth={1.6}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        )
      })}
    </svg>
  )
}

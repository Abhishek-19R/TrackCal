import React from 'react'
import type { WeightLogResponse } from '../../types/weight.ts'

export interface WeightSparklineProps {
  weights: WeightLogResponse[]
}

export const WeightSparkline: React.FC<WeightSparklineProps> = ({ weights }) => {
  // weights from API are typically newest-first; take last 7 entries chronologically
  const recent = [...weights]
    .slice(0, 7)
    .sort((a, b) => a.date.localeCompare(b.date))

  if (recent.length < 2) {
    return (
      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <span>7-day trend</span>
        <span>Log 2+ entries to chart</span>
      </div>
    )
  }

  const values = recent.map((w) => w.weight_kg)
  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  const range = Math.max(0.2, maxVal - minVal)

  const width = 160
  const height = 34
  const padX = 4
  const padY = 4

  const points = values.map((val, i) => {
    const x = padX + (i / (values.length - 1)) * (width - padX * 2)
    const y = padY + (1 - (val - minVal) / range) * (height - padY * 2)
    return { x, y }
  })

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height} L ${points[0].x.toFixed(1)} ${height} Z`

  const delta = values[values.length - 1] - values[0]
  const deltaFormatted = `${delta > 0 ? '+' : ''}${delta.toFixed(1)} kg`
  const deltaColor =
    delta < 0 ? 'text-emerald-600' : delta > 0 ? 'text-amber-600' : 'text-slate-500'

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400 font-medium">7-day trend</span>
        <span className={`font-bold tabular-nums ${deltaColor}`}>
          {deltaFormatted} ({recent.length} logs)
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-8 overflow-visible"
        aria-label="7-day weight trend sparkline"
      >
        <defs>
          <linearGradient id="weightSparkGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#weightSparkGrad)" />
        <path
          d={linePath}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={points[points.length - 1].x}
          cy={points[points.length - 1].y}
          r="3"
          fill="#d97706"
          stroke="#ffffff"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  )
}

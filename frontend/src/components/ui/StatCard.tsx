import React from 'react'
import { Card } from './Card.tsx'

export interface StatCardProps {
  label: string
  value: string | number
  unit?: string
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  visual?: React.ReactNode
  color?: 'emerald' | 'blue' | 'amber' | 'rose' | 'slate'
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  unit,
  subtitle,
  icon,
  visual,
  color = 'emerald',
}) => {
  const iconBgClasses = {
    emerald: 'bg-emerald-500/15 text-[#4edea3] border-emerald-500/30',
    blue: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    amber: 'bg-amber-500/15 text-[#ffb95f] border-amber-500/30',
    rose: 'bg-rose-500/15 text-[#ff7886] border-rose-500/30',
    slate: 'bg-[#262b29] text-[#bbcabf] border-[#3c4a42]',
  }[color]

  return (
    <Card className="p-5 flex flex-col justify-between gap-3 rounded-2xl hover:border-[#3c4a42]/80">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#bbcabf] uppercase tracking-wider">{label}</p>
          <div className="flex items-baseline gap-1 mt-1 tabular-nums">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#dfe4e0]">
              {value}
            </span>
            {unit && <span className="text-xs sm:text-sm font-medium text-[#86948a]">{unit}</span>}
          </div>
          {subtitle && <p className="text-xs text-[#86948a] mt-1">{subtitle}</p>}
        </div>
        {icon && (
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconBgClasses}`}
          >
            {icon}
          </div>
        )}
      </div>
      {visual && <div className="pt-1">{visual}</div>}
    </Card>
  )
}

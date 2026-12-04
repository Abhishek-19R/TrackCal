import React from 'react'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'emerald' | 'blue' | 'amber' | 'rose' | 'purple' | 'slate'
  size?: 'sm' | 'md'
  dot?: boolean
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'slate',
  size = 'md',
  dot = false,
  className = '',
  ...props
}) => {
  const variantClasses = {
    emerald: 'bg-emerald-500/15 text-[#4edea3] border-emerald-500/30',
    blue: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    amber: 'bg-amber-500/15 text-[#ffb95f] border-amber-500/30',
    rose: 'bg-rose-500/15 text-[#ffb2b7] border-rose-500/30',
    purple: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    slate: 'bg-[#262b29] text-[#bbcabf] border-[#3c4a42]/70',
  }[variant]

  const dotClasses = {
    emerald: 'bg-[#4edea3]',
    blue: 'bg-sky-400',
    amber: 'bg-[#ffb95f]',
    rose: 'bg-[#ffb2b7]',
    purple: 'bg-purple-400',
    slate: 'bg-[#86948a]',
  }[variant]

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 font-medium',
    md: 'text-xs px-2.5 py-1 font-semibold',
  }[size]

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border ${variantClasses} ${sizeClasses} ${className}`}
      {...props}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotClasses}`} />}
      {children}
    </span>
  )
}

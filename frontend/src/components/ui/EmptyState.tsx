import React from 'react'

export interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 sm:p-12 border border-dashed border-[#3c4a42]/60 rounded-2xl bg-[#181d1a]/50 ${className}`}
    >
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#262b29] border border-[#3c4a42]/60 flex items-center justify-center text-[#bbcabf] mb-4">
          {icon}
        </div>
      )}
      <h4 className="text-base font-semibold text-[#dfe4e0]">{title}</h4>
      {description && (
        <p className="text-xs sm:text-sm text-[#86948a] mt-1 max-w-sm">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

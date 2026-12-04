import React from 'react'
import { Loader2 } from 'lucide-react'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  isLoading?: boolean
  leftIcon?: React.ReactNode
  rightIcon?: React.ReactNode
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-semibold transition-all duration-150 rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0a0f0d] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer'

  const variantClasses = {
    primary:
      'bg-[#10b981] text-[#003824] hover:bg-[#4edea3] focus:ring-[#10b981] shadow-[0_0_20px_rgba(16,185,129,0.2)]',
    secondary:
      'bg-[#262b29] text-[#dfe4e0] hover:bg-[#313633] focus:ring-[#3c4a42]',
    outline:
      'border border-[#3c4a42]/70 bg-[#181d1a]/80 text-[#dfe4e0] hover:bg-[#262b29] focus:ring-[#10b981]',
    ghost:
      'text-[#bbcabf] hover:bg-[#262b29]/70 hover:text-[#dfe4e0] focus:ring-[#3c4a42]',
    danger:
      'bg-rose-500/20 text-[#ffb4ab] border border-rose-500/40 hover:bg-rose-500/30 focus:ring-rose-500',
  }[variant]

  const sizeClasses = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5',
    md: 'text-sm px-3.5 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  }[size]

  return (
    <button
      className={`${baseClasses} ${variantClasses} ${sizeClasses} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="inline-flex shrink-0">{rightIcon}</span>}
    </button>
  )
}

import React from 'react'
import { NavLink } from 'react-router-dom'
import { Camera, Menu, Scale, Wifi, WifiOff } from 'lucide-react'
import { navItems } from './Sidebar.tsx'
import { useApp } from '../../context/AppContext.tsx'

export interface HeaderProps {
  onOpenMobileMenu: () => void
  onQuickLogFood?: () => void
  onQuickLogWeight?: () => void
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMobileMenu,
  onQuickLogFood,
  onQuickLogWeight,
}) => {
  const { healthStatus } = useApp()

  const statusPill = {
    healthy: {
      label: 'Online',
      dot: 'bg-[#4edea3]',
      ping: true,
      icon: <Wifi className="w-3.5 h-3.5 text-[#4edea3]" />,
      text: 'text-[#bbcabf]',
    },
    degraded: {
      label: 'Degraded',
      dot: 'bg-[#ffb95f]',
      ping: false,
      icon: <Wifi className="w-3.5 h-3.5 text-[#ffb95f]" />,
      text: 'text-[#ffb95f]',
    },
    disconnected: {
      label: 'Offline',
      dot: 'bg-[#ff7886]',
      ping: false,
      icon: <WifiOff className="w-3.5 h-3.5 text-[#ff7886]" />,
      text: 'text-[#ff7886]',
    },
    unhealthy: {
      label: 'Offline',
      dot: 'bg-[#ff7886]',
      ping: false,
      icon: <WifiOff className="w-3.5 h-3.5 text-[#ff7886]" />,
      text: 'text-[#ff7886]',
    },
    checking: {
      label: 'Connecting',
      dot: 'bg-slate-400',
      ping: true,
      icon: <Wifi className="w-3.5 h-3.5 text-slate-400" />,
      text: 'text-slate-400',
    },
  }[healthStatus]

  return (
    <header className="sticky top-0 z-40 w-full bg-[#111A17]/90 backdrop-blur-xl border-b border-[#3c4a42]/40">
      <div className="max-w-[1360px] mx-auto px-4 md:px-6 flex items-center justify-between h-16 gap-3">
        {/* Left: Mobile Menu Trigger + Brand Logo */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 text-[#bbcabf] hover:text-[#dfe4e0] rounded-xl hover:bg-[#262b29]/70 transition-colors cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <NavLink to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-[#4edea3]/30 flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <svg
                className="w-5 h-5 text-[#4edea3]"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
                viewBox="0 0 24 24"
              >
                <path d="M12 2a10 10 0 1 0 10 10" />
                <path d="M12 6v6l4 2" />
                <circle className="fill-[#4edea3] stroke-none" cx="18" cy="6" r="2.5" />
              </svg>
            </div>
            <span className="text-lg font-bold text-[#4edea3] tracking-tight">NutriTrack</span>
          </NavLink>
        </div>

        {/* Center: Sleek Pill Navigation (Desktop) */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-1 bg-[#181d1a]/90 border border-[#3c4a42]/40 rounded-full p-1 backdrop-blur-md"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 ${
                  isActive
                    ? 'bg-emerald-500/15 text-[#4edea3]'
                    : 'text-[#bbcabf] hover:text-[#dfe4e0] hover:bg-[#262b29]/50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Trailing Actions */}
        <div className="flex items-center gap-2.5">
          {/* Live Connection Pill */}
          <div
            className={`hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#181d1a] border border-[#3c4a42]/40 text-[11px] font-medium ${statusPill.text}`}
          >
            <span className="relative flex h-2 w-2">
              {statusPill.ping && (
                <span
                  className={`animate-ping absolute inline-flex h-full w-full rounded-full ${statusPill.dot} opacity-75`}
                />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${statusPill.dot}`} />
            </span>
            <span>{statusPill.label}</span>
            {statusPill.icon}
          </div>

          {onQuickLogWeight && (
            <button
              type="button"
              onClick={onQuickLogWeight}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#262b29]/70 hover:bg-[#262b29] border border-[#3c4a42]/60 text-[#dfe4e0] text-xs font-semibold active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[#bbcabf]" />
              <span>Log Weight</span>
            </button>
          )}

          {onQuickLogFood && (
            <button
              type="button"
              onClick={onQuickLogFood}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#10b981] hover:bg-[#4edea3] text-[#003824] font-semibold text-xs shadow-[0_0_20px_rgba(16,185,129,0.28)] active:scale-95 transition-all duration-200 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>AI Snap</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

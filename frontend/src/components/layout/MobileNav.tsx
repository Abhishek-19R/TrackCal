import React from 'react'
import { NavLink } from 'react-router-dom'
import { X } from 'lucide-react'
import { navItems } from './Sidebar.tsx'

export interface MobileNavProps {
  isOpen: boolean
  onClose: () => void
}

export const MobileNav: React.FC<MobileNavProps> = ({ isOpen, onClose }) => {
  return (
    <>
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={onClose}
          />

          <div className="fixed inset-y-0 left-0 w-72 bg-[#0f1412] border-r border-[#3c4a42]/40 shadow-2xl z-50 flex flex-col justify-between">
            <div>
              <div className="h-16 px-6 flex items-center justify-between border-b border-[#3c4a42]/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-500/15 border border-[#4edea3]/30 flex items-center justify-center">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4edea3]" />
                  </div>
                  <span className="font-bold text-[#4edea3] text-base">NutriTrack</span>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 text-[#bbcabf] hover:text-[#dfe4e0] rounded-lg hover:bg-[#262b29] transition-colors cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-4 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={onClose}
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-emerald-500/15 text-[#4edea3] font-semibold'
                            : 'text-[#bbcabf] hover:text-[#dfe4e0] hover:bg-[#262b29]/60'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`w-4 h-4 ${
                              isActive ? 'text-[#4edea3]' : 'text-[#86948a]'
                            }`}
                          />
                          <span>{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-[#3c4a42]/40 text-xs text-[#86948a]">
              NutriTrack Obsidian &bull; v0.3.0
            </div>
          </div>
        </div>
      )}
    </>
  )
}

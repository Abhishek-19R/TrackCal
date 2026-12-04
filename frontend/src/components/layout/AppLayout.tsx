import React, { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { Header } from './Header.tsx'
import { MobileNav } from './MobileNav.tsx'
import { QuickLogFoodModal } from '../modals/QuickLogFoodModal.tsx'
import { QuickLogWeightModal } from '../modals/QuickLogWeightModal.tsx'
import { OnboardingModal } from '../modals/OnboardingModal.tsx'
import { useApp } from '../../context/AppContext.tsx'
import { getTodayDateString } from '../../utils/date.ts'
import { getDefaultMealType } from '../../types/meal.ts'

export const AppLayout: React.FC = () => {
  const { toasts, dismissToast, onboardingModalOpen, setOnboardingModalOpen } = useApp()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [quickFoodModalOpen, setQuickFoodModalOpen] = useState(false)
  const [quickWeightModalOpen, setQuickWeightModalOpen] = useState(false)

  return (
    <div className="min-h-screen bg-[#0a0f0d] text-[#dfe4e0] flex flex-col relative overflow-x-hidden selection:bg-[#10b981] selection:text-[#003824]">
      {/* Ambient Emerald Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full bg-emerald-500/10 blur-[140px]" />
        <div className="absolute top-1/3 -right-40 w-[500px] h-[500px] rounded-full bg-[#4edea3]/5 blur-[140px]" />
      </div>

      {/* Mobile Navigation Drawer */}
      <MobileNav isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      {/* Sticky Top Glass Pill Navbar */}
      <Header
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        onQuickLogFood={() => setQuickFoodModalOpen(true)}
        onQuickLogWeight={() => setQuickWeightModalOpen(true)}
      />

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 max-w-[1360px] w-full mx-auto px-4 md:px-6 pt-6 pb-16">
        <Outlet />
      </main>

      {/* Global Modals */}
      <OnboardingModal
        isOpen={onboardingModalOpen}
        onClose={() => setOnboardingModalOpen(false)}
      />

      <QuickLogFoodModal
        isOpen={quickFoodModalOpen}
        onClose={() => setQuickFoodModalOpen(false)}
        initialDate={getTodayDateString()}
        initialMealType={getDefaultMealType()}
        initialMode="scan"
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('nutritrack:data-refresh'))
        }}
      />

      <QuickLogWeightModal
        isOpen={quickWeightModalOpen}
        onClose={() => setQuickWeightModalOpen(false)}
        onSuccess={() => {
          window.dispatchEvent(new CustomEvent('nutritrack:data-refresh'))
        }}
      />

      {/* Toast Notifications Container */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => {
          const icon = {
            success: <CheckCircle2 className="w-4 h-4 text-[#4edea3] shrink-0" />,
            error: <AlertCircle className="w-4 h-4 text-[#ff7886] shrink-0" />,
            info: <Info className="w-4 h-4 text-sky-400 shrink-0" />,
          }[toast.type]

          return (
            <div
              key={toast.id}
              className="pointer-events-auto bg-[#111A17]/95 text-[#dfe4e0] backdrop-blur-xl px-4 py-3 rounded-2xl shadow-2xl border border-[#3c4a42]/60 flex items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-bottom-2 duration-200"
            >
              <div className="flex items-center gap-2">
                {icon}
                <span className="font-medium">{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[#86948a] hover:text-[#dfe4e0] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

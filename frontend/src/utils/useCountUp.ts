import { useEffect, useRef, useState } from 'react'

/**
 * Smoothly animates a numeric value over `durationMs` when `target` changes.
 */
export function useCountUp(target: number, durationMs = 450): number {
  const [display, setDisplay] = useState(target)
  const prevRef = useRef(target)

  useEffect(() => {
    const startValue = prevRef.current
    if (startValue === target) {
      setDisplay(target)
      return
    }

    let frameId = 0
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / durationMs, 1)
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = startValue + (target - startValue) * eased
      setDisplay(current)

      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      } else {
        prevRef.current = target
        setDisplay(target)
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frameId)
      prevRef.current = target
    }
  }, [target, durationMs])

  return display
}

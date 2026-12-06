import { useEffect, useRef, type RefObject } from 'react'

interface Snowflake {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  ph: number
  a: number
}

export function SnowCanvas({
  enabled,
  dark,
  containerRef,
}: {
  enabled: boolean
  dark: boolean
  containerRef: RefObject<HTMLDivElement | null>
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const darkRef = useRef(dark)
  darkRef.current = dark

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    const ctx = canvas?.getContext('2d')
    const root = document.documentElement
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    if (!canvas || !container || !ctx) return

    let rafId = 0
    let lastTime = 0
    let flakes: Snowflake[] = []
    let snowAcc = 0.32
    let snowAccElapsed = 0

    const setSnowAcc = (value: number) => {
      root.style.setProperty('--snow-acc', value.toFixed(3))
    }

    const sizeCanvas = () => {
      const rect = container.getBoundingClientRect()
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.round(rect.width * dpr))
      canvas.height = Math.max(1, Math.round(rect.height * dpr))
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const initFlakes = () => {
      const rect = container.getBoundingClientRect()
      const width = rect.width || 900
      const height = rect.height || 600
      flakes = Array.from({ length: 48 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.1 + Math.random() * 1.8,
        vy: 18 + Math.random() * 22,
        vx: (Math.random() - 0.5) * 12,
        ph: Math.random() * 6.28,
        a: 0.28 + Math.random() * 0.45,
      }))
    }

    const draw = (timestamp: number) => {
      if (!enabled || document.hidden || reducedMotion.matches) {
        rafId = 0
        return
      }
      const dt = lastTime ? Math.min(0.05, (timestamp - lastTime) / 1000) : 0.016
      lastTime = timestamp
      if (snowAcc < 1) {
        snowAcc = Math.min(1, snowAcc + dt * 0.035)
        snowAccElapsed += dt
        if (snowAccElapsed >= 0.35) {
          snowAccElapsed = 0
          setSnowAcc(snowAcc)
        }
      }
      const rect = container.getBoundingClientRect()
      const width = rect.width
      const height = rect.height
      if (!flakes.length) initFlakes()
      ctx.clearRect(0, 0, width, height)
      const isDarkTheme = darkRef.current
      for (const flake of flakes) {
        flake.ph += dt * 1.3
        flake.y += flake.vy * dt
        flake.x += (flake.vx + Math.sin(flake.ph) * 10) * dt
        if (flake.y > height + 6) {
          flake.y = -4
          flake.x = Math.random() * width
        }
        if (flake.x < -6) flake.x = width + 4
        else if (flake.x > width + 6) flake.x = -4
        ctx.beginPath()
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2)
        ctx.fillStyle = isDarkTheme
          ? `rgba(235,245,255,${flake.a})`
          : `rgba(165,205,245,${Math.min(0.85, flake.a + 0.18)})`
        ctx.fill()
      }
      rafId = requestAnimationFrame(draw)
    }

    const sync = () => {
      if (!enabled || reducedMotion.matches) {
        if (rafId) {
          cancelAnimationFrame(rafId)
          rafId = 0
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        snowAcc = 0.15
        setSnowAcc(0)
        return
      }
      setSnowAcc(snowAcc)
      sizeCanvas()
      if (!rafId && !document.hidden) {
        lastTime = 0
        rafId = requestAnimationFrame(draw)
      }
    }

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sizeCanvas) : null
    observer?.observe(container)
    document.addEventListener('visibilitychange', sync)
    reducedMotion.addEventListener('change', sync)
    sync()

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reducedMotion.removeEventListener('change', sync)
      root.style.removeProperty('--snow-acc')
    }
  }, [enabled, containerRef])

  return <canvas className="snowc" aria-hidden="true" ref={canvasRef} />
}

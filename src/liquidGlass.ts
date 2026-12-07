const GLASS_TARGET_SELECTOR =
  'button, .transfer, .fl, #srch, .fld input[type="text"], .dd-btn, #setDlg .num, .drop, .step, #tagWrap'

const INPUT_TARGET_SELECTOR =
  '.fld input[type="text"], .dd-btn, #setDlg .num, .drop, .step, #tagWrap'

function resetGlassVars(element: HTMLElement | null) {
  if (!element) return
  element.style.removeProperty('--rx')
  element.style.removeProperty('--ry')
  element.style.removeProperty('--px')
  element.style.removeProperty('--py')
  element.style.removeProperty('--nx')
}

export function attachLiquidGlassPointerTracking(doc: Document = document): () => void {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return () => {}
  }

  let activeTarget: HTMLElement | null = null

  const onPointerMove = (event: PointerEvent) => {
    const rawTarget = event.target
    const panel = rawTarget instanceof Element ? rawTarget.closest<HTMLElement>('.panel') : null
    if (panel) {
      const pr = panel.getBoundingClientRect()
      if (pr.width > 0 && pr.height > 0) {
        const px = event.clientX - pr.left
        const py = event.clientY - pr.top
        const pnx = Math.max(-1, Math.min(1, (px / pr.width - 0.5) * 2))
        panel.style.setProperty('--gx', `${px.toFixed(1)}px`)
        panel.style.setProperty('--gy', `${py.toFixed(1)}px`)
        panel.style.setProperty('--nx', pnx.toFixed(3))
      }
    }

    const element = rawTarget instanceof Element
      ? rawTarget.closest<HTMLElement>(GLASS_TARGET_SELECTOR)
      : null

    if (activeTarget && activeTarget !== element) {
      resetGlassVars(activeTarget)
      activeTarget = null
    }
    if (!element) return

    activeTarget = element
    const rect = element.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    const nx = Math.max(-1, Math.min(1, (x / rect.width - 0.5) * 2))
    const ny = Math.max(-1, Math.min(1, (y / rect.height - 0.5) * 2))
    const isCard = element.classList.contains('transfer') || element.classList.contains('fl')
    const isInput = element.id === 'srch' || element.matches(INPUT_TARGET_SELECTOR)
    const maxTiltX = isCard
      ? Math.min(4.5, 680 / Math.max(80, rect.width))
      : Math.min(10, 560 / Math.max(44, rect.width))
    const maxTiltY = isCard
      ? Math.min(4.5, 180 / Math.max(36, rect.height))
      : isInput
        ? Math.min(6, 220 / Math.max(34, rect.height))
        : Math.min(10, 360 / Math.max(36, rect.height))

    element.style.setProperty('--gx', `${x.toFixed(1)}px`)
    element.style.setProperty('--gy', `${y.toFixed(1)}px`)
    element.style.setProperty('--nx', nx.toFixed(3))
    element.style.setProperty('--ry', `${(nx * maxTiltX).toFixed(2)}deg`)
    element.style.setProperty('--rx', `${(-ny * maxTiltY).toFixed(2)}deg`)
    element.style.setProperty('--px', `${(nx * (isCard ? 4.5 : 3.5)).toFixed(2)}px`)
    element.style.setProperty('--py', `${(ny * 2.5).toFixed(2)}px`)
  }

  const onPointerLeave = () => {
    if (activeTarget) {
      resetGlassVars(activeTarget)
      activeTarget = null
    }
  }

  doc.addEventListener('pointermove', onPointerMove, { passive: true })
  doc.addEventListener('pointerleave', onPointerLeave)

  return () => {
    doc.removeEventListener('pointermove', onPointerMove)
    doc.removeEventListener('pointerleave', onPointerLeave)
    resetGlassVars(activeTarget)
  }
}

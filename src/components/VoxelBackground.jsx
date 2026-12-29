import { useEffect, useRef } from 'react'
import { createScene } from '../lib/voxelScene'

export default function VoxelBackground({ status = 'idle' }) {
  const ref = useRef(null)
  const sceneRef = useRef(null)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const scene = createScene(ref.current, { reduce, getSize: () => ({ w: window.innerWidth, h: window.innerHeight }) })
    sceneRef.current = scene
    scene.start()

    let timer
    const onResize = () => {
      clearTimeout(timer)
      timer = setTimeout(scene.resize, 120)
    }
    const onPointerMove = (e) => {
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      scene.setPointer(e.clientX / w, e.clientY / h, true)
    }
    const onPointerDown = (e) => {
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      scene.burstAt(e.clientX / w, e.clientY / h)
    }
    const onPointerLeave = () => {
      scene.setPointer(0.5, 0.5, false)
    }

    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    document.addEventListener('mouseleave', onPointerLeave)

    return () => {
      scene.stop()
      sceneRef.current = null
      clearTimeout(timer)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('mouseleave', onPointerLeave)
    }
  }, [])

  useEffect(() => {
    const runningStates = new Set(['monitoring', 'impact', 'sourcing', 'negotiating', 'budgeting'])
    const mapped =
      status === 'approved'
        ? 'approved'
        : status === 'escalated'
          ? 'escalated'
          : runningStates.has(status)
            ? 'running'
            : 'idle'
    sceneRef.current?.setStatus(mapped)
  }, [status])

  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="fixed inset-0 z-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />
      <div className="mc-dim" aria-hidden="true" />
    </>
  )
}

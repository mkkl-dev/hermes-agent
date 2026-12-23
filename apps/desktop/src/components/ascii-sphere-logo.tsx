import { useEffect, useRef } from 'react'

/**
 * The mkkl.dev morphing ASCII sphere as a logo: a small rotating sphere of
 * white/gray glyphs on canvas, diffuse light from the upper left, breathing
 * and morphing as it turns. Transparent background so it sits on any themed
 * surface; honours prefers-reduced-motion with a single static frame.
 */
export function AsciiSphereLogo({ size = 28 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current

    if (!canvas) {
      return
    }

    const ctx = canvas.getContext('2d')

    if (!ctx) {
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.scale(dpr, dpr)

    const chars = ' .:-=+*#%@'
    const cols = 22
    const rows = 22
    const cell = size / cols
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    const start = performance.now()

    const draw = (now: number) => {
      const t = (now - start) / 1000
      ctx.clearRect(0, 0, size, size)
      ctx.font = `${cell * 1.05}px ui-monospace, Menlo, monospace`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const rotY = t * 0.7
      const tilt = 0.42 + Math.sin(t * 0.4) * 0.08
      const breathe = 1 + Math.sin(t * 1.1) * 0.035
      const R = 0.92 * breathe
      const zbuf = new Float32Array(cols * rows).fill(-Infinity)
      const lum = new Float32Array(cols * rows)

      for (let lat = -Math.PI / 2; lat <= Math.PI / 2; lat += 0.045) {
        for (let lon = 0; lon < Math.PI * 2; lon += 0.045) {
          const morph = 1 + 0.05 * Math.sin(3 * lon + t * 1.3) * Math.cos(2 * lat - t * 0.9)
          const r = R * morph
          const x = r * Math.cos(lat) * Math.sin(lon + rotY)
          let y = r * Math.sin(lat)
          let z = r * Math.cos(lat) * Math.cos(lon + rotY)
          const y2 = y * Math.cos(tilt) - z * Math.sin(tilt)
          const z2 = y * Math.sin(tilt) + z * Math.cos(tilt)
          y = y2
          z = z2
          const cx = Math.round(((x / 1.15) * 0.5 + 0.5) * (cols - 1))
          const cy = Math.round((0.5 - (y / 1.15) * 0.5) * (rows - 1))

          if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) {
            continue
          }

          const idx = cy * cols + cx

          if (z <= zbuf[idx]) {
            continue
          }

          zbuf[idx] = z
          // Diffuse light from the upper left.
          const nx = x / r
          const ny = y / r
          const nz = z / r
          const diffuse = Math.max(0, nx * -0.55 + ny * 0.65 + nz * 0.52)
          lum[idx] = Math.min(1, 0.12 + diffuse * 0.95)
        }
      }

      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          const l = lum[cy * cols + cx]

          if (l <= 0.02) {
            continue
          }

          const ch = chars[Math.min(chars.length - 1, Math.floor(l * chars.length))]

          if (ch === ' ') {
            continue
          }

          const shade = Math.round(120 + l * 135)
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`
          ctx.fillText(ch, (cx + 0.5) * cell, (cy + 0.5) * cell)
        }
      }

      if (!reduced) {
        raf = requestAnimationFrame(draw)
      }
    }

    raf = requestAnimationFrame(draw)

    return () => cancelAnimationFrame(raf)
  }, [size])

  return (
    <canvas
      aria-label="ASCII sphere logo"
      height={size}
      ref={canvasRef}
      role="img"
      style={{ flexShrink: 0, height: size, width: size }}
      width={size}
    />
  )
}

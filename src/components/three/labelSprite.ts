import * as THREE from 'three'
import { TAMIL_FONT } from '@/game/environment/signAtlas'

/** Canvas-rendered billboard label (no network font fetch, unlike SDF text). */
export function makeLabelSprite(lines: string[], opts: { color?: string; bg?: string; scale?: number; fontPx?: number } = {}) {
  const fontPx = opts.fontPx ?? 40
  const pad = 14
  const cvs = document.createElement('canvas')
  const ctx = cvs.getContext('2d')
  const font = (i: number) => `${i === 0 ? 800 : 600} ${i === 0 ? fontPx : fontPx * 0.7}px ${TAMIL_FONT}`
  let w = 0
  if (ctx) {
    lines.forEach((l, i) => {
      ctx.font = font(i)
      w = Math.max(w, ctx.measureText(l).width)
    })
  }
  const lineH = (i: number) => (i === 0 ? fontPx : fontPx * 0.7) * 1.25
  const h = lines.reduce((a, _, i) => a + lineH(i), 0) + pad * 2
  cvs.width = Math.ceil(w + pad * 2)
  cvs.height = Math.ceil(h)
  if (ctx) {
    ctx.fillStyle = opts.bg ?? 'rgba(20,16,40,0.78)'
    const r = 18
    ctx.beginPath()
    ctx.roundRect(0, 0, cvs.width, cvs.height, r)
    ctx.fill()
    let y = pad
    lines.forEach((l, i) => {
      ctx.font = font(i)
      ctx.fillStyle = i === 0 ? (opts.color ?? '#fff') : 'rgba(255,255,255,0.85)'
      ctx.textBaseline = 'top'
      ctx.textAlign = 'center'
      ctx.fillText(l, cvs.width / 2, y + 2)
      y += lineH(i)
    })
  }
  const tex = new THREE.CanvasTexture(cvs)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const mat = new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, fog: false })
  const s = new THREE.Sprite(mat)
  const scale = (opts.scale ?? 1) / 90
  s.scale.set(cvs.width * scale, cvs.height * scale, 1)
  s.renderOrder = 10
  s.userData.dispose = () => {
    tex.dispose()
    mat.dispose()
  }
  return s
}

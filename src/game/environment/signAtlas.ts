import * as THREE from 'three'

/**
 * Renders every signboard / poster in town into one canvas texture atlas so all signs share a
 * single material and draw call. Uses the bundled Baloo Thambi 2 (OFL) font for Tamil script.
 */
export interface SignSpec {
  id: string
  ta: string
  en: string
  bg: string
  fg: string
  accent?: string
  kind?: 'sign' | 'poster' | 'banner'
}

const COLS = 4
const ROWS = 16
const W = 2048
const H = 2048
const CW = W / COLS
const CH = H / ROWS

export interface SignAtlas {
  texture: THREE.CanvasTexture
  uv: Map<string, [number, number, number, number]>
}

export const TAMIL_FONT = '"Baloo Thambi 2", "Noto Sans Tamil", "Nirmala UI", "Latha", sans-serif'

export async function ensureFonts() {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  try {
    await Promise.all([document.fonts.load(`800 48px "Baloo Thambi 2"`, 'தமிழ் ABC'), document.fonts.load(`600 24px "Baloo Thambi 2"`, 'ABC')])
  } catch {
    /* fall back to system fonts */
  }
}

export function buildSignAtlas(signs: SignSpec[]): SignAtlas {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const uv = new Map<string, [number, number, number, number]>()
  signs.slice(0, COLS * ROWS).forEach((s, i) => {
    const cx = (i % COLS) * CW
    const cy = Math.floor(i / COLS) * CH
    ctx.save()
    ctx.translate(cx, cy)
    // background with rounded border
    ctx.fillStyle = s.bg
    ctx.fillRect(0, 0, CW, CH)
    if (s.kind === 'poster') {
      const g = ctx.createLinearGradient(0, 0, CW, CH)
      g.addColorStop(0, s.bg)
      g.addColorStop(1, s.accent ?? '#000')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, CW, CH)
    }
    ctx.strokeStyle = s.accent ?? s.fg
    ctx.lineWidth = 8
    ctx.strokeRect(6, 6, CW - 12, CH - 12)
    ctx.fillStyle = s.fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    let size = 56
    ctx.font = `800 ${size}px ${TAMIL_FONT}`
    while (ctx.measureText(s.ta).width > CW - 40 && size > 22) {
      size -= 2
      ctx.font = `800 ${size}px ${TAMIL_FONT}`
    }
    ctx.fillText(s.ta, CW / 2, CH * 0.42)
    let es = 26
    ctx.font = `700 ${es}px ${TAMIL_FONT}`
    while (ctx.measureText(s.en).width > CW - 40 && es > 12) {
      es -= 1
      ctx.font = `700 ${es}px ${TAMIL_FONT}`
    }
    ctx.globalAlpha = 0.9
    ctx.fillText(s.en, CW / 2, CH * 0.8)
    ctx.restore()
    uv.set(s.id, [cx / W, 1 - (cy + CH) / H, (cx + CW) / W, 1 - cy / H])
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  texture.generateMipmaps = true
  return { texture, uv }
}

/** Builds quads (with UVs into the atlas) for many signs in one geometry. */
export class QuadBuilder {
  pos: number[] = []
  nor: number[] = []
  uvs: number[] = []
  private m = new THREE.Matrix4()
  private v = new THREE.Vector3()
  private n = new THREE.Vector3()

  add(rect: [number, number, number, number], w: number, h: number, x: number, y: number, z: number, yaw: number) {
    this.m.makeRotationY(yaw).setPosition(x, y, z)
    const corners: [number, number, number, number][] = [
      [-w / 2, -h / 2, rect[0], rect[1]],
      [w / 2, -h / 2, rect[2], rect[1]],
      [w / 2, h / 2, rect[2], rect[3]],
      [-w / 2, -h / 2, rect[0], rect[1]],
      [w / 2, h / 2, rect[2], rect[3]],
      [-w / 2, h / 2, rect[0], rect[3]],
    ]
    this.n.set(0, 0, 1).transformDirection(this.m)
    for (const [cx, cy, u, vv] of corners) {
      this.v.set(cx, cy, 0).applyMatrix4(this.m)
      this.pos.push(this.v.x, this.v.y, this.v.z)
      this.nor.push(this.n.x, this.n.y, this.n.z)
      this.uvs.push(u, vv)
    }
  }

  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2))
    g.computeBoundingSphere()
    return g
  }
}

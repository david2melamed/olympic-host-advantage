import * as THREE from 'three'
import { COLOR, MEDAL } from './tokens.ts'
import type { StackMetal } from '../stage/spec.ts'

/** Design spec 2.1. No textures are downloaded: grain and pores are drawn once at start-up. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}

function sheet(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')
  if (c) draw(c)
  const t = new THREE.CanvasTexture(canvas)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** Fine rings around the centre hole: a brushed finish, expressed as a normal map. */
function brushedNormals(): THREE.CanvasTexture {
  return sheet(256, 256, (c) => {
    const rnd = seeded(77)
    c.fillStyle = 'rgb(128,128,255)'
    c.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 1500; i++) {
      const n = Math.round(128 + (rnd() - 0.5) * 190)
      c.fillStyle = `rgba(128,${n},230,0.4)`
      c.fillRect(rnd() * 256, rnd() * 256, 20 + rnd() * 90, 1)
    }
  }, false)
}

/** Travertine: warm honed stone, faint horizontal beds, small open pores. */
function travertine(bump: boolean): THREE.CanvasTexture {
  return sheet(1024, 384, (c) => {
    const rnd = seeded(1896)
    c.fillStyle = bump ? '#FFFFFF' : '#FFF7EA'
    c.fillRect(0, 0, 1024, 384)
    if (!bump) {
      for (let i = 0; i < 90; i++) {
        c.fillStyle = `rgba(${rnd() > 0.45 ? '176,152,112' : '255,253,247'},${0.03 + rnd() * 0.05})`
        c.beginPath()
        c.ellipse(rnd() * 1024, rnd() * 384, 40 + rnd() * 150, 5 + rnd() * 22, (rnd() - 0.5) * 0.04, 0, Math.PI * 2)
        c.fill()
      }
    }
    // Fine grit first, so the honed face reads as mineral, not as timber.
    for (let i = 0; i < 9000; i++) {
      const dark = rnd() > 0.4
      c.fillStyle = bump ? `rgba(0,0,0,${0.05 + rnd() * 0.16})` : `rgba(${dark ? '140,116,82' : '255,253,246'},${0.06 + rnd() * 0.16})`
      c.beginPath()
      c.arc(rnd() * 1024, rnd() * 384, 0.6 + rnd() * 1.5, 0, Math.PI * 2)
      c.fill()
    }
    for (let i = 0; i < 1150; i++) {
      const bed = Math.round(rnd() * 11) * 34 + (rnd() - 0.5) * 60
      const big = rnd() > 0.93
      const x = rnd() * 1024
      c.fillStyle = bump ? `rgba(0,0,0,${0.3 + rnd() * 0.45})` : `rgba(128,106,74,${0.14 + rnd() * 0.3})`
      // A pore is a short chain of uneven bubbles, not a dash.
      for (let k = 0; k < (big ? 4 : 1); k++) {
        c.beginPath()
        c.ellipse(x + k * 3.4 + rnd() * 2, bed + (rnd() - 0.5) * 3, 0.8 + rnd() * (big ? 2.8 : 1.3), 0.9 + rnd() * (big ? 2.6 : 1.5), (rnd() - 0.5) * 0.7, 0, Math.PI * 2)
        c.fill()
      }
    }
  }, !bump)
}

/** Soft contact shadow, baked once: darkest against the stone, gone within about half a unit. */
function contact(): THREE.CanvasTexture {
  return sheet(512, 256, (c) => {
    c.shadowColor = COLOR.shadow
    c.shadowBlur = 34
    c.shadowOffsetX = 2000
    for (let i = 0; i < 2; i++) c.fillRect(-2000 + 52, 52, 408, 152)
  }, true)
}

export type MedalMaterials = Record<StackMetal, THREE.MeshPhysicalMaterial>

export function createMaterials() {
  const brushed = brushedNormals()
  const metal = (p: THREE.MeshPhysicalMaterialParameters) =>
    new THREE.MeshPhysicalMaterial({ vertexColors: true, normalMap: brushed, normalScale: new THREE.Vector2(0.15, 0.15), anisotropyRotation: Math.PI / 2, ...p })
  const medals: MedalMaterials = {
    gold: metal({ color: COLOR.gold, metalness: 1, roughness: 0.3, envMapIntensity: 1.15, clearcoat: 0.25, clearcoatRoughness: 0.35, anisotropy: 0.35 }),
    silver: metal({ color: COLOR.silver, metalness: 1, roughness: 0.34, envMapIntensity: 1.05, clearcoat: 0.15, clearcoatRoughness: 0.4, anisotropy: 0.45 }),
    bronze: metal({ color: COLOR.bronze, metalness: 0.92, roughness: 0.46, envMapIntensity: 0.9, clearcoat: 0.05, clearcoatRoughness: 0.6, anisotropy: 0.25 }),
    stone: new THREE.MeshPhysicalMaterial({ vertexColors: true, color: COLOR.stone, metalness: 0, roughness: 0.8, envMapIntensity: 0.35 }),
  }
  // On the wall one instance is a whole stack, so the seams between discs are drawn in the shader.
  const ribbed = (from: THREE.MeshPhysicalMaterial) => {
    const m = from.clone()
    m.normalMap = null
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec2 vRib;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvRib = vec2(position.y, 0.0);\n#ifdef USE_INSTANCING\nvRib = vec2(position.y * length(instanceMatrix[1].xyz), step(abs(normal.y), 0.5));\n#endif')
      shader.fragmentShader = 'varying vec2 vRib;\n' + shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= mix(1.0, mix(0.35, 1.0, smoothstep(0.02, 0.3, fract(vRib.x / 0.062))), vRib.y);')
    }
    return m
  }
  const columns: MedalMaterials = { gold: ribbed(medals.gold), silver: ribbed(medals.silver), bronze: ribbed(medals.bronze), stone: ribbed(medals.stone) }
  const plinth = new THREE.MeshPhysicalMaterial({
    color: COLOR.plinth, metalness: 0, roughness: 0.82, envMapIntensity: 0.35, sheen: 0.15, sheenColor: new THREE.Color(COLOR.limestone),
    map: travertine(false), bumpMap: travertine(true), bumpScale: 0.9,
  })
  const glass = new THREE.MeshPhysicalMaterial({
    color: COLOR.glass, metalness: 0, roughness: 0.18, envMapIntensity: 1, transmission: 0.92, thickness: 0.35, ior: 1.45,
    attenuationColor: new THREE.Color(COLOR.glassTint), attenuationDistance: 4,
  })
  const glassEdge = new THREE.LineBasicMaterial({ color: '#B9B1A0', toneMapped: false })
  const pile = new THREE.MeshPhysicalMaterial({ color: '#C9C4B8', metalness: 0, roughness: 0.7, envMapIntensity: 0.5 })
  const shelf = new THREE.MeshPhysicalMaterial({ color: COLOR.plinth, metalness: 0, roughness: 0.82, envMapIntensity: 0.35 })
  const ring = new THREE.MeshBasicMaterial({ color: COLOR.prussian, toneMapped: false })
  const seat = new THREE.MeshBasicMaterial({ color: '#BDB19B', toneMapped: false })
  const shadow = new THREE.ShadowMaterial({ color: COLOR.shadow, opacity: 0.22 })
  const ground = new THREE.MeshBasicMaterial({ map: contact(), transparent: true, opacity: 0.38, depthWrite: false, toneMapped: false })
  const all: THREE.Material[] = [...Object.values(medals), ...Object.values(columns), plinth, glass, glassEdge, pile, shelf, ring, seat, shadow, ground]
  const lit = [...Object.values(medals), ...Object.values(columns), plinth, glass, pile, shelf]
  return {
    medals, columns, plinth, glass, glassEdge, pile, shelf, ring, seat, shadow, ground,
    /** Per-material envMapIntensity only applies when the map sits on the material itself. */
    useEnvironment(env: THREE.Texture) {
      for (const m of lit) if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true }
    },
    dispose() {
      brushed.dispose()
      ground.map?.dispose()
      plinth.map?.dispose()
      plinth.bumpMap?.dispose()
      for (const m of all) m.dispose()
    },
  }
}
export type Materials = ReturnType<typeof createMaterials>

/** Unit disc (radius 1, height 1, base at y = 0): flat faces, a small bevel, and one drilled dot. */
export function discGeometry(bevelR: number, bevelH: number, segments: number, dot: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = []
  const vertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, c = 1) => {
    pos.push(x, y, z); nor.push(nx, ny, nz); uv.push(u, v); col.push(c, c, c)
    return pos.length / 3 - 1
  }
  const band = (r0: number, y0: number, r1: number, y1: number, nr: number, ny: number, v0: number, v1: number, c0 = 1, c1 = 1) => {
    const len = Math.hypot(nr, ny)
    const start = pos.length / 3
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2
      const s = Math.sin(a), c = Math.cos(a)
      vertex(r0 * s, y0, r0 * c, (nr / len) * s, ny / len, (nr / len) * c, (i / segments) * 4, v0, c0)
      vertex(r1 * s, y1, r1 * c, (nr / len) * s, ny / len, (nr / len) * c, (i / segments) * 4, v1, c1)
    }
    for (let i = 0; i < segments; i++) {
      const k = start + i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const cap = (y: number, ny: 1 | -1) => {
    const r = 1 - bevelR
    const start = pos.length / 3
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2
      vertex(r * Math.sin(a), y, r * Math.cos(a), 0, ny, 0, (i / segments) * 4, 0.95, 0.82)
      vertex(0, y, 0, 0, ny, 0, ((i + 0.5) / segments) * 4, 0, 0.82)
    }
    for (let i = 0; i < segments; i++) {
      const k = start + i * 2
      if (ny > 0) idx.push(k, k + 2, k + 1)
      else idx.push(k, k + 1, k + 2)
    }
  }
  // The seam between two discs sits in shade: darken the lower bevel instead of paying for AO.
  band(1 - bevelR, 0, 1, bevelH, bevelH, -bevelR, 0, 0.05, 0.12, 0.3)
  band(1, bevelH, 1, 1 - bevelH, 1, 0, 0.05, 0.4, 0.8, 1)
  band(1, 1 - bevelH, 1 - bevelR, 1, bevelR, bevelH, 0.4, 0.45, 0.2, 0.1)
  cap(1, 1)
  cap(0, -1)
  if (dot) {
    const middle = vertex(0, 1.03, -0.56, 0, 1, 0, 0.5, 0.5, 0.02)
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2
      vertex(0.12 * Math.sin(a), 1.03, -0.56 + 0.12 * Math.cos(a), 0, 1, 0, 0.5 + Math.sin(a) / 9, 0.5 + Math.cos(a) / 9, 0.02)
    }
    for (let i = 1; i <= 10; i++) idx.push(middle, middle + i, middle + i + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  return g
}
export const medalGeometry = () => discGeometry(MEDAL.bevel / MEDAL.radius, MEDAL.bevel / MEDAL.thickness, 32, true)

import { useMemo } from 'react'
import * as THREE from 'three'

export const skyUniforms = {
  uTop: { value: new THREE.Color('#4f9be3') },
  uBottom: { value: new THREE.Color('#d2ecff') },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uSunColor: { value: new THREE.Color('#fff3dc') },
  uStars: { value: 0 },
  uTime: { value: 0 },
}

/** Gradient sky dome with sun glow and twinkling stars, driven by the lighting manager. */
export function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            vec4 p = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * p;
            gl_Position.z = gl_Position.w;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uStars; uniform float uTime;
          varying vec3 vDir;
          float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
          void main() {
            float h = clamp(vDir.y, -0.2, 1.0);
            vec3 col = mix(uBottom, uTop, pow(max(h, 0.0), 0.55));
            float s = max(dot(vDir, normalize(uSunDir)), 0.0);
            col += uSunColor * (pow(s, 600.0) * 3.0 + pow(s, 12.0) * 0.25);
            vec3 cell = floor(vDir * 180.0);
            float st = step(0.9975, hash(cell)) * uStars * smoothstep(0.05, 0.3, h);
            st *= 0.6 + 0.4 * sin(uTime * 2.0 + hash(cell + 3.0) * 30.0);
            col += vec3(st);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-1} frustumCulled={false}>
      <sphereGeometry args={[900, 32, 16]} />
    </mesh>
  )
}

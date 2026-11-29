import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PIPES_3D } from '../../data/defaultPlant';
import type { Lens3D, PipeKind, PipeRoute3D } from '../../types/scada';
import { getIndustrialTextures } from '../textures';

interface SegMeta {
  mid: [number, number, number];
  quat: THREE.Quaternion;
  len: number;
  start: [number, number, number];
  end: [number, number, number];
}

function computeSegments(pts: [number, number, number][]): SegMeta[] {
  const up = new THREE.Vector3(0, 1, 0);
  const segs: SegMeta[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]);
    const b = new THREE.Vector3(...pts[i + 1]);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.001) continue;
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
    const mid = a.clone().add(b).multiplyScalar(0.5);
    segs.push({ mid: [mid.x, mid.y, mid.z], quat, len, start: pts[i], end: pts[i + 1] });
  }
  return segs;
}

function pipeColors(
  kind: PipeKind,
  lens: Lens3D
): { base: string; flange: string; band: string; emissive: string; emInt: number } {
  if (lens === 'flow') {
    if (kind === 'hot')
      return { base: '#991b1b', flange: '#fca5a5', band: '#ef4444', emissive: '#ef4444', emInt: 0.45 };
    if (kind === 'liquid')
      return { base: '#a16207', flange: '#fde68a', band: '#eab308', emissive: '#eab308', emInt: 0.4 };
    if (kind === 'cold')
      return { base: '#0e7490', flange: '#7dd3fc', band: '#06b6d4', emissive: '#06b6d4', emInt: 0.48 };
    return { base: '#1d4ed8', flange: '#93c5fd', band: '#3b82f6', emissive: '#3b82f6', emInt: 0.42 };
  }
  // Authentic industrial aluminum-clad & painted steel ammonia piping (DIN 2403 color bands)
  if (kind === 'hot')
    return { base: '#b8c4d0', flange: '#475569', band: '#b91c1c', emissive: '#000000', emInt: 0 };
  if (kind === 'liquid')
    return { base: '#c2ccd6', flange: '#475569', band: '#ca8a04', emissive: '#000000', emInt: 0 };
  if (kind === 'cold')
    return { base: '#d6dfe8', flange: '#64748b', band: '#0284c7', emissive: '#000000', emInt: 0 };
  return { base: '#c8d2dc', flange: '#475569', band: '#1d4ed8', emissive: '#000000', emInt: 0 };
}

function FlowPulses({ pipe, activeFactor }: { pipe: PipeRoute3D; activeFactor: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const segLens = useMemo(() => {
    const lens: number[] = [];
    for (let i = 0; i < pipe.points.length - 1; i++) {
      const a = pipe.points[i];
      const b = pipe.points[i + 1];
      lens.push(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    return lens;
  }, [pipe.points]);
  const totalLen = useMemo(() => segLens.reduce((acc, v) => acc + v, 0), [segLens]);

  const pulseColor =
    pipe.kind === 'hot'
      ? '#fca5a5'
      : pipe.kind === 'liquid'
        ? '#fde047'
        : pipe.kind === 'cold'
          ? '#67e8f9'
          : '#93c5fd';

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, k) => {
      const u = (t * pipe.speed * activeFactor * 0.22 + k / 5) % 1;
      let d = u * totalLen;
      for (let i = 0; i < segLens.length; i++) {
        if (d <= segLens[i] || i === segLens.length - 1) {
          const frac = Math.max(0, Math.min(1, d / (segLens[i] || 1)));
          const a = pipe.points[i];
          const b = pipe.points[i + 1];
          child.position.set(
            a[0] + (b[0] - a[0]) * frac,
            a[1] + (b[1] - a[1]) * frac,
            a[2] + (b[2] - a[2]) * frac
          );
          break;
        }
        d -= segLens[i];
      }
    });
  });

  return (
    <group ref={groupRef}>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k}>
          <sphereGeometry args={[pipe.radius * 1.18, 10, 10]} />
          <meshStandardMaterial
            color={pulseColor}
            emissive={pulseColor}
            emissiveIntensity={1.65}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

export function PipingNetwork({ lens, activity }: { lens: Lens3D; activity: number }) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const routes = useMemo(
    () => PIPES_3D.map((p) => ({ pipe: p, segs: computeSegments(p.points) })),
    []
  );

  const rMult = lens === 'flow' ? 1.1 : 1.0;

  return (
    <group>
      {routes.map(({ pipe, segs }) => {
        const c = pipeColors(pipe.kind, lens);
        const r = pipe.radius * rMult;

        return (
          <group key={pipe.id}>
            {segs.map((s, idx) => (
              <group key={idx}>
                {/* Brushed Aluminum-Clad Insulated Pipe Run */}
                <mesh position={s.mid} quaternion={s.quat} castShadow receiveShadow>
                  <cylinderGeometry args={[r, r, s.len, 20]} />
                  <meshStandardMaterial
                    color={c.base}
                    map={tex.steelMap}
                    metalness={0.82}
                    roughness={0.26}
                    emissive={c.emissive}
                    emissiveIntensity={c.emInt}
                  />
                </mesh>

                {/* Crisp DIN-2403 Identification Ring Band */}
                {s.len > 1.5 && (
                  <mesh position={s.mid} quaternion={s.quat}>
                    <cylinderGeometry args={[r * 1.06, r * 1.06, 0.16, 20]} />
                    <meshStandardMaterial color={c.band} metalness={0.35} roughness={0.42} />
                  </mesh>
                )}

                {/* Smooth Industrial 90° Elbow + Bolted Flange Collar */}
                <mesh position={s.end} castShadow>
                  <sphereGeometry args={[r * 1.05, 16, 14]} />
                  <meshStandardMaterial color={c.base} metalness={0.82} roughness={0.26} />
                </mesh>
                <mesh position={s.start} quaternion={s.quat}>
                  <cylinderGeometry args={[r * 1.32, r * 1.32, 0.055, 18]} />
                  <meshStandardMaterial color={c.flange} metalness={0.84} roughness={0.32} />
                </mesh>

                {/* Manual Isolation Valve Handwheel on Main Runs */}
                {s.len > 3.2 && idx === 1 && (
                  <group position={[s.mid[0], s.mid[1] + 0.28, s.mid[2]]}>
                    <mesh position={[0, -0.14, 0]}>
                      <cylinderGeometry args={[0.036, 0.036, 0.28, 10]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
                    </mesh>
                    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <torusGeometry args={[0.17, 0.03, 10, 20]} />
                      <meshStandardMaterial
                        color={pipe.kind === 'hot' ? '#b91c1c' : '#0369a1'}
                        metalness={0.5}
                        roughness={0.32}
                      />
                    </mesh>
                  </group>
                )}
              </group>
            ))}

            {lens === 'flow' && <FlowPulses pipe={pipe} activeFactor={activity} />}
          </group>
        );
      })}
    </group>
  );
}

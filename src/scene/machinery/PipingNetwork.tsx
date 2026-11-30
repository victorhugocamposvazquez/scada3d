import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PIPES_3D } from '../../data/defaultPlant';
import { usePlantStore } from '../../store/usePlantStore';
import type { Lens3D, PipeKind, PipeRoute3D } from '../../types/scada';
import { getIndustrialTextures } from '../textures';
import { BoltedFlange, createRoundedPipeCurve } from './cadPrimitives';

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
    return { base: '#b8c4d0', flange: '#334155', band: '#b91c1c', emissive: '#000000', emInt: 0 };
  if (kind === 'liquid')
    return { base: '#c2ccd6', flange: '#334155', band: '#ca8a04', emissive: '#000000', emInt: 0 };
  if (kind === 'cold')
    return { base: '#d6dfe8', flange: '#475569', band: '#0284c7', emissive: '#000000', emInt: 0 };
  return { base: '#c8d2dc', flange: '#334155', band: '#1d4ed8', emissive: '#000000', emInt: 0 };
}

function FlowPulses({
  pipe,
  straights,
  activeFactor
}: {
  pipe: PipeRoute3D;
  straights: StraightMeta[];
  activeFactor: number;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const totalLen = useMemo(() => straights.reduce((acc, s) => acc + s.len, 0), [straights]);

  const pulseColor =
    pipe.kind === 'hot'
      ? '#fca5a5'
      : pipe.kind === 'liquid'
        ? '#fde047'
        : pipe.kind === 'cold'
          ? '#67e8f9'
          : '#93c5fd';

  useFrame((state) => {
    if (!groupRef.current || straights.length === 0 || totalLen <= 0.01) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, k) => {
      const u = (t * pipe.speed * activeFactor * 0.22 + k / 5) % 1;
      let d = u * totalLen;
      for (let i = 0; i < straights.length; i++) {
        const seg = straights[i];
        if (d <= seg.len || i === straights.length - 1) {
          const frac = Math.max(0.08, Math.min(0.92, d / (seg.len || 1)));
          child.position.set(
            seg.start[0] + (seg.end[0] - seg.start[0]) * frac,
            seg.start[1] + (seg.end[1] - seg.start[1]) * frac,
            seg.start[2] + (seg.end[2] - seg.start[2]) * frac
          );
          child.quaternion.copy(seg.quat);
          break;
        }
        d -= seg.len;
      }
    });
  });

  return (
    <group ref={groupRef}>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k}>
          <cylinderGeometry args={[pipe.radius * 1.18, pipe.radius * 1.18, 0.16, 16]} />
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

interface StraightMeta {
  mid: [number, number, number];
  quat: THREE.Quaternion;
  euler: [number, number, number];
  len: number;
  start: [number, number, number];
  end: [number, number, number];
  insetStart: [number, number, number];
}

function getStraightMeta(pts: [number, number, number][]): StraightMeta[] {
  const up = new THREE.Vector3(0, 1, 0);
  const out: StraightMeta[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]);
    const b = new THREE.Vector3(...pts[i + 1]);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.01) continue;
    const unit = dir.clone().normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(up, unit);
    const e = new THREE.Euler().setFromQuaternion(quat);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const inset = a.clone().addScaledVector(unit, Math.min(0.55, len * 0.35));
    out.push({
      mid: [mid.x, mid.y, mid.z],
      quat,
      euler: [e.x, e.y, e.z],
      len,
      start: pts[i],
      end: pts[i + 1],
      insetStart: [inset.x, inset.y, inset.z]
    });
  }
  return out;
}

export function PipingNetwork({ lens, activity }: { lens: Lens3D; activity: number }) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const assets = usePlantStore((s) => s.assets);
  const customPipes = usePlantStore((s) => s.customPipes);
  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const isDemo = Boolean(projects.find((p) => p.id === activeProjectId)?.isDemo);
  const rMult = lens === 'flow' ? 1.1 : 1.0;

  const builtPipes = useMemo(() => {
    const dynamicRoutes: PipeRoute3D[] = customPipes
      .map((cp, idx) => {
        const from = assets.find((a) => a.id === cp.fromId);
        const to = assets.find((a) => a.id === cp.toId);
        if (!from || !to) return null;
        const [fx, fy, fz] = from.pos;
        const [tx, ty, tz] = to.pos;
        const rackY = 3.25 + (idx % 3) * 0.25;
        const rawPts: [number, number, number][] = [
          [fx, fy + Math.min(1.6, from.size[1] * 0.72), fz],
          [fx, rackY, fz],
          [tx, rackY, fz],
          [tx, rackY, tz],
          [tx, ty + Math.min(1.6, to.size[1] * 0.72), tz]
        ];
        const pts: [number, number, number][] = [];
        for (const p of rawPts) {
          const prev = pts[pts.length - 1];
          if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) > 0.12) {
            pts.push(p);
          }
        }
        if (pts.length < 2) return null;
        return {
          id: cp.id,
          kind: cp.kind,
          speed: 1.0,
          radius: 0.085,
          points: pts
        };
      })
      .filter((r): r is PipeRoute3D => r !== null);

    const baseRoutes = isDemo ? PIPES_3D : [];
    return [...baseRoutes, ...dynamicRoutes].map((pipe) => {
      const curve = createRoundedPipeCurve(pipe.points, 0.3);
      const tubeGeo = new THREE.TubeGeometry(curve, 72, pipe.radius * rMult, 16, false);
      const straights = getStraightMeta(pipe.points);
      return { pipe, tubeGeo, straights };
    });
  }, [rMult, assets, customPipes, isDemo]);

  return (
    <group>
      {builtPipes.map(({ pipe, tubeGeo, straights }) => {
        const c = pipeColors(pipe.kind, lens);
        const r = pipe.radius * rMult;

        return (
          <group key={pipe.id}>
            {/* True Continuous Smooth Swept 90° Pipe Run */}
            <mesh geometry={tubeGeo} castShadow receiveShadow>
              <meshStandardMaterial
                color={c.base}
                map={tex.steelMap}
                metalness={0.82}
                roughness={0.25}
                emissive={c.emissive}
                emissiveIntensity={c.emInt}
              />
            </mesh>

            {/* DIN-2403 Identification Rings, Flush Straight-Section Flanges & Valve Handwheels */}
            {straights.map((s, idx) => (
              <group key={idx}>
                {s.len > 1.5 && (
                  <mesh position={s.mid} quaternion={s.quat}>
                    <cylinderGeometry args={[r * 1.06, r * 1.06, 0.18, 20]} />
                    <meshStandardMaterial color={c.band} metalness={0.35} roughness={0.42} />
                  </mesh>
                )}

                {/* Start nozzle flange (caps beginning of pipe cleanly) */}
                {idx === 0 && (
                  <BoltedFlange
                    position={s.start}
                    rotation={s.euler}
                    radius={r * 1.48}
                    thickness={0.055}
                    boltCount={6}
                    color={c.flange}
                  />
                )}

                {/* End nozzle flange (caps end of pipe cleanly — no hollow open tubes!) */}
                {idx === straights.length - 1 && (
                  <BoltedFlange
                    position={s.end}
                    rotation={s.euler}
                    radius={r * 1.48}
                    thickness={0.055}
                    boltCount={6}
                    color={c.flange}
                  />
                )}

                {/* Intermediate coupling flange safely inset on straight sections (never floating on elbows!) */}
                {idx > 0 && s.len > 1.8 && (
                  <BoltedFlange
                    position={s.insetStart}
                    rotation={s.euler}
                    radius={r * 1.42}
                    thickness={0.045}
                    boltCount={6}
                    color={c.flange}
                  />
                )}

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

            {lens === 'flow' && <FlowPulses pipe={pipe} straights={straights} activeFactor={activity} />}
          </group>
        );
      })}
    </group>
  );
}

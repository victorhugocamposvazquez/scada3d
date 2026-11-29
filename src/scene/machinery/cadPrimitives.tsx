import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * Generates an authentic ASME VIII torispherical pressure vessel geometry
 * along the Y axis using LatheGeometry (smooth dished heads + weld-seam bevels).
 */
export function createAsmeVesselGeometry(
  radius: number,
  straightLength: number,
  headDepthRatio = 0.34,
  radialSegments = 36
): THREE.LatheGeometry {
  const halfL = straightLength / 2;
  const headH = radius * headDepthRatio;
  const pts: THREE.Vector2[] = [];

  // Bottom dished head (pole to seam)
  const headSteps = 10;
  for (let i = 0; i <= headSteps; i++) {
    const t = i / headSteps;
    const ang = t * (Math.PI / 2);
    const r = Math.sin(ang) * radius;
    const y = -halfL - Math.cos(ang) * headH;
    pts.push(new THREE.Vector2(r, y));
  }

  // Slight circumferential weld-seam ridge at bottom head
  pts.push(new THREE.Vector2(radius * 1.008, -halfL + 0.015));
  pts.push(new THREE.Vector2(radius, -halfL + 0.035));

  // Straight cylindrical shell
  pts.push(new THREE.Vector2(radius, halfL - 0.035));
  pts.push(new THREE.Vector2(radius * 1.008, halfL - 0.015));

  // Top dished head (seam to pole)
  for (let i = 0; i <= headSteps; i++) {
    const t = i / headSteps;
    const ang = (1 - t) * (Math.PI / 2);
    const r = Math.sin(ang) * radius;
    const y = halfL + Math.cos(ang) * headH;
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Converts a sharp orthogonal polyline into a smooth CurvePath with true
 * curved 90-degree industrial pipe elbows for TubeGeometry.
 */
export function createRoundedPipeCurve(
  points: [number, number, number][],
  cornerRadius = 0.28
): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>();
  if (points.length < 2) return path;

  const vecs = points.map((p) => new THREE.Vector3(...p));
  let currentStart = vecs[0].clone();

  for (let i = 1; i < vecs.length - 1; i++) {
    const prev = vecs[i - 1];
    const curr = vecs[i];
    const next = vecs[i + 1];

    const vIn = curr.clone().sub(prev);
    const vOut = next.clone().sub(curr);
    const lenIn = vIn.length();
    const lenOut = vOut.length();
    if (lenIn < 0.001 || lenOut < 0.001) continue;

    const r = Math.min(cornerRadius, lenIn * 0.42, lenOut * 0.42);
    const elbowStart = curr.clone().sub(vIn.normalize().multiplyScalar(r));
    const elbowEnd = curr.clone().add(vOut.normalize().multiplyScalar(r));

    if (currentStart.distanceTo(elbowStart) > 0.002) {
      path.add(new THREE.LineCurve3(currentStart, elbowStart));
    }
    path.add(new THREE.QuadraticBezierCurve3(elbowStart, curr.clone(), elbowEnd));
    currentStart = elbowEnd;
  }

  const last = vecs[vecs.length - 1];
  if (currentStart.distanceTo(last) > 0.002) {
    path.add(new THREE.LineCurve3(currentStart, last));
  }
  return path;
}

/**
 * Bolted circular industrial ANSI/DIN flange with hex bolt heads around the perimeter.
 */
export function BoltedFlange({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  radius = 0.22,
  thickness = 0.045,
  boltCount = 8,
  color = '#334155',
  boltColor = '#e2e8f0'
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
  thickness?: number;
  boltCount?: number;
  color?: string;
  boltColor?: string;
}) {
  const bolts = useMemo(() => {
    const arr: [number, number][] = [];
    const br = radius * 0.76;
    for (let i = 0; i < boltCount; i++) {
      const a = (i / boltCount) * Math.PI * 2;
      arr.push([Math.cos(a) * br, Math.sin(a) * br]);
    }
    return arr;
  }, [radius, boltCount]);

  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, thickness, 24]} />
        <meshStandardMaterial color={color} metalness={0.82} roughness={0.3} />
      </mesh>
      {bolts.map(([bx, bz], i) => (
        <mesh key={i} position={[bx, 0, bz]}>
          <cylinderGeometry args={[radius * 0.09, radius * 0.09, thickness * 1.45, 6]} />
          <meshStandardMaterial color={boltColor} metalness={0.9} roughness={0.22} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Analog industrial pressure gauge with stainless bezel, dial face, and needle.
 */
export function DialPressureGauge({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  needleAngle = 0.6
}: {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  needleAngle?: number;
}) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Brass/Stainless stem */}
      <mesh position={[0, -0.11, 0]}>
        <cylinderGeometry args={[0.014, 0.014, 0.22, 8]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
      </mesh>
      {/* Stainless bezel */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.038, 22]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
      </mesh>
      {/* White dial face */}
      <mesh position={[0, 0, 0.021]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.072, 0.072, 0.004, 22]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.05} />
      </mesh>
      {/* Needle */}
      <mesh position={[Math.sin(needleAngle) * 0.02, Math.cos(needleAngle) * 0.02, 0.025]} rotation={[0, 0, -needleAngle]}>
        <boxGeometry args={[0.008, 0.05, 0.004]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
    </group>
  );
}

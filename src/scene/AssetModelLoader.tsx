import React, { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { GlbModelConfig } from '../types/scada';

class GlbErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function LoadedGlbMesh({
  config,
  targetSize
}: {
  config: GlbModelConfig;
  targetSize: [number, number, number];
}) {
  // Enable Draco decoder support automatically for compressed Blender .glb exports!
  const { scene } = useGLTF(config.url, true);

  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat && mat.isMeshStandardMaterial) {
          mat.envMapIntensity = 1.25;
          if (!mat.map) {
            mat.metalness = Math.max(mat.metalness, 0.78);
            mat.roughness = Math.min(mat.roughness, 0.28);
            mat.color.lerp(new THREE.Color('#cfd8e3'), 0.45);
          }
        }
      }
    });

    // Auto-normalize uploaded Blender CAD model bounding box to sit cleanly on Y=0
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetMax = Math.max(targetSize[0], targetSize[1], targetSize[2]);
    const autoScale = (targetMax / maxDim) * (config.scale ?? 1);

    clone.scale.setScalar(autoScale);
    clone.position.set(
      -center.x * autoScale + (config.offset?.[0] ?? 0),
      -box.min.y * autoScale + (config.offset?.[1] ?? 0),
      -center.z * autoScale + (config.offset?.[2] ?? 0)
    );
    return clone;
  }, [scene, config.scale, config.offset, targetSize]);

  const rotY = config.rotation?.[1] ?? 0;

  return (
    <group rotation={[config.rotation?.[0] ?? 0, rotY, config.rotation?.[2] ?? 0]}>
      <primitive object={normalized} />
    </group>
  );
}

export function AssetModelLoader({
  config,
  targetSize,
  fallback
}: {
  config: GlbModelConfig | null;
  targetSize: [number, number, number];
  fallback: React.ReactNode;
}) {
  if (!config) return <>{fallback}</>;
  return (
    <GlbErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGlbMesh config={config} targetSize={targetSize} />
      </Suspense>
    </GlbErrorBoundary>
  );
}

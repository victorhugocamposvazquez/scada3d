import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { usePlantStore } from '../store/usePlantStore';
import type { ChamberAsset, CompressorAsset, CondenserAsset, VesselAsset } from '../types/scada';
import { FloatingPins3D } from './FloatingPins3D';
import { IndustrialHall } from './IndustrialHall';
import { AsmeVessel } from './machinery/AsmeVessel';
import { ColdRoom } from './machinery/ColdRoom';
import { EvapCondenser } from './machinery/EvapCondenser';
import { PipingNetwork } from './machinery/PipingNetwork';
import { ScrewCompressor } from './machinery/ScrewCompressor';

function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraTarget = usePlantStore((s) => s.cameraTarget);
  const tourActive = usePlantStore((s) => s.tourActive);

  const isTransitioning = useRef(false);
  const destPos = useRef(new THREE.Vector3(...cameraTarget.position));
  const destTgt = useRef(new THREE.Vector3(...cameraTarget.target));

  useEffect(() => {
    destPos.current.set(...cameraTarget.position);
    destTgt.current.set(...cameraTarget.target);
    isTransitioning.current = true;
  }, [cameraTarget]);

  useFrame((state, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (tourActive) {
      isTransitioning.current = false;
      const t = state.clock.elapsedTime * 0.22;
      const dist = 20.5 + Math.sin(t * 1.4) * 2.6;
      camera.position.lerp(
        new THREE.Vector3(Math.sin(t) * dist, 8.2 + Math.sin(t * 0.7) * 1.8, Math.cos(t) * dist),
        Math.min(1, delta * 2.2)
      );
      controls.target.lerp(new THREE.Vector3(0.3, 1.5, 0.3), Math.min(1, delta * 3));
      controls.update();
      return;
    }

    if (isTransitioning.current) {
      const k = Math.min(1, delta * 5.2);
      camera.position.lerp(destPos.current, k);
      controls.target.lerp(destTgt.current, k);
      controls.update();
      if (
        camera.position.distanceTo(destPos.current) < 0.08 &&
        controls.target.distanceTo(destTgt.current) < 0.08
      ) {
        isTransitioning.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={4.2}
      maxDistance={42}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}

function AlarmLighting({ nh3Ppm, cinemaNight }: { nh3Ppm: number; cinemaNight: boolean }) {
  const engineLightRef = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    if (!engineLightRef.current) return;
    if (nh3Ppm > 15) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 7.5);
      engineLightRef.current.color.setRGB(1.0, 0.16 * (1 - pulse), 0.14 * (1 - pulse));
      engineLightRef.current.intensity = 28 + pulse * 24;
    } else {
      engineLightRef.current.color.set('#dceeff');
      engineLightRef.current.intensity = cinemaNight ? 24 : 10;
    }
  });

  return (
    <>
      <ambientLight intensity={cinemaNight ? 0.24 : 0.62} color={cinemaNight ? '#8ab4e8' : '#e2e8f0'} />
      <directionalLight
        position={[11, 19, 9]}
        intensity={cinemaNight ? 1.85 : 2.6}
        color={cinemaNight ? '#d8e8ff' : '#fff7ed'}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={2}
        shadow-camera-far={48}
        shadow-bias={-0.0005}
      />
      {/* Rim cool industrial bounce */}
      <directionalLight position={[-12, 8, -10]} intensity={cinemaNight ? 0.8 : 0.65} color="#38bdf8" />
      {/* High-Bay Point Light Pools over Engine Room & Cold Storage */}
      <pointLight ref={engineLightRef} position={[-6.2, 5.2, 0.6]} distance={20} decay={1.6} />
      <pointLight
        position={[5.2, 5.4, 2.8]}
        color="#d8eeff"
        intensity={cinemaNight ? 22 : 9}
        distance={22}
        decay={1.6}
      />
      {/* Warm metallic bounce accent in engine room (matching concept render floor highlights) */}
      {cinemaNight && (
        <pointLight position={[-7.2, 2.2, 4.4]} color="#f59e0b" intensity={5.5} distance={10} decay={2} />
      )}
    </>
  );
}

function PlantWorld() {
  const assets = usePlantStore((s) => s.assets);
  const selectedId = usePlantStore((s) => s.selectedId);
  const hoveredId = usePlantStore((s) => s.hoveredId);
  const lens3d = usePlantStore((s) => s.lens3d);
  const cinemaNight = usePlantStore((s) => s.cinemaNight);
  const cutaway = usePlantStore((s) => s.cutaway);
  const showPins3d = usePlantStore((s) => s.showPins3d);
  const nh3Ppm = usePlantStore((s) => s.nh3Ppm);
  const selectAsset = usePlantStore((s) => s.selectAsset);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const compActivity = Math.max(
    0.2,
    assets
      .filter((a): a is CompressorAsset => a.type === 'compressor' && a.running)
      .reduce((acc, c) => acc + c.vfd / 140, 0)
  );

  return (
    <>
      <color attach="background" args={[cinemaNight ? '#070b12' : '#cfd7e2']} />
      <fog attach="fog" args={[cinemaNight ? '#070b12' : '#cfd7e2', 24, 62]} />

      {/* 100% OFFLINE PROCEDURAL INDUSTRIAL WAREHOUSE HDRI ENVIRONMENT */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 4.2 : 2.8}
          color="#e0f2fe"
          scale={[18, 2.2, 1]}
          position={[0, 10, -4]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 3.8 : 2.5}
          color="#f0f9ff"
          scale={[18, 2.2, 1]}
          position={[0, 10, 4]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 1.8 : 3.2}
          color="#60a5fa"
          scale={[24, 4, 1]}
          position={[0, 6, -14]}
        />
        <Lightformer
          form="ring"
          intensity={cinemaNight ? 2.2 : 1.0}
          color="#f59e0b"
          scale={6}
          position={[-14, 4, 6]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </Environment>

      <AlarmLighting nh3Ppm={nh3Ppm} cinemaNight={cinemaNight} />
      <IndustrialHall cinemaNight={cinemaNight} />

      {assets.map((asset) => {
        const isSel = asset.id === selectedId;
        const isHov = asset.id === hoveredId;
        const onSelect = () => selectAsset(asset.id, false, true);
        const onHover = (v: boolean) => setHoveredId(v ? asset.id : null);

        if (asset.type === 'compressor') {
          return (
            <ScrewCompressor
              key={asset.id}
              asset={asset as CompressorAsset}
              lens={lens3d}
              isSelected={isSel}
              isHovered={isHov}
              nh3Leak={nh3Ppm > 15}
              onSelect={onSelect}
              onHover={onHover}
            />
          );
        }
        if (asset.type === 'vessel') {
          return (
            <AsmeVessel
              key={asset.id}
              asset={asset as VesselAsset}
              lens={lens3d}
              isSelected={isSel}
              isHovered={isHov}
              onSelect={onSelect}
              onHover={onHover}
            />
          );
        }
        if (asset.type === 'condenser') {
          return (
            <EvapCondenser
              key={asset.id}
              asset={asset as CondenserAsset}
              lens={lens3d}
              isSelected={isSel}
              isHovered={isHov}
              onSelect={onSelect}
              onHover={onHover}
            />
          );
        }
        return (
          <ColdRoom
            key={asset.id}
            asset={asset as ChamberAsset}
            lens={lens3d}
            cutaway={cutaway}
            cinemaNight={cinemaNight}
            isSelected={isSel}
            isHovered={isHov}
            onSelect={onSelect}
            onHover={onHover}
          />
        );
      })}

      <PipingNetwork lens={lens3d} activity={compActivity} />

      {showPins3d && (
        <FloatingPins3D
          assets={assets}
          selectedId={selectedId}
          onSelect={(id) => selectAsset(id, false, true)}
        />
      )}

      <CameraRig />

      {/* Cinema Optical Bloom + Subtle Lens Vignette */}
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.08}
          intensity={cinemaNight ? 0.62 : 0.25}
          radius={0.68}
        />
        <Vignette eskil={false} offset={0.22} darkness={cinemaNight ? 0.45 : 0.2} />
      </EffectComposer>
    </>
  );
}

export function PlantScene3D() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="relative w-full h-full">
      <Canvas
        shadows
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [-12.5, 10.6, 17.8], fov: 38, near: 0.25, far: 140 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08
        }}
      >
        <PlantWorld />
      </Canvas>
    </div>
  );
}

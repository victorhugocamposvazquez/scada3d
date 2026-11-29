import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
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
      const t = state.clock.elapsedTime * 0.2;
      const dist = 16.5 + Math.sin(t * 1.3) * 2.2;
      camera.position.lerp(
        new THREE.Vector3(Math.sin(t) * dist, 5.2 + Math.sin(t * 0.7) * 1.4, Math.cos(t) * dist),
        Math.min(1, delta * 2.2)
      );
      controls.target.lerp(new THREE.Vector3(0.4, 1.5, 0.2), Math.min(1, delta * 3));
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
      minDistance={3.8}
      maxDistance={36}
      maxPolarAngle={Math.PI / 2 - 0.03}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}

function ArchitecturalLighting({ nh3Ppm, cinemaNight }: { nh3Ppm: number; cinemaNight: boolean }) {
  const alarmLightRef = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    if (!alarmLightRef.current) return;
    if (nh3Ppm > 15) {
      const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 7.5);
      alarmLightRef.current.intensity = 18 + pulse * 26;
    } else {
      alarmLightRef.current.intensity = 0;
    }
  });

  return (
    <>
      {/* Balanced architectural sky/ground bounce — prevents crushed black metals */}
      <hemisphereLight
        args={[cinemaNight ? '#9db8d8' : '#f1f5f9', cinemaNight ? '#242c37' : '#64748b', cinemaNight ? 0.85 : 1.05]}
      />

      {/* Primary Key Shadow Light (2048px PCF Soft Shadow Map with normalBias for zero artifacts) */}
      <directionalLight
        position={[12, 18, 11]}
        intensity={cinemaNight ? 1.95 : 2.55}
        color={cinemaNight ? '#e6f0ff' : '#fff8ee'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={2}
        shadow-camera-far={48}
        shadow-bias={-0.00015}
        shadow-normalBias={0.04}
      />

      {/* Soft Cool Architectural Fill Light from opposite side */}
      <directionalLight
        position={[-14, 9, 8]}
        intensity={cinemaNight ? 0.72 : 0.65}
        color={cinemaNight ? '#a5c8f0' : '#dbeafe'}
      />

      {/* Subtle Warm Industrial Rim from rear-left */}
      <directionalLight
        position={[-10, 7, -12]}
        intensity={cinemaNight ? 0.55 : 0.45}
        color="#fcd9a8"
      />

      {/* Dedicated NH3 Emergency Strobe (strictly 0 when nominal, zero stray floor dots!) */}
      <pointLight
        ref={alarmLightRef}
        position={[-7.5, 4.6, 2.0]}
        color="#ef4444"
        intensity={0}
        distance={18}
        decay={1.8}
      />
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

  const bgColor = cinemaNight ? '#0f151f' : '#d2dae4';

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, 26, 60]} />

      {/* COMPLETE 360° INDUSTRIAL STUDIO HDRI DOME (Zero black-void metal reflections!) */}
      <Environment resolution={512} frames={1} environmentIntensity={cinemaNight ? 0.92 : 1.0}>
        {/* Full ambient enclosing warehouse dome so stainless steel reflects rich mid-tones instead of black */}
        <mesh scale={100}>
          <sphereGeometry args={[1, 24, 16]} />
          <meshBasicMaterial
            color={cinemaNight ? '#263244' : '#cbd5e1'}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Warm industrial concrete ground bounce hemisphere */}
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 0.9 : 1.2}
          color={cinemaNight ? '#374151' : '#94a3b8'}
          scale={[60, 60, 1]}
          position={[0, -12, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        />

        {/* Soft overhead High-Bay linear LED ceiling rows */}
        {[-6, 0, 6].map((z) => (
          <Lightformer
            key={z}
            form="rect"
            intensity={cinemaNight ? 3.2 : 2.2}
            color="#f0f7ff"
            scale={[24, 1.8, 1]}
            position={[0, 14, z]}
            rotation={[Math.PI / 2, 0, 0]}
          />
        ))}

        {/* Soft cool industrial window fill on back & right */}
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 1.5 : 2.6}
          color="#93c5fd"
          scale={[28, 6, 1]}
          position={[0, 7, -18]}
        />
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 1.1 : 1.6}
          color="#cbd5e1"
          scale={[22, 8, 1]}
          position={[20, 6, 4]}
          rotation={[0, -Math.PI / 2, 0]}
        />

        {/* Subtle warm industrial sodium accent on engine-room side (gives brushed steel rich contrast) */}
        <Lightformer
          form="rect"
          intensity={cinemaNight ? 1.4 : 0.8}
          color="#fde68a"
          scale={[12, 4, 1]}
          position={[-18, 5, 8]}
          rotation={[0, Math.PI / 2, 0]}
        />
      </Environment>

      <ArchitecturalLighting nh3Ppm={nh3Ppm} cinemaNight={cinemaNight} />
      <IndustrialHall cinemaNight={cinemaNight} />

      {/* Grounded Baked Contact Ambient Occlusion under all machinery plinths */}
      <ContactShadows
        position={[0, 0.008, 0]}
        opacity={cinemaNight ? 0.65 : 0.42}
        scale={32}
        blur={2.0}
        far={5.5}
        resolution={512}
        frames={1}
        color="#05080f"
      />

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

      {/* Clean Subtle Cinema Bloom (only true emissive LEDs/HMIs/sight-glasses glow!) */}
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.32}
          intensity={cinemaNight ? 0.4 : 0.18}
          radius={0.55}
        />
        <Vignette eskil={false} offset={0.26} darkness={cinemaNight ? 0.34 : 0.16} />
      </EffectComposer>
    </>
  );
}

export function PlantScene3D() {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  return (
    <div className="relative w-full h-full">
      <Canvas
        shadows="percentage"
        dpr={isMobile ? [1, 1.5] : [1, 2]}
        camera={{ position: [-10.8, 6.2, 13.8], fov: 36, near: 0.25, far: 120 }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06
        }}
      >
        <PlantWorld />
      </Canvas>
    </div>
  );
}

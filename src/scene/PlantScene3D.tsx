import { Suspense, useEffect, useRef, useState } from 'react';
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

function CameraRig({ navMode }: { navMode: 'orbit' | 'pan' }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraTarget = usePlantStore((s) => s.cameraTarget);
  const tourActive = usePlantStore((s) => s.tourActive);

  const isTransitioning = useRef(false);
  const destPos = useRef(new THREE.Vector3(...cameraTarget.position));
  const destTgt = useRef(new THREE.Vector3(...cameraTarget.target));
  const keysPressed = useRef<Set<string>>(new Set());

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) {
        keysPressed.current.add(e.code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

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

    if (keysPressed.current.size > 0) {
      isTransitioning.current = false;
      const speed = 11 * delta;
      const forward = new THREE.Vector3();
      camera.getWorldDirection(forward);
      forward.y = 0;
      forward.normalize();
      const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

      const move = new THREE.Vector3();
      if (keysPressed.current.has('ArrowLeft') || keysPressed.current.has('KeyA')) move.addScaledVector(right, -speed);
      if (keysPressed.current.has('ArrowRight') || keysPressed.current.has('KeyD')) move.addScaledVector(right, speed);
      if (keysPressed.current.has('ArrowUp') || keysPressed.current.has('KeyW')) move.addScaledVector(forward, speed);
      if (keysPressed.current.has('ArrowDown') || keysPressed.current.has('KeyS')) move.addScaledVector(forward, -speed);

      if (move.lengthSq() > 0) {
        camera.position.add(move);
        controls.target.add(move);
        controls.update();
      }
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
      dampingFactor={0.08}
      screenSpacePanning
      zoomSpeed={0.42}
      rotateSpeed={0.7}
      panSpeed={1.0}
      minDistance={3.6}
      maxDistance={36}
      maxPolarAngle={Math.PI / 2 - 0.03}
      mouseButtons={{
        LEFT: navMode === 'pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: navMode === 'pan' ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN
      }}
      touches={{
        ONE: navMode === 'pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_ROTATE
      }}
      onStart={() => {
        isTransitioning.current = false;
      }}
    />
  );
}

function ProceduralHdriFallback({ cinemaNight }: { cinemaNight: boolean }) {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={cinemaNight ? 0.85 : 1.0}>
      <mesh scale={100}>
        <sphereGeometry args={[1, 20, 12]} />
        <meshBasicMaterial color={cinemaNight ? '#242c38' : '#cbd5e1'} side={THREE.BackSide} />
      </mesh>
      <Lightformer
        form="rect"
        intensity={2.8}
        color="#f0f7ff"
        scale={[24, 3, 1]}
        position={[0, 14, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      />
    </Environment>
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
      <hemisphereLight
        args={[cinemaNight ? '#9db4cc' : '#f1f5f9', cinemaNight ? '#232830' : '#64748b', cinemaNight ? 0.55 : 0.85]}
      />

      {/* Tightly-fitted Primary Key Shadow Light (only machinery & plinths cast crisp local shadows!) */}
      <directionalLight
        position={[9, 17, 11]}
        intensity={cinemaNight ? 1.55 : 2.1}
        color={cinemaNight ? '#e8f1ff' : '#fff8ee'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-15}
        shadow-camera-right={15}
        shadow-camera-top={13}
        shadow-camera-bottom={-13}
        shadow-camera-near={2}
        shadow-camera-far={44}
        shadow-bias={-0.00015}
        shadow-normalBias={0.05}
      />

      {/* Subtle Cool Fill Light from opposite angle */}
      <directionalLight
        position={[-12, 8, 9]}
        intensity={cinemaNight ? 0.45 : 0.5}
        color="#bcd4ee"
      />

      {/* Dedicated NH3 Emergency Strobe (strictly 0 when nominal) */}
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

function PlantWorld({ navMode }: { navMode: 'orbit' | 'pan' }) {
  const assets = usePlantStore((s) => s.assets);
  const selectedId = usePlantStore((s) => s.selectedId);
  const hoveredId = usePlantStore((s) => s.hoveredId);
  const lens3d = usePlantStore((s) => s.lens3d);
  const cinemaNight = usePlantStore((s) => s.cinemaNight);
  const cutaway = usePlantStore((s) => s.cutaway);
  const showPins3d = usePlantStore((s) => s.showPins3d);
  const nh3Ppm = usePlantStore((s) => s.nh3Ppm);
  const selectAsset = usePlantStore((s) => s.selectAsset);
  const focusAssetIn3D = usePlantStore((s) => s.focusAssetIn3D);
  const setHoveredId = usePlantStore((s) => s.setHoveredId);

  const compActivity = Math.max(
    0.2,
    assets
      .filter((a): a is CompressorAsset => a.type === 'compressor' && a.running)
      .reduce((acc, c) => acc + c.vfd / 140, 0)
  );

  const bgColor = cinemaNight ? '#0e131b' : '#d2dae4';

  return (
    <>
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, 26, 62]} />

      {/* REAL PHOTOGRAPHIC CC0 INDUSTRIAL WAREHOUSE HDRI (local offline /hdri/industrial_warehouse.hdr!) */}
      <Suspense fallback={<ProceduralHdriFallback cinemaNight={cinemaNight} />}>
        <Environment
          files="/hdri/industrial_warehouse.hdr"
          environmentIntensity={cinemaNight ? 0.68 : 1.18}
        />
      </Suspense>

      <ArchitecturalLighting nh3Ppm={nh3Ppm} cinemaNight={cinemaNight} />
      <IndustrialHall cinemaNight={cinemaNight} />

      {/* Grounded Soft Ambient Occlusion right underneath equipment plinths */}
      <ContactShadows
        position={[0, 0.006, 0]}
        opacity={cinemaNight ? 0.58 : 0.38}
        scale={30}
        blur={2.4}
        far={4.2}
        resolution={512}
        frames={1}
        color="#05070c"
      />

      {assets.map((asset) => {
        const isSel = asset.id === selectedId;
        const isHov = asset.id === hoveredId;
        const onSelect = () => selectAsset(asset.id, false, true);
        const onHover = (v: boolean) => setHoveredId(v ? asset.id : null);
        const onDblClick = (e: { stopPropagation: () => void }) => {
          e.stopPropagation();
          focusAssetIn3D(asset.id);
        };

        if (asset.type === 'compressor') {
          return (
            <group key={asset.id} onDoubleClick={onDblClick}>
              <ScrewCompressor
                asset={asset as CompressorAsset}
                lens={lens3d}
                isSelected={isSel}
                isHovered={isHov}
                nh3Leak={nh3Ppm > 15}
                onSelect={onSelect}
                onHover={onHover}
              />
            </group>
          );
        }
        if (asset.type === 'vessel') {
          return (
            <group key={asset.id} onDoubleClick={onDblClick}>
              <AsmeVessel
                asset={asset as VesselAsset}
                lens={lens3d}
                isSelected={isSel}
                isHovered={isHov}
                onSelect={onSelect}
                onHover={onHover}
              />
            </group>
          );
        }
        if (asset.type === 'condenser') {
          return (
            <group key={asset.id} onDoubleClick={onDblClick}>
              <EvapCondenser
                asset={asset as CondenserAsset}
                lens={lens3d}
                isSelected={isSel}
                isHovered={isHov}
                onSelect={onSelect}
                onHover={onHover}
              />
            </group>
          );
        }
        return (
          <group key={asset.id} onDoubleClick={onDblClick}>
            <ColdRoom
              asset={asset as ChamberAsset}
              lens={lens3d}
              cutaway={cutaway}
              cinemaNight={cinemaNight}
              isSelected={isSel}
              isHovered={isHov}
              onSelect={onSelect}
              onHover={onHover}
            />
          </group>
        );
      })}

      <PipingNetwork lens={lens3d} activity={compActivity} />

      {showPins3d && (
        <FloatingPins3D
          assets={assets}
          selectedId={selectedId}
          onSelect={(id) => selectAsset(id, false, true)}
          onFocus={(id) => focusAssetIn3D(id)}
        />
      )}

      <CameraRig navMode={navMode} />

      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={1.35}
          intensity={cinemaNight ? 0.36 : 0.16}
          radius={0.55}
        />
        <Vignette eskil={false} offset={0.28} darkness={cinemaNight ? 0.3 : 0.14} />
      </EffectComposer>
    </>
  );
}

export function PlantScene3D({ hideHud = false }: { hideHud?: boolean } = {}) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const [navMode, setNavMode] = useState<'orbit' | 'pan'>('orbit');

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
          toneMappingExposure: 1.04
        }}
      >
        <PlantWorld navMode={navMode} />
      </Canvas>

      {/* Trackpad-friendly Orbit / Pan toggle + keyboard hint */}
      {!hideHud && (
        <div className="pointer-events-auto absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-lg border border-slate-700/70 bg-slate-950/80 px-1.5 py-1 text-[11px] text-slate-300 backdrop-blur-md shadow-lg">
          <button
            type="button"
            onClick={() => setNavMode('orbit')}
            className={`rounded px-2 py-0.5 font-medium transition ${
              navMode === 'orbit'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
            title="Arrastrar para rotar (Shift+arrastrar para mover)"
          >
            ↻ Rotar
          </button>
          <button
            type="button"
            onClick={() => setNavMode('pan')}
            className={`rounded px-2 py-0.5 font-medium transition ${
              navMode === 'pan'
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
            title="Arrastrar para desplazar izquierda/derecha/arriba/abajo"
          >
            ✥ Mover
          </button>
          <span className="hidden md:inline pl-1 pr-1 text-[10px] text-slate-500">
            ←↑↓→ / Shift
          </span>
        </div>
      )}
    </div>
  );
}

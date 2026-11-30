import { useEffect, useRef, useState } from 'react';
import { BookOpen, Flame, Layers, Maximize2, Moon, ShieldCheck, Sun, ZoomIn, ZoomOut } from 'lucide-react';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { usePlantStore } from '../store/usePlantStore';
import type {
  ChamberAsset,
  CompressorAsset,
  CondenserAsset,
  PlantAsset,
  VesselAsset
} from '../types/scada';
import { Scada2DTrendStrip } from './Scada2DTrendStrip';

interface HitBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const WORLD_W = 1440;
const WORLD_H = 800;

type ZonePreset = 'fit' | 'machines' | 'vessels' | 'condensers' | 'chambers';

export function Scada2DCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const camRef = useRef({ x: 0, y: 0, scale: 1, tx: 0, ty: 0, tScale: 1, initialized: false });
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const pinchRef = useRef({ active: false, dist: 0, startScale: 1, midX: 0, midY: 0 });
  const hoverIdRef = useRef<string | null>(null);

  const [zoomPct, setZoomPct] = useState(100);

  const selectAsset = usePlantStore((s) => s.selectAsset);
  const selectedId = usePlantStore((s) => s.selectedId);
  const assets = usePlantStore((s) => s.assets);
  const pidLayer = usePlantStore((s) => s.pidLayer);
  const setPidLayer = usePlantStore((s) => s.setPidLayer);
  const pidShowTags = usePlantStore((s) => s.pidShowTags);
  const pidShowFlow = usePlantStore((s) => s.pidShowFlow);
  const pidLight = usePlantStore((s) => s.pidLight);
  const togglePidTags = usePlantStore((s) => s.togglePidTags);
  const togglePidFlow = usePlantStore((s) => s.togglePidFlow);
  const togglePidLight = usePlantStore((s) => s.togglePidLight);
  const setEngineeringGuideKey = usePlantStore((s) => s.setEngineeringGuideKey);

  const selectedAsset = assets.find((a) => a.id === selectedId);

  const fitView = (zone: ZonePreset = 'fit') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(200, rect.width);
    const h = Math.max(200, rect.height);

    const zones: Record<ZonePreset, { x: number; y: number; w: number; h: number }> = {
      fit: { x: 0, y: 0, w: WORLD_W, h: WORLD_H },
      machines: { x: 40, y: 70, w: 460, h: 680 },
      vessels: { x: 480, y: 170, w: 380, h: 520 },
      condensers: { x: 760, y: 30, w: 660, h: 310 },
      chambers: { x: 780, y: 330, w: 650, h: 460 }
    };

    const box = zones[zone];
    const pad = 20;
    const s = Math.min((w - pad * 2) / box.w, (h - pad * 2) / box.h);
    const clamped = Math.max(0.45, Math.min(2.6, s));
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;

    camRef.current.tScale = clamped;
    camRef.current.tx = w / 2 - cx * clamped;
    camRef.current.ty = h / 2 - cy * clamped;
    if (!camRef.current.initialized) {
      camRef.current.scale = clamped;
      camRef.current.x = camRef.current.tx;
      camRef.current.y = camRef.current.ty;
      camRef.current.initialized = true;
    }
    setZoomPct(Math.round(clamped * 100));
  };

  const zoomBy = (factor: number, clientX?: number, clientY?: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX !== undefined ? clientX - rect.left : rect.width / 2;
    const py = clientY !== undefined ? clientY - rect.top : rect.height / 2;

    const c = camRef.current;
    const next = Math.max(0.42, Math.min(2.8, c.tScale * factor));
    const wx = (px - c.tx) / c.tScale;
    const wy = (py - c.ty) / c.tScale;
    c.tScale = next;
    c.tx = px - wx * next;
    c.ty = py - wy * next;
    setZoomPct(Math.round(next * 100));
  };

  useEffect(() => {
    fitView('fit');
    const onResize = () => {
      if (camRef.current.tScale < 0.95) fitView('fit');
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawPipe = (
      pts: [number, number][],
      baseCol: string,
      hiCol: string,
      width: number,
      flowSpeed: number,
      time: number,
      showFlow: boolean,
      lodDetail: boolean,
      traceMode: 'normal' | 'highlight' | 'dim' = 'normal',
      callout?: { fluid: string; metric: string; color: string }
    ) => {
      ctx.save();
      if (traceMode === 'dim') ctx.globalAlpha = 0.24;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);

      // Drop shadow for 2.5D pipe depth
      ctx.strokeStyle = 'rgba(0,0,0,0.68)';
      ctx.lineWidth = width + 4.5;
      ctx.stroke();

      // Circuit Trace neon halo when highlighted
      if (traceMode === 'highlight') {
        ctx.shadowColor = hiCol;
        ctx.shadowBlur = 14;
      }

      // Main metallic sleeve
      ctx.strokeStyle = baseCol;
      ctx.lineWidth = traceMode === 'highlight' ? width + 1.5 : width;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Specular metallic highlight ridge
      ctx.strokeStyle = hiCol;
      ctx.lineWidth = Math.max(1.8, width * 0.3);
      ctx.stroke();

      // Aluminum insulation jacket seams along straight pipe segments
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = pts[i][0];
        const ay = pts[i][1];
        const bx = pts[i + 1][0];
        const by = pts[i + 1][1];
        const segLen = Math.hypot(bx - ax, by - ay);
        if (segLen > 120) {
          const steps = Math.floor(segLen / 110);
          const nx = -(by - ay) / segLen;
          const ny = (bx - ax) / segLen;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          ctx.lineWidth = 1.6;
          for (let s = 1; s <= steps; s++) {
            const f = s / (steps + 1);
            const sx = ax + (bx - ax) * f;
            const sy = ay + (by - ay) * f;
            ctx.beginPath();
            ctx.moveTo(sx - nx * (width * 0.52), sy - ny * (width * 0.52));
            ctx.lineTo(sx + nx * (width * 0.52), sy + ny * (width * 0.52));
            ctx.stroke();
          }
        }
      }

      // Flange collars at corners when zoomed in (LOD)
      if (lodDetail) {
        for (let i = 1; i < pts.length - 1; i++) {
          ctx.beginPath();
          ctx.arc(pts[i][0], pts[i][1], width * 0.65, 0, Math.PI * 2);
          ctx.fillStyle = '#334155';
          ctx.fill();
          ctx.strokeStyle = 'rgba(226,232,240,0.5)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }

      // Animated directional flow chevrons
      if (showFlow && flowSpeed > 0) {
        let tot = 0;
        const lens: number[] = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          lens.push(l);
          tot += l;
        }
        const n = Math.max(2, Math.floor(tot / 95));
        for (let k = 0; k < n; k++) {
          let d = ((time * flowSpeed * 48 + (k / n) * tot) % tot + tot) % tot;
          for (let i = 0; i < lens.length; i++) {
            if (d <= lens[i] || i === lens.length - 1) {
              const f = d / (lens[i] || 1);
              const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
              const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
              const ang = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]);
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(ang);
              ctx.beginPath();
              ctx.moveTo(6.5, 0);
              ctx.lineTo(-4.5, -4);
              ctx.lineTo(-2, 0);
              ctx.lineTo(-4.5, 4);
              ctx.closePath();
              ctx.fillStyle = 'rgba(255,255,255,0.95)';
              ctx.fill();
              ctx.restore();
              break;
            }
            d -= lens[i];
          }
        }
      }

      // Clean Fluid Label Badge (always readable on headers, expanded with live metric on LOD zoom)
      if (callout && pts.length >= 2) {
        const mx = (pts[0][0] + pts[1][0]) * 0.5;
        const my = (pts[0][1] + pts[1][1]) * 0.5 - 15;
        const txt = lodDetail ? `${callout.fluid} · ${callout.metric}` : callout.fluid;
        ctx.font = '700 9.5px ui-monospace, monospace';
        const tw = ctx.measureText(txt).width + 14;
        ctx.fillStyle = 'rgba(7, 12, 21, 0.92)';
        ctx.beginPath();
        ctx.roundRect(mx - tw / 2, my - 9, tw, 18, 5);
        ctx.fill();
        ctx.strokeStyle = callout.color;
        ctx.lineWidth = traceMode === 'highlight' ? 1.5 : 1;
        ctx.stroke();
        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'center';
        ctx.fillText(txt, mx, my + 3.2);
      }

      ctx.restore();
    };

    const drawPrecisionGauge = (
      x: number,
      y: number,
      val: number,
      min: number,
      max: number,
      warnAt: number,
      unit: string,
      isa101: boolean
    ) => {
      const r = 18;
      ctx.save();
      // Stainless steel bezel
      const bz = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      bz.addColorStop(0, '#94a3b8');
      bz.addColorStop(0.5, '#e2e8f0');
      bz.addColorStop(1, '#334155');
      ctx.beginPath();
      ctx.arc(x, y, r + 3, 0, Math.PI * 2);
      ctx.fillStyle = bz;
      ctx.fill();

      // Dark precision dial face
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#09101a';
      ctx.fill();

      // Safe / Warning colored arc band
      const startAng = Math.PI * 0.78;
      const sweep = Math.PI * 1.44;
      const warnFrac = Math.max(0, Math.min(1, (warnAt - min) / (max - min)));
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, r - 3.5, startAng, startAng + sweep * warnFrac);
      ctx.strokeStyle = isa101 ? '#475569' : '#22c55e';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, r - 3.5, startAng + sweep * warnFrac, startAng + sweep);
      ctx.strokeStyle = val >= warnAt ? '#ef4444' : '#f59e0b';
      ctx.stroke();

      // Needle
      const frac = Math.max(0, Math.min(1, (val - min) / (max - min)));
      const ang = startAng + frac * sweep;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * (r - 5), y + Math.sin(ang) * (r - 5));
      ctx.strokeStyle = val >= warnAt ? '#ef4444' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e2e8f0';
      ctx.fill();

      ctx.fillStyle = val >= warnAt ? '#fca5a5' : '#e2e8f0';
      ctx.font = '700 8.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${val.toFixed(1)}${unit}`, x, y + 11.5);
      ctx.restore();
    };

    const drawMotorizedValve = (x: number, y: number, pct: number, active: boolean, lod: boolean) => {
      ctx.save();
      ctx.fillStyle = active ? '#0ea5e9' : '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      // Bowtie valve body
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 7);
      ctx.lineTo(x + 10, y + 7);
      ctx.lineTo(x + 10, y - 7);
      ctx.lineTo(x - 10, y + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Actuator head
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(x - 1.5, y - 15, 3, 12);
      ctx.beginPath();
      ctx.roundRect(x - 7, y - 22, 14, 8, 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.strokeStyle = active ? '#38bdf8' : '#64748b';
      ctx.stroke();

      if (lod) {
        ctx.font = '600 9px ui-monospace, monospace';
        ctx.fillStyle = '#93c5fd';
        ctx.textAlign = 'center';
        ctx.fillText(`${pct}%`, x, y - 26);
      }
      ctx.restore();
    };

    const drawCompressor25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: CompressorAsset,
      sel: boolean,
      hov: boolean,
      t: number,
      layer: 'realistic' | 'isa101' | 'thermal',
      lod: boolean
    ) => {
      ctx.save();
      const isAlarm = a.status !== 'ok';
      const isaCalm = layer === 'isa101' && !isAlarm;

      // Zone Glow & Selection Frame
      if (sel || hov || isAlarm) {
        ctx.strokeStyle =
          a.status === 'error' ? '#ef4444' : a.status === 'warn' ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = sel ? 2.6 : 1.8;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = sel || isAlarm ? 16 : 6;
        ctx.beginPath();
        ctx.roundRect(x - 8, y - 26, w + 16, h + 38, 12);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Equipment Dark Card Backdrop
      ctx.fillStyle = 'rgba(13, 20, 32, 0.72)';
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 24, w + 12, h + 34, 10);
      ctx.fill();

      // Concrete Plinth + Deep Blue Structural Skid
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + h - 18, w - 4, 14, 3);
      ctx.fill();
      ctx.fillStyle = isaCalm ? '#334155' : a.id === 'COMP-03' ? '#155e75' : '#1e3a5f';
      ctx.beginPath();
      ctx.roundRect(x + 6, y + h - 24, w - 12, 9, 2);
      ctx.fill();

      // Finned Cast-Iron Electric Motor (Left)
      const mX = x + 10;
      const mY = y + 18;
      const mW = w * 0.36;
      const mH = h - 46;
      const mg = ctx.createLinearGradient(mX, mY, mX, mY + mH);
      if (layer === 'thermal') {
        mg.addColorStop(0, '#f97316');
        mg.addColorStop(0.5, '#ef4444');
        mg.addColorStop(1, '#7c2d12');
      } else if (isaCalm) {
        mg.addColorStop(0, '#475569');
        mg.addColorStop(0.4, '#64748b');
        mg.addColorStop(1, '#1e293b');
      } else {
        mg.addColorStop(0, a.id === 'COMP-03' ? '#0891b2' : '#1d4ed8');
        mg.addColorStop(0.32, a.id === 'COMP-03' ? '#38bdf8' : '#3b82f6');
        mg.addColorStop(1, '#0f172a');
      }
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.roundRect(mX, mY, mW, mH, 7);
      ctx.fill();

      // Crisp 2.5D Cooling Fins on Motor
      ctx.strokeStyle = 'rgba(8, 15, 28, 0.52)';
      ctx.lineWidth = 2;
      for (let fy = mY + 7; fy < mY + mH - 5; fy += 6.5) {
        ctx.beginPath();
        ctx.moveTo(mX + 6, fy);
        ctx.lineTo(mX + mW - 6, fy);
        ctx.stroke();
      }
      // Yellow Coupling Guard
      ctx.fillStyle = isaCalm ? '#64748b' : '#eab308';
      ctx.fillRect(mX + mW + 1, mY + mH * 0.3, 10, mH * 0.4);

      // Twin-Screw Compressor Block (Center-Right)
      const sX = mX + mW + 12;
      const sY = y + 12;
      const sW = w * 0.39;
      const sH = h - 42;
      const sg = ctx.createLinearGradient(sX, sY, sX, sY + sH);
      sg.addColorStop(0, '#cbd5e1');
      sg.addColorStop(0.38, '#f8fafc');
      sg.addColorStop(0.75, '#64748b');
      sg.addColorStop(1, '#1e293b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(sX, sY, sW, sH, 9);
      ctx.fill();

      // Brushed Stainless Horizontal Oil Separator Underneath/Front
      const oY = y + h - 38;
      const og = ctx.createLinearGradient(sX, oY, sX, oY + 18);
      og.addColorStop(0, '#64748b');
      og.addColorStop(0.4, '#f1f5f9');
      og.addColorStop(1, '#334155');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.roundRect(sX - 8, oY, sW + 14, 16, 8);
      ctx.fill();

      // Animated Twin-Screw Rotor + VFD Load Arc
      const rCx = sX + sW * 0.5;
      const rCy = sY + sH * 0.42;
      const rRad = 15;
      ctx.beginPath();
      ctx.arc(rCx, rCy, rRad + 3, 0, Math.PI * 2);
      ctx.fillStyle = '#09101a';
      ctx.fill();

      // Circular VFD Load Ring
      ctx.beginPath();
      ctx.arc(rCx, rCy, rRad + 1, -Math.PI / 2, -Math.PI / 2 + (a.vfd / 100) * Math.PI * 2);
      ctx.strokeStyle = a.status === 'error' ? '#ef4444' : a.running ? '#38bdf8' : '#475569';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      const rot = a.running ? t * (a.vfd / 11) : 0;
      for (let b = 0; b < 4; b++) {
        const ang = rot + (b * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(rCx, rCy);
        ctx.lineTo(rCx + Math.cos(ang) * 11, rCy + Math.sin(ang) * 11);
        ctx.strokeStyle = a.running ? '#e0f2fe' : '#64748b';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      // Mini PLC Cabinet Box on Far Right
      const pX = x + w - 26;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(pX, y + 18, 20, h - 46, 3);
      ctx.fill();
      ctx.fillStyle = a.status === 'error' ? '#ef4444' : '#0284c7';
      ctx.fillRect(pX + 3, y + 23, 14, 12);

      // Top Header Strip (ID + Live VFD & kW)
      const dotCol =
        a.status === 'error' ? '#ef4444' : a.status === 'warn' ? '#f59e0b' : a.running ? '#22c55e' : '#64748b';
      ctx.beginPath();
      ctx.arc(x + 6, y - 11, 4, 0, Math.PI * 2);
      ctx.fillStyle = dotCol;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${a.id} · ${a.tag}`, x + 15, y - 7);

      ctx.fillStyle = a.status === 'error' ? '#fca5a5' : a.running ? '#38bdf8' : '#94a3b8';
      ctx.font = '700 11.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(a.running ? `${Math.round(a.vfd)}% · ${a.powerKw.toFixed(0)} kW` : 'PARADO', x + w - 2, y - 7);

      // Extra LOD Micro-Telemetry when zoomed in
      if (lod) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `Desc: ${a.dischargeTemp.toFixed(0)}°C  ·  Aceite: ${a.oilTemp.toFixed(0)}°C  ·  Asp: ${a.suctionBar.toFixed(2)}b`,
          x + 4,
          y + h + 4
        );
      }
      ctx.restore();
    };

    const drawVessel25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: VesselAsset,
      sel: boolean,
      hov: boolean,
      t: number,
      layer: 'realistic' | 'isa101' | 'thermal',
      lod: boolean
    ) => {
      ctx.save();
      const isLow = a.id === 'SEP-01';
      const isAlarm = a.status !== 'ok';
      const isaCalm = layer === 'isa101' && !isAlarm;

      if (sel || hov || isAlarm) {
        ctx.strokeStyle = isAlarm ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = sel ? 2.6 : 1.8;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(x - 10, y - 26, w + 20, h + 52, 22);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Stainless ASME Cylinder Body
      const vg = ctx.createLinearGradient(x, y, x + w, y);
      vg.addColorStop(0, '#334155');
      vg.addColorStop(0.28, '#cbd5e1');
      vg.addColorStop(0.48, '#f8fafc');
      vg.addColorStop(0.75, '#64748b');
      vg.addColorStop(1, '#1e293b');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, w * 0.46);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Cutaway Sight-Glass Window
      const wx = x + w * 0.2;
      const wy = y + h * 0.16;
      const ww = w * 0.6;
      const wh = h * 0.68;
      ctx.fillStyle = '#060c16';
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 12);
      ctx.fill();

      // Glowing Sloshing Liquid Column
      const lh = Math.max(12, (a.levelPct / 100) * (wh - 6));
      const ly = wy + wh - 3 - lh;
      const lg = ctx.createLinearGradient(wx, ly, wx, wy + wh);
      if (isaCalm) {
        lg.addColorStop(0, '#64748b');
        lg.addColorStop(1, '#334155');
      } else if (isLow) {
        lg.addColorStop(0, '#67e8f9');
        lg.addColorStop(0.45, '#0ea5e9');
        lg.addColorStop(1, '#0369a1');
      } else {
        lg.addColorStop(0, '#fde047');
        lg.addColorStop(0.45, '#f59e0b');
        lg.addColorStop(1, '#b45309');
      }
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(wx + 2, wy + 2, ww - 4, wh - 4, 10);
      ctx.clip();

      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh);
      ctx.lineTo(wx, ly + Math.sin(t * 2.3) * 3);
      ctx.quadraticCurveTo(wx + ww * 0.5, ly - Math.sin(t * 2.3) * 4, wx + ww, ly + Math.sin(t * 2.3 + 1.2) * 3);
      ctx.lineTo(wx + ww, wy + wh);
      ctx.closePath();
      ctx.fill();

      // Rising boiling/flashing micro-bubbles inside liquid
      if (!isaCalm) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let b = 0; b < 5; b++) {
          const ph = (t * 0.45 + b * 0.21) % 1;
          const bx = wx + 8 + ((b * 13) % Math.max(10, ww - 16));
          const by = wy + wh - 6 - ph * (lh - 10);
          ctx.beginPath();
          ctx.arc(bx, by, 1.8 + (b % 2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Graduated Scale Ticks + Vertical Glass Reflection Highlight
      ctx.strokeStyle = 'rgba(226,232,240,0.35)';
      ctx.lineWidth = 1;
      for (let tk = 1; tk < 5; tk++) {
        const ty = wy + (wh * tk) / 5;
        ctx.beginPath();
        ctx.moveTo(wx + ww - 8, ty);
        ctx.lineTo(wx + ww - 2, ty);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + ww * 0.42, wy + 8, 5, wh - 16);

      // Header & Bottom Live Telemetry
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(a.id, x + w / 2, y - 9);

      ctx.fillStyle = isaCalm ? '#cbd5e1' : isLow ? '#38bdf8' : '#fbbf24';
      ctx.font = '700 11.5px ui-monospace, monospace';
      ctx.fillText(`${Math.round(a.levelPct)}% · ${a.pressureBar.toFixed(2)} bar`, x + w / 2, y + h + 16);
      if (lod) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(`T_sat: ${a.temp.toFixed(1)}°C`, x + w / 2, y + h + 29);
      }
      ctx.restore();
    };

    const drawCondenser25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: CondenserAsset,
      sel: boolean,
      hov: boolean,
      t: number,
      layer: 'realistic' | 'isa101' | 'thermal',
      lod: boolean
    ) => {
      ctx.save();
      const isAlarm = a.status !== 'ok';
      const isaCalm = layer === 'isa101' && !isAlarm;

      if (sel || hov || isAlarm) {
        ctx.strokeStyle = isAlarm ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = sel ? 2.6 : 1.8;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(x - 8, y - 24, w + 16, h + 34, 12);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Soft Layered Evaporative Cooling Mist Plumes
      if (a.running && !isaCalm) {
        for (let m = 0; m < 3; m++) {
          const ph = (t * 0.4 + m * 0.33) % 1;
          const mg = ctx.createRadialGradient(
            x + w * (0.28 + m * 0.22),
            y + h + 10 + ph * 14,
            6,
            x + w * (0.28 + m * 0.22),
            y + h + 14 + ph * 16,
            58
          );
          mg.addColorStop(0, `rgba(186,230,253,${((1 - ph) * 0.22).toFixed(2)})`);
          mg.addColorStop(1, 'rgba(186,230,253,0)');
          ctx.fillStyle = mg;
          ctx.fillRect(x - 16, y + h - 6, w + 32, 54);
        }
      }

      // Galvanized Stainless Casing
      const cg = ctx.createLinearGradient(x, y, x, y + h);
      cg.addColorStop(0, layer === 'thermal' && a.outletTemp > 34 ? '#f97316' : '#cbd5e1');
      cg.addColorStop(0.5, '#94a3b8');
      cg.addColorStop(1, '#334155');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dual Shrouded 5-Blade Axial Fans
      [0.29, 0.71].forEach((fx, idx) => {
        const cx = x + w * fx;
        const cy = y + h * 0.52;
        const fr = Math.min(w * 0.18, h * 0.38);
        ctx.beginPath();
        ctx.arc(cx, cy, fr, 0, Math.PI * 2);
        ctx.fillStyle = '#070d16';
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.stroke();

        const rot = a.running ? t * (a.fanVfd / 10) + idx : 0;
        for (let b = 0; b < 5; b++) {
          const ang = rot + (b * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * (fr - 3), cy + Math.sin(ang) * (fr - 3));
          ctx.strokeStyle = a.running ? '#cbd5e1' : '#64748b';
          ctx.lineWidth = 3.2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
      });

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12.5px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${a.id} · ${a.tag}`, x + 2, y - 9);

      ctx.fillStyle = a.status === 'warn' ? '#fbbf24' : isaCalm ? '#cbd5e1' : '#38bdf8';
      ctx.font = '700 11.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${a.outletTemp.toFixed(1)}°C · VFD ${Math.round(a.fanVfd)}%`, x + w - 2, y - 9);

      if (lod) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`Approach: ${a.approachK.toFixed(1)} K · Suciedad: ${a.foulingPct}%`, x + w / 2, y + h + 14);
      }
      ctx.restore();
    };

    const drawChamber25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: ChamberAsset,
      sel: boolean,
      hov: boolean,
      t: number,
      layer: 'realistic' | 'isa101' | 'thermal',
      lod: boolean
    ) => {
      ctx.save();
      const isAlarm = a.status !== 'ok';
      const isaCalm = layer === 'isa101' && !isAlarm;

      if (sel || hov || isAlarm) {
        ctx.strokeStyle = isAlarm ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = sel ? 2.6 : 1.8;
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(x - 6, y - 6, w + 12, h + 32, 10);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }

      // Soft 2.5D Contact Drop Shadow beneath Chamber
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.roundRect(x + 4, y + 6, w, h, 10);
      ctx.fill();

      // Outer Insulated Sandwich Panel Frame
      const fg = ctx.createLinearGradient(x, y, x + w, y + h);
      fg.addColorStop(0, '#cbd5e1');
      fg.addColorStop(1, '#64748b');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();

      // Interior Architectural Cutaway Chamber
      ctx.fillStyle = layer === 'thermal' ? (a.temp < -30 ? '#0c2a4a' : a.doorOpen ? '#3f220e' : '#0f2238') : '#0c131f';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 16);

      // Embedded Carel/Danfoss-style Micro-Controller Bar at Top-Right of Frame
      ctx.fillStyle = '#09101b';
      ctx.beginPath();
      ctx.roundRect(x + w - 52, y + 2, 44, 12, 3);
      ctx.fill();
      ctx.fillStyle = a.defrost ? '#fb923c' : a.doorOpen ? '#fbbf24' : '#22c55e';
      ctx.beginPath();
      ctx.arc(x + w - 45, y + 8, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.font = '700 7.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(a.defrost ? 'DEF' : a.doorOpen ? 'ALM' : 'RUN', x + w - 12, y + 10.5);

      // Ceiling Evaporator Unit + Animated Cold Air Jet Streams
      const evX = x + w * 0.18;
      const evW = w * 0.64;
      ctx.fillStyle = a.defrost ? '#ea580c' : '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(evX, y + 14, evW, 20, 4);
      ctx.fill();
      if (!a.defrost && !isaCalm) {
        for (let f = 0; f < 3; f++) {
          const fx = evX + evW * (0.2 + f * 0.3);
          const ph = (t * 0.8 + f * 0.3) % 1;
          ctx.strokeStyle = `rgba(56, 189, 248, ${((1 - ph) * 0.38).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(fx, y + 36 + ph * 14);
          ctx.lineTo(fx, y + 54 + ph * 22);
          ctx.stroke();
        }
      }

      // Steel Pallet Racking & Cartons (Left & Right)
      ctx.fillStyle = isaCalm ? '#475569' : '#1d4ed8';
      ctx.fillRect(x + 16, y + 46, 4, h - 60);
      ctx.fillRect(x + w - 20, y + 46, 4, h - 60);
      ctx.fillStyle = isaCalm ? '#475569' : '#b48a5a';
      for (let lv = 0; lv < 2; lv++) {
        ctx.fillRect(x + 22, y + h - 32 - lv * 28, 22, 18);
        ctx.fillRect(x + w - 44, y + h - 32 - lv * 28, 22, 18);
      }

      // Animated Sliding Door Status Strip at Bottom Edge
      if (a.doorOpen) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.fillRect(x + w * 0.28, y + h - 10, w * 0.44, 10);
        ctx.fillStyle = '#fbbf24';
        ctx.font = '700 9.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠ PUERTA ABIERTA', x + w / 2, y + h - 15);
      }

      // High-Contrast Digital Temperature Display Pill
      ctx.fillStyle = 'rgba(7, 13, 24, 0.94)';
      ctx.beginPath();
      ctx.roundRect(x + w * 0.16, y + h * 0.43, w * 0.68, 36, 8);
      ctx.fill();
      ctx.strokeStyle = a.doorOpen ? '#f59e0b' : a.defrost ? '#fb923c' : isaCalm ? '#475569' : '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = a.doorOpen ? '#fbbf24' : '#ffffff';
      ctx.font = '700 17px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${a.temp.toFixed(1)}°C`, x + w / 2, y + h * 0.43 + 24);

      // Footer Title & Setpoint
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText(a.id, x + w / 2, y + h + 16);
      if (lod) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(`SP ${a.setpoint.toFixed(1)}°C · HR ${a.humidity}%`, x + w / 2, y + h + 28);
      }
      ctx.restore();
    };

    const render = () => {
      const parent = canvas.parentElement;
      if (parent) {
        const rect = parent.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(200, Math.floor(rect.width));
        const h = Math.max(200, Math.floor(rect.height));
        if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
          canvas.width = Math.floor(w * dpr);
          canvas.height = Math.floor(h * dpr);
        }

        // Smooth camera easing
        const cam = camRef.current;
        cam.scale += (cam.tScale - cam.scale) * 0.18;
        cam.x += (cam.tx - cam.x) * 0.18;
        cam.y += (cam.ty - cam.y) * 0.18;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const state = usePlantStore.getState();
        const t = performance.now() / 1000;
        const layer = state.pidLayer;
        const isa101 = layer === 'isa101';
        const isLight = state.pidLight;
        const lod = cam.scale >= 1.15;
        const assetMap = Object.fromEntries(state.assets.map((a) => [a.id, a])) as Record<string, PlantAsset>;

        // Precision Slate / Daylight Engineering Background
        ctx.fillStyle = isLight ? (isa101 ? '#e2e8f0' : '#dbe4ef') : isa101 ? '#11161f' : '#090f19';
        ctx.fillRect(0, 0, w, h);

        // Transform to Interactive Zoom/Pan World Coordinates
        ctx.save();
        ctx.translate(cam.x, cam.y);
        ctx.scale(cam.scale, cam.scale);

        // Engineering Micro-Grid + Major Blueprint Grid
        ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.065)' : 'rgba(148, 163, 184, 0.045)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx <= WORLD_W; gx += 40) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, WORLD_H);
          ctx.stroke();
        }
        for (let gy = 0; gy <= WORLD_H; gy += 40) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(WORLD_W, gy);
          ctx.stroke();
        }

        const activeProj = state.projects.find((p) => p.id === state.activeProjectId);
        const DEMO_REQUIRED = [
          'COMP-01',
          'COMP-02',
          'COMP-03',
          'SEP-01',
          'REC-01',
          'COND-01',
          'COND-02',
          'CAM-01',
          'CAM-02',
          'TUN-01'
        ];
        const useStaticDemoLayout =
          Boolean(activeProj?.isDemo) &&
          DEMO_REQUIRED.every((id) => Boolean(assetMap[id])) &&
          state.assets.length === DEMO_REQUIRED.length &&
          state.customPipes.length === 0;

        if (!useStaticDemoLayout) {
          // DYNAMIC 2.5D SCADA SYNOPTIC FOR CONSTRUCTOR / CUSTOM PLANTS
          ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(15, 23, 38, 0.88)';
          ctx.beginPath();
          ctx.roundRect(36, 18, WORLD_W - 72, 34, 9);
          ctx.fill();
          ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(46, 26, 4, 18);
          ctx.fillStyle = isLight ? '#0f172a' : '#f1f5f9';
          ctx.font = '700 12px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(
            `SINÓPTICO DINÁMICO · ${(activeProj?.name ?? 'INSTALACIÓN').toUpperCase()} (${activeProj?.systemType ?? 'FRÍO INDUSTRIAL'})`,
            58,
            39
          );

          ctx.fillStyle = isLight ? '#0284c7' : '#38bdf8';
          ctx.font = '700 11px ui-monospace, monospace';
          ctx.textAlign = 'right';
          ctx.fillText(
            `${state.assets.length} EQ · ${state.customPipes.length} TUB · ${state.totalKw.toFixed(0)} kW · COP ${state.cop.toFixed(2)}`,
            WORLD_W - 50,
            39
          );

          if (state.assets.length === 0) {
            ctx.fillStyle = isLight ? 'rgba(255,255,255,0.85)' : 'rgba(15, 23, 38, 0.85)';
            ctx.beginPath();
            ctx.roundRect(WORLD_W / 2 - 260, WORLD_H / 2 - 70, 520, 140, 14);
            ctx.fill();
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
            ctx.setLineDash([6, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc';
            ctx.font = '700 18px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Instalación sin equipos todavía', WORLD_W / 2, WORLD_H / 2 - 12);
            ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
            ctx.font = '500 13px Inter, sans-serif';
            ctx.fillText(
              'Abre la pestaña Constructor para añadir equipos y conectar tuberías.',
              WORLD_W / 2,
              WORLD_H / 2 + 18
            );
            ctx.restore();
            hitBoxesRef.current = [];
            rafId = requestAnimationFrame(render);
            return;
          }

          // Map Constructor world coordinates [-14..14, -10..10] into 2D SCADA canvas
          const boxById: Record<string, { x: number; y: number; w: number; h: number; cx: number; cy: number }> = {};
          state.assets.forEach((a) => {
            const dims =
              a.type === 'compressor'
                ? { w: 224, h: 112 }
                : a.type === 'vessel'
                  ? { w: 94, h: 210 }
                  : a.type === 'condenser'
                    ? { w: 224, h: 114 }
                    : a.type === 'tunnel'
                      ? { w: 230, h: 175 }
                      : { w: 170, h: 175 };
            const nx = (a.pos[0] + 14) / 28;
            const nz = (a.pos[2] + 10) / 20;
            const cx = Math.max(dims.w / 2 + 36, Math.min(WORLD_W - dims.w / 2 - 36, 60 + nx * (WORLD_W - 120)));
            const cy = Math.max(dims.h / 2 + 78, Math.min(WORLD_H - dims.h / 2 - 36, 90 + nz * (WORLD_H - 140)));
            boxById[a.id] = {
              x: cx - dims.w / 2,
              y: cy - dims.h / 2,
              w: dims.w,
              h: dims.h,
              cx,
              cy
            };
          });

          const selId = state.selectedId;
          const showF = state.pidShowFlow;
          const pipePalette: Record<string, { base: string; hi: string; label: string; col: string }> = {
            hot: {
              base: isa101 ? '#64748b' : '#b91c1c',
              hi: isa101 ? '#cbd5e1' : '#fca5a5',
              label: 'DESCARGA',
              col: '#f87171'
            },
            liquid: {
              base: isa101 ? '#64748b' : '#b45309',
              hi: isa101 ? '#cbd5e1' : '#fde68a',
              label: 'LÍQUIDO',
              col: '#fbbf24'
            },
            cold: {
              base: isa101 ? '#475569' : '#0284c7',
              hi: isa101 ? '#94a3b8' : '#7dd3fc',
              label: 'FRÍO',
              col: '#38bdf8'
            },
            suction: {
              base: isa101 ? '#334155' : '#1e40af',
              hi: isa101 ? '#94a3b8' : '#93c5fd',
              label: 'ASPIRACIÓN',
              col: '#60a5fa'
            }
          };

          // Draw dynamic pipes with Circuit Trace & live animated flow
          state.customPipes.forEach((cp, idx) => {
            const b1 = boxById[cp.fromId];
            const b2 = boxById[cp.toId];
            if (!b1 || !b2) return;
            const pal = pipePalette[cp.kind] ?? pipePalette.suction;
            const trace: 'normal' | 'highlight' | 'dim' = !selId
              ? 'normal'
              : selId === cp.fromId || selId === cp.toId
                ? 'highlight'
                : 'dim';
            const mx = (b1.cx + b2.cx) / 2 + ((idx % 3) - 1) * 18;
            drawPipe(
              [
                [b1.cx, b1.cy],
                [mx, b1.cy],
                [mx, b2.cy],
                [b2.cx, b2.cy]
              ],
              pal.base,
              pal.hi,
              8,
              1.15,
              t,
              showF,
              lod,
              trace,
              { fluid: pal.label, metric: `${cp.fromId}→${cp.toId}`, color: pal.col }
            );
          });

          // Draw every plant asset with 2.5D SCADA graphics + live hitboxes
          const dynHits: HitBox[] = [];
          state.assets.forEach((a) => {
            const b = boxById[a.id];
            if (!b) return;
            const isSel = state.selectedId === a.id;
            const isHov = hoverIdRef.current === a.id;
            if (a.type === 'compressor') {
              drawCompressor25D(b.x, b.y, b.w, b.h, a, isSel, isHov, t, layer, lod);
              dynHits.push({ id: a.id, x: b.x - 6, y: b.y - 24, w: b.w + 12, h: b.h + 34 });
            } else if (a.type === 'vessel') {
              drawVessel25D(b.x, b.y, b.w, b.h, a, isSel, isHov, t, layer, lod);
              dynHits.push({ id: a.id, x: b.x, y: b.y, w: b.w, h: b.h });
            } else if (a.type === 'condenser') {
              drawCondenser25D(b.x, b.y, b.w, b.h, a, isSel, isHov, t, layer, lod);
              dynHits.push({ id: a.id, x: b.x, y: b.y, w: b.w, h: b.h });
            } else {
              drawChamber25D(b.x, b.y, b.w, b.h, a, isSel, isHov, t, layer, lod);
              dynHits.push({ id: a.id, x: b.x, y: b.y, w: b.w, h: b.h });
            }
          });

          dynHits.forEach((h) => {
            const a = assetMap[h.id];
            if (!a || !a.controlMode || a.controlMode === 'auto') return;
            const isLoto = a.controlMode === 'loto';
            const lbl = isLoto ? 'LOTO' : 'MAN';
            ctx.save();
            ctx.fillStyle = isLoto ? '#a21caf' : '#d97706';
            ctx.beginPath();
            ctx.roundRect(h.x + h.w - 42, h.y + 4, 38, 15, 4);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 9px ui-monospace, monospace';
            ctx.textAlign = 'center';
            ctx.fillText(lbl, h.x + h.w - 23, h.y + 14.5);
            ctx.restore();
          });

          ctx.restore();
          hitBoxesRef.current = dynHits;
          rafId = requestAnimationFrame(render);
          return;
        }

        // Top Thermodynamic Cycle Stage Ribbon (Demo Layout)
        const stages = [
          { x: 42, w: 396, txt: '1 · COMPRESIÓN MECÁNICA', col: '#3b82f6' },
          { x: 472, w: 312, txt: '2 · SEPARACIÓN Y BOMBEO', col: '#06b6d4' },
          { x: 816, w: 584, txt: '3 · CONDENSACIÓN & 4 · EXPANSIÓN', col: '#f59e0b' }
        ];
        stages.forEach((st) => {
          ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(15, 23, 38, 0.85)';
          ctx.beginPath();
          ctx.roundRect(st.x, 18, st.w, 26, 7);
          ctx.fill();
          ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148,163,184,0.16)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = st.col;
          ctx.fillRect(st.x + 8, 25, 3, 12);
          ctx.fillStyle = isLight ? '#1e293b' : '#cbd5e1';
          ctx.font = '700 10px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(st.txt, st.x + 17, 34.5);
        });

        // Architectural Zone Cards with Corner Brackets & Live Zone KPIs
        const compKw = ['COMP-01', 'COMP-02', 'COMP-03'].reduce(
          (acc, id) => acc + ((assetMap[id] as CompressorAsset)?.powerKw ?? 0),
          0
        );
        const zoneBoxes = [
          {
            x: 42,
            y: 58,
            w: 396,
            h: 700,
            title: 'SALA DE COMPRESORES',
            kpi: `${compKw.toFixed(0)} kW · COP ${state.cop.toFixed(2)}`,
            accent: isLight ? '#0284c7' : '#38bdf8'
          },
          {
            x: 472,
            y: 180,
            w: 312,
            h: 578,
            title: 'RECIPIENTES ASME',
            kpi: `${Math.round((assetMap['SEP-01'] as VesselAsset)?.levelPct ?? 64)}% / ${Math.round((assetMap['REC-01'] as VesselAsset)?.levelPct ?? 52)}%`,
            accent: isLight ? '#0891b2' : '#22d3ee'
          },
          {
            x: 816,
            y: 58,
            w: 584,
            h: 252,
            title: 'CONDENSACIÓN EVAPORATIVA',
            kpi: `${state.highPressureBar.toFixed(1)} bar · ${((assetMap['COND-01'] as CondenserAsset)?.outletTemp ?? 29).toFixed(1)}°C`,
            accent: isLight ? '#d97706' : '#f59e0b'
          },
          {
            x: 816,
            y: 342,
            w: 584,
            h: 416,
            title: 'CÁMARAS & TÚNEL -38°C',
            kpi: `${((assetMap['CAM-01'] as ChamberAsset)?.temp ?? -21.8).toFixed(1)}°C / ${((assetMap['CAM-02'] as ChamberAsset)?.temp ?? -18.1).toFixed(1)}°C`,
            accent: isLight ? '#2563eb' : '#60a5fa'
          }
        ];

        zoneBoxes.forEach((zb) => {
          ctx.fillStyle = isLight ? 'rgba(255, 255, 255, 0.56)' : 'rgba(13, 20, 32, 0.52)';
          ctx.beginPath();
          ctx.roundRect(zb.x, zb.y, zb.w, zb.h, 14);
          ctx.fill();
          ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148,163,184,0.14)';
          ctx.lineWidth = 1;
          ctx.stroke();

          // Architectural corner brackets
          const cLen = 14;
          ctx.strokeStyle = zb.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(zb.x, zb.y + cLen);
          ctx.lineTo(zb.x, zb.y + 4);
          ctx.lineTo(zb.x + cLen, zb.y + 4);
          ctx.moveTo(zb.x + zb.w - cLen, zb.y + 4);
          ctx.lineTo(zb.x + zb.w, zb.y + 4);
          ctx.lineTo(zb.x + zb.w, zb.y + cLen);
          ctx.stroke();

          // Zone Title + Live KPI Pill
          ctx.fillStyle = isLight ? '#334155' : '#94a3b8';
          ctx.font = '700 10.5px Inter, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(zb.title, zb.x + 14, zb.y + 22);

          ctx.font = '700 10.5px ui-monospace, monospace';
          const kw = ctx.measureText(zb.kpi).width + 14;
          ctx.fillStyle = isLight ? 'rgba(241, 245, 249, 0.96)' : 'rgba(8, 13, 22, 0.85)';
          ctx.beginPath();
          ctx.roundRect(zb.x + zb.w - kw - 12, zb.y + 10, kw, 19, 6);
          ctx.fill();
          ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(148,163,184,0.22)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = zb.accent;
          ctx.textAlign = 'right';
          ctx.fillText(zb.kpi, zb.x + zb.w - 19, zb.y + 23);
        });

        // Asset World Coordinates
        const compBoxes = [
          { id: 'COMP-01', x: 74, y: 120, w: 320, h: 145 },
          { id: 'COMP-02', x: 74, y: 340, w: 320, h: 145 },
          { id: 'COMP-03', x: 74, y: 560, w: 320, h: 145 }
        ];
        const sepBox = { x: 506, y: 270, w: 104, h: 310 };
        const recBox = { x: 646, y: 310, w: 104, h: 295 };
        const cd1 = { x: 850, y: 118, w: 244, h: 120 };
        const cd2 = { x: 1126, y: 118, w: 244, h: 120 };
        const cam1 = { x: 848, y: 392, w: 170, h: 210 };
        const cam2 = { x: 1038, y: 392, w: 170, h: 210 };
        const tun1 = { x: 1228, y: 392, w: 152, h: 210 };

        // Circuit Trace helper: highlights pipes connected to the currently selected asset
        const selId = state.selectedId;
        const traceFor = (connectedIds: string[]): 'normal' | 'highlight' | 'dim' => {
          if (!selId) return 'normal';
          return connectedIds.includes(selId) ? 'highlight' : 'dim';
        };

        const showF = state.pidShowFlow;
        const pHotBase = isa101 ? '#64748b' : '#b91c1c';
        const pHotHi = isa101 ? '#cbd5e1' : '#fca5a5';
        const pLiqBase = isa101 ? '#64748b' : '#b45309';
        const pLiqHi = isa101 ? '#cbd5e1' : '#fde68a';
        const pColdBase = isa101 ? '#475569' : '#0284c7';
        const pColdHi = isa101 ? '#94a3b8' : '#7dd3fc';
        const pSucBase = isa101 ? '#334155' : '#1e40af';
        const pSucHi = isa101 ? '#94a3b8' : '#93c5fd';

        // 1) Hot Gas Discharge Header (COMP-01/02 -> COND-01/02)
        drawPipe(
          [
            [394, 152],
            [454, 152],
            [454, 152],
            [850, 152]
          ],
          pHotBase,
          pHotHi,
          9,
          1.4,
          t,
          showF,
          lod,
          traceFor(['COMP-01', 'COMP-02', 'COND-01', 'COND-02']),
          { fluid: 'GAS CALIENTE', metric: `+76°C · ${state.highPressureBar.toFixed(1)}b`, color: '#f87171' }
        );
        drawPipe(
          [
            [394, 372],
            [454, 372],
            [454, 152]
          ],
          pHotBase,
          pHotHi,
          8.5,
          1.2,
          t,
          showF,
          lod,
          traceFor(['COMP-02', 'COND-01', 'COND-02'])
        );
        drawPipe(
          [
            [1094, 152],
            [1126, 152]
          ],
          pHotBase,
          pHotHi,
          8,
          1.2,
          t,
          showF,
          lod,
          traceFor(['COND-01', 'COND-02', 'COMP-01', 'COMP-02'])
        );

        // 2) High-Pressure Liquid Line (COND-01/02 -> REC-01 -> SEP-01)
        drawPipe(
          [
            [972, 238],
            [972, 278],
            [698, 278],
            [698, 310]
          ],
          pLiqBase,
          pLiqHi,
          8,
          1.0,
          t,
          showF,
          lod,
          traceFor(['COND-01', 'COND-02', 'REC-01']),
          { fluid: 'LÍQ. AP', metric: '+29°C', color: '#fbbf24' }
        );
        drawPipe(
          [
            [1248, 238],
            [1248, 278],
            [972, 278]
          ],
          pLiqBase,
          pLiqHi,
          7.5,
          0.9,
          t,
          showF,
          lod,
          traceFor(['COND-02', 'REC-01'])
        );
        drawPipe(
          [
            [646, 560],
            [558, 560],
            [558, 580]
          ],
          pLiqBase,
          pLiqHi,
          7.5,
          0.95,
          t,
          showF,
          lod,
          traceFor(['REC-01', 'SEP-01'])
        );

        // 3) Cold Pumped NH3 Liquid Line (SEP-01 -> CAM-01/02)
        drawPipe(
          [
            [610, 520],
            [802, 520],
            [802, 366],
            [933, 366],
            [933, 392]
          ],
          pColdBase,
          pColdHi,
          9,
          1.25,
          t,
          showF,
          lod,
          traceFor(['SEP-01', 'CAM-01', 'CAM-02']),
          { fluid: 'NH₃ BOMBEADO', metric: '-29°C', color: '#38bdf8' }
        );
        drawPipe(
          [
            [933, 366],
            [1123, 366],
            [1123, 392]
          ],
          pColdBase,
          pColdHi,
          8.5,
          1.15,
          t,
          showF,
          lod,
          traceFor(['SEP-01', 'CAM-02'])
        );

        // 4) CO2 Cascade Deep-Freeze Line (COMP-03 -> TUN-01)
        drawPipe(
          [
            [394, 650],
            [1304, 650],
            [1304, 602]
          ],
          isa101 ? '#475569' : '#0891b2',
          isa101 ? '#94a3b8' : '#67e8f9',
          8,
          1.35,
          t,
          showF,
          lod,
          traceFor(['COMP-03', 'TUN-01']),
          { fluid: 'CO₂ CASCADA', metric: '-38°C', color: '#22d3ee' }
        );

        // 5) Wet Suction Return Header (Chambers -> SEP-01 -> Compressors)
        drawPipe(
          [
            [1208, 492],
            [1218, 492],
            [1218, 720],
            [558, 720],
            [558, 580]
          ],
          pSucBase,
          pSucHi,
          9.5,
          1.1,
          t,
          showF,
          lod,
          traceFor(['CAM-01', 'CAM-02', 'SEP-01'])
        );
        drawPipe(
          [
            [558, 270],
            [558, 224],
            [432, 224],
            [432, 412],
            [394, 412]
          ],
          pSucBase,
          pSucHi,
          9,
          1.15,
          t,
          showF,
          lod,
          traceFor(['SEP-01', 'COMP-01', 'COMP-02']),
          { fluid: 'ASPIRACIÓN', metric: `${state.lowPressureBar.toFixed(2)}b`, color: '#60a5fa' }
        );
        drawPipe(
          [
            [432, 224],
            [394, 224]
          ],
          pSucBase,
          pSucHi,
          8.5,
          1.1,
          t,
          showF,
          lod,
          traceFor(['SEP-01', 'COMP-01'])
        );

        // Motorized Valves on Key Lines
        drawMotorizedValve(604, 560, 68, true, lod);
        drawMotorizedValve(802, 444, 100, true, lod);
        drawMotorizedValve(782, 152, 84, true, lod);

        // Draw All 10 Industrial Assets in High-Craft 2.5D
        const hits: HitBox[] = [];

        compBoxes.forEach((b) => {
          const a = assetMap[b.id] as CompressorAsset;
          drawCompressor25D(b.x, b.y, b.w, b.h, a, state.selectedId === b.id, hoverIdRef.current === b.id, t, layer, lod);
          hits.push({ id: b.id, x: b.x - 6, y: b.y - 24, w: b.w + 12, h: b.h + 34 });
        });

        drawVessel25D(sepBox.x, sepBox.y, sepBox.w, sepBox.h, assetMap['SEP-01'] as VesselAsset, state.selectedId === 'SEP-01', hoverIdRef.current === 'SEP-01', t, layer, lod);
        hits.push({ id: 'SEP-01', ...sepBox });

        drawVessel25D(recBox.x, recBox.y, recBox.w, recBox.h, assetMap['REC-01'] as VesselAsset, state.selectedId === 'REC-01', hoverIdRef.current === 'REC-01', t, layer, lod);
        hits.push({ id: 'REC-01', ...recBox });

        drawCondenser25D(cd1.x, cd1.y, cd1.w, cd1.h, assetMap['COND-01'] as CondenserAsset, state.selectedId === 'COND-01', hoverIdRef.current === 'COND-01', t, layer, lod);
        hits.push({ id: 'COND-01', ...cd1 });

        drawCondenser25D(cd2.x, cd2.y, cd2.w, cd2.h, assetMap['COND-02'] as CondenserAsset, state.selectedId === 'COND-02', hoverIdRef.current === 'COND-02', t, layer, lod);
        hits.push({ id: 'COND-02', ...cd2 });

        drawChamber25D(cam1.x, cam1.y, cam1.w, cam1.h, assetMap['CAM-01'] as ChamberAsset, state.selectedId === 'CAM-01', hoverIdRef.current === 'CAM-01', t, layer, lod);
        hits.push({ id: 'CAM-01', ...cam1 });

        drawChamber25D(cam2.x, cam2.y, cam2.w, cam2.h, assetMap['CAM-02'] as ChamberAsset, state.selectedId === 'CAM-02', hoverIdRef.current === 'CAM-02', t, layer, lod);
        hits.push({ id: 'CAM-02', ...cam2 });

        drawChamber25D(tun1.x, tun1.y, tun1.w, tun1.h, assetMap['TUN-01'] as ChamberAsset, state.selectedId === 'TUN-01', hoverIdRef.current === 'TUN-01', t, layer, lod);
        hits.push({ id: 'TUN-01', ...tun1 });

        // Precision Analog Dial Gauges
        if (state.pidShowTags) {
          drawPrecisionGauge(454, 108, state.highPressureBar, 0, 20, 14.5, 'b', isa101);
          drawPrecisionGauge(812, 114, state.highPressureBar, 0, 20, 14.5, 'b', isa101);
          drawPrecisionGauge(490, 224, state.lowPressureBar, 0, 6, 4.2, 'b', isa101);
        }

        hits.forEach((h) => {
          const a = assetMap[h.id];
          if (!a || !a.controlMode || a.controlMode === 'auto') return;
          const isLoto = a.controlMode === 'loto';
          const lbl = isLoto ? 'LOTO' : 'MAN';
          ctx.save();
          ctx.fillStyle = isLoto ? '#a21caf' : '#d97706';
          ctx.beginPath();
          ctx.roundRect(h.x + h.w - 42, h.y + 4, 38, 15, 4);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 9px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(lbl, h.x + h.w - 23, h.y + 14.5);
          ctx.restore();
        });

        ctx.restore();
        hitBoxesRef.current = hits;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    return { x: (sx - cam.x) / cam.scale, y: (sy - cam.y) / cam.scale };
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    // MacBook trackpads emit many small deltaY events; pinch-to-zoom sets ctrlKey=true
    const sensitivity = e.ctrlKey ? 0.01 : 0.0024;
    const factor = Math.max(0.88, Math.min(1.14, Math.exp(-rawDelta * sensitivity)));
    zoomBy(factor, e.clientX, e.clientY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: camRef.current.tx,
      origY: camRef.current.ty
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true;
      camRef.current.tx = dragRef.current.origX + dx;
      camRef.current.ty = dragRef.current.origY + dy;
      return;
    }
    const wp = screenToWorld(e.clientX, e.clientY);
    const hit = hitBoxesRef.current.find((b) => wp.x >= b.x && wp.x <= b.x + b.w && wp.y >= b.y && wp.y <= b.y + b.h);
    hoverIdRef.current = hit?.id ?? null;
    if (canvasRef.current) canvasRef.current.style.cursor = hit ? 'pointer' : 'grab';
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!wasMoved) {
      const wp = screenToWorld(e.clientX, e.clientY);
      const hit = hitBoxesRef.current.find((b) => wp.x >= b.x && wp.x <= b.x + b.w && wp.y >= b.y && wp.y <= b.y + b.h);
      if (hit) selectAsset(hit.id, false, true);
    }
  };

  // Mobile 1-finger Pan + 2-finger Pinch-to-Zoom
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2) {
      const [a, b] = [e.touches[0], e.touches[1]];
      pinchRef.current = {
        active: true,
        dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
        startScale: camRef.current.tScale,
        midX: (a.clientX + b.clientX) / 2,
        midY: (a.clientY + b.clientY) / 2
      };
      dragRef.current.active = false;
    } else if (e.touches.length === 1) {
      const t0 = e.touches[0];
      dragRef.current = {
        active: true,
        moved: false,
        startX: t0.clientX,
        startY: t0.clientY,
        origX: camRef.current.tx,
        origY: camRef.current.ty
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      const [a, b] = [e.touches[0], e.touches[1]];
      const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
      const ratio = dist / Math.max(10, pinchRef.current.dist);
      const next = Math.max(0.42, Math.min(2.8, pinchRef.current.startScale * ratio));
      const rect = canvasRef.current!.getBoundingClientRect();
      const px = pinchRef.current.midX - rect.left;
      const py = pinchRef.current.midY - rect.top;
      const wx = (px - camRef.current.tx) / camRef.current.tScale;
      const wy = (py - camRef.current.ty) / camRef.current.tScale;
      camRef.current.tScale = next;
      camRef.current.tx = px - wx * next;
      camRef.current.ty = py - wy * next;
      setZoomPct(Math.round(next * 100));
    } else if (e.touches.length === 1 && dragRef.current.active) {
      const t0 = e.touches[0];
      const dx = t0.clientX - dragRef.current.startX;
      const dy = t0.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 6) dragRef.current.moved = true;
      camRef.current.tx = dragRef.current.origX + dx;
      camRef.current.ty = dragRef.current.origY + dy;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (pinchRef.current.active && e.touches.length < 2) {
      pinchRef.current.active = false;
      return;
    }
    if (dragRef.current.active && !dragRef.current.moved && e.changedTouches.length === 1) {
      const t0 = e.changedTouches[0];
      const wp = screenToWorld(t0.clientX, t0.clientY);
      const hit = hitBoxesRef.current.find((b) => wp.x >= b.x && wp.x <= b.x + b.w && wp.y >= b.y && wp.y <= b.y + b.h);
      if (hit) selectAsset(hit.id, false, true);
    }
    dragRef.current.active = false;
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#090f19]">
      {/* Interactive Zoom/Pan 2.5D Canvas Viewport */}
      <div className="relative flex-1 min-h-0 overflow-hidden">
        <canvas
          ref={canvasRef}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="w-full h-full block touch-none"
        />

        {/* Top-Left Tactical 2D Layers & Quick Controls */}
        <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
          <div className="flex items-center gap-1 p-1 rounded-xl glass-chip pointer-events-auto overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                ['realistic', '2.5D Real', Layers],
                ['isa101', 'ISA-101', ShieldCheck],
                ['thermal', 'Térmico', Flame]
              ] as const
            ).map(([id, lbl, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPidLayer(id)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  pidLayer === id
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{lbl}</span>
              </button>
            ))}
            <div className="w-px h-4 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={togglePidTags}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                pidShowTags ? 'text-sky-300' : 'text-slate-400'
              }`}
            >
              Manóm.
            </button>
            <button
              type="button"
              onClick={togglePidFlow}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                pidShowFlow ? 'text-sky-300' : 'text-slate-400'
              }`}
            >
              Flujo
            </button>
            <div className="w-px h-4 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={togglePidLight}
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white whitespace-nowrap"
              title="Alternar modo Claro / Oscuro para salas iluminadas"
            >
              {pidLight ? (
                <>
                  <Sun className="w-3 h-3 text-amber-300" />
                  <span>Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3 h-3 text-sky-300" />
                  <span>Oscuro</span>
                </>
              )}
            </button>
          </div>

          {/* Instant ⓘ Engineering Guide Button for Selected Asset */}
          {selectedAsset && (
            <button
              type="button"
              onClick={() =>
                setEngineeringGuideKey(getGuideForAsset(selectedAsset.id, selectedAsset.type).key)
              }
              className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl glass-chip border-sky-400/40 text-sky-200 hover:bg-sky-500/20 text-[11px] font-semibold shadow-lg"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>ⓘ Ingeniería · {selectedAsset.id}</span>
            </button>
          )}
        </div>

        {/* Bottom-Center Zone Jump & Zoom Controls */}
        <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 p-1 rounded-xl glass-chip max-w-[96%] overflow-x-auto no-scrollbar">
          {(
            [
              ['fit', 'Todo'],
              ['machines', 'Compres.'],
              ['vessels', 'ASME'],
              ['condensers', 'Condens.'],
              ['chambers', 'Cámaras']
            ] as const
          ).map(([z, lbl]) => (
            <button
              key={z}
              type="button"
              onClick={() => fitView(z)}
              className="px-2 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white hover:bg-slate-800 whitespace-nowrap"
            >
              {lbl}
            </button>
          ))}
          <div className="w-px h-4 bg-slate-700 mx-0.5" />
          <button
            type="button"
            onClick={() => zoomBy(0.84)}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            title="Alejar"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono text-[10px] text-slate-400 min-w-[36px] text-center">
            {zoomPct}%
          </span>
          <button
            type="button"
            onClick={() => zoomBy(1.2)}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            title="Acercar (activa detalle LOD)"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => fitView('fit')}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800"
            title="Encuadrar planta"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Integrated Live Multi-Curve Trend Strip at Bottom */}
      <Scada2DTrendStrip />
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { usePlantStore } from '../store/usePlantStore';
import type { ChamberAsset, CompressorAsset, CondenserAsset, PlantAsset, VesselAsset } from '../types/scada';

interface HitBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function Scada2DCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hitBoxesRef = useRef<HitBox[]>([]);
  const selectAsset = usePlantStore((s) => s.selectAsset);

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
      showFlow: boolean
    ) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);

      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = width + 2.4;
      ctx.stroke();

      ctx.strokeStyle = baseCol;
      ctx.lineWidth = width;
      ctx.stroke();

      ctx.strokeStyle = hiCol;
      ctx.lineWidth = Math.max(1.4, width * 0.28);
      ctx.stroke();

      if (showFlow && flowSpeed > 0) {
        let tot = 0;
        const lens: number[] = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
          lens.push(l);
          tot += l;
        }
        const n = Math.max(2, Math.floor(tot / 78));
        for (let k = 0; k < n; k++) {
          let d = ((time * flowSpeed * 38 + (k / n) * tot) % tot + tot) % tot;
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
              ctx.moveTo(5, 0);
              ctx.lineTo(-4, -3.5);
              ctx.lineTo(-2, 0);
              ctx.lineTo(-4, 3.5);
              ctx.closePath();
              ctx.fillStyle = '#ffffff';
              ctx.fill();
              ctx.restore();
              break;
            }
            d -= lens[i];
          }
        }
      }
      ctx.restore();
    };

    const drawGauge = (x: number, y: number, val: number, min: number, max: number, unit: string) => {
      const r = 13;
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r + 2, 0, Math.PI * 2);
      ctx.fillStyle = '#475569';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1;
      ctx.stroke();

      const frac = Math.max(0, Math.min(1, (val - min) / (max - min)));
      const ang = Math.PI * 0.75 + frac * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * (r - 3), y + Math.sin(ang) * (r - 3));
      ctx.strokeStyle = frac > 0.78 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 7px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${val.toFixed(1)}${unit}`, x, y + 7);
      ctx.restore();
    };

    const drawCompressor25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: CompressorAsset,
      sel: boolean,
      t: number
    ) => {
      ctx.save();
      // Skid shadow & highlight border
      if (sel || a.status !== 'ok') {
        ctx.strokeStyle = a.status === 'error' ? '#ef4444' : a.status === 'warn' ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 8);
        ctx.stroke();
      }

      // Blue steel skid
      ctx.fillStyle = '#1e3a5f';
      ctx.beginPath();
      ctx.roundRect(x, y + h * 0.68, w, h * 0.14, 3);
      ctx.fill();

      // Finned Electric Motor (left)
      const mg = ctx.createLinearGradient(x, y + h * 0.16, x, y + h * 0.68);
      mg.addColorStop(0, a.id === 'COMP-03' ? '#155e75' : '#1d4ed8');
      mg.addColorStop(0.35, a.id === 'COMP-03' ? '#22d3ee' : '#3b82f6');
      mg.addColorStop(1, '#0f172a');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.roundRect(x + w * 0.04, y + h * 0.18, w * 0.36, h * 0.5, 6);
      ctx.fill();

      // Cooling ribs
      ctx.strokeStyle = 'rgba(15,23,42,0.5)';
      ctx.lineWidth = 1.5;
      for (let ry = y + h * 0.24; ry < y + h * 0.64; ry += 5) {
        ctx.beginPath();
        ctx.moveTo(x + w * 0.08, ry);
        ctx.lineTo(x + w * 0.36, ry);
        ctx.stroke();
      }

      // Screw Compressor Housing (right)
      const sg = ctx.createLinearGradient(x, y + h * 0.12, x, y + h * 0.66);
      sg.addColorStop(0, '#cbd5e1');
      sg.addColorStop(0.45, '#f1f5f9');
      sg.addColorStop(1, '#475569');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.roundRect(x + w * 0.44, y + h * 0.14, w * 0.46, h * 0.52, 8);
      ctx.fill();

      // Horizontal Chrome Oil Separator Drum beneath/above
      const og = ctx.createLinearGradient(x, y + h * 0.72, x, y + h * 0.94);
      og.addColorStop(0, '#94a3b8');
      og.addColorStop(0.4, '#f8fafc');
      og.addColorStop(1, '#334155');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.roundRect(x + w * 0.42, y + h * 0.74, w * 0.48, h * 0.2, 8);
      ctx.fill();

      // Spinning Rotor Indicator
      const rx = x + w * 0.67;
      const ry = y + h * 0.4;
      ctx.beginPath();
      ctx.arc(rx, ry, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      const rot = a.running ? t * (a.vfd / 14) : 0;
      for (let b = 0; b < 3; b++) {
        const ang = rot + (b * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + Math.cos(ang) * 8, ry + Math.sin(ang) * 8);
        ctx.strokeStyle = a.running ? '#38bdf8' : '#64748b';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Label + Live Telemetry Pill
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(a.id, x, y - 8);
      ctx.fillStyle = a.running ? '#38bdf8' : '#94a3b8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(a.running ? `${Math.round(a.vfd)}% · ${a.powerKw.toFixed(0)}kW` : 'OFF', x + w, y - 8);
      ctx.restore();
    };

    const drawVessel25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: VesselAsset,
      sel: boolean,
      t: number
    ) => {
      ctx.save();
      if (sel || a.status !== 'ok') {
        ctx.strokeStyle = a.status === 'warn' ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 12);
        ctx.stroke();
      }

      const vg = ctx.createLinearGradient(x, y, x + w, y);
      vg.addColorStop(0, '#475569');
      vg.addColorStop(0.32, '#e2e8f0');
      vg.addColorStop(0.65, '#94a3b8');
      vg.addColorStop(1, '#334155');
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, w * 0.45);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Cutaway Sight-Glass Window with Glowing Liquid
      const wx = x + w * 0.24;
      const wy = y + h * 0.18;
      const ww = w * 0.52;
      const wh = h * 0.64;
      ctx.fillStyle = '#07101c';
      ctx.beginPath();
      ctx.roundRect(wx, wy, ww, wh, 8);
      ctx.fill();

      const lh = Math.max(8, (a.levelPct / 100) * (wh - 4));
      const ly = wy + wh - 2 - lh;
      const isLow = a.id === 'SEP-01';
      const lg = ctx.createLinearGradient(wx, ly, wx + ww, wy + wh);
      lg.addColorStop(0, isLow ? '#38bdf8' : '#fbbf24');
      lg.addColorStop(1, isLow ? '#0284c7' : '#d97706');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(wx + 2, wy + wh - 2);
      ctx.lineTo(wx + 2, ly + Math.sin(t * 2.4) * 2);
      ctx.quadraticCurveTo(wx + ww / 2, ly - Math.sin(t * 2.4) * 3, wx + ww - 2, ly + Math.sin(t * 2.4 + 1) * 2);
      ctx.lineTo(wx + ww - 2, wy + wh - 2);
      ctx.closePath();
      ctx.fill();

      // Glass tube highlight
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(wx + ww * 0.44, wy + 6, 4, wh - 12);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(a.id, x + w / 2, y - 8);
      ctx.fillStyle = isLow ? '#38bdf8' : '#fbbf24';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.fillText(`${Math.round(a.levelPct)}% · ${a.pressureBar.toFixed(1)}b`, x + w / 2, y + h + 14);
      ctx.restore();
    };

    const drawCondenser25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: CondenserAsset,
      sel: boolean,
      t: number
    ) => {
      ctx.save();
      if (sel || a.status !== 'ok') {
        ctx.strokeStyle = a.status === 'warn' ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 8);
        ctx.stroke();
      }

      // Soft Mist Below Condenser
      if (a.running) {
        const mg = ctx.createRadialGradient(x + w / 2, y + h + 10, 4, x + w / 2, y + h + 10, w * 0.55);
        mg.addColorStop(0, 'rgba(186,230,253,0.22)');
        mg.addColorStop(1, 'rgba(186,230,253,0)');
        ctx.fillStyle = mg;
        ctx.fillRect(x - 10, y + h - 8, w + 20, 36);
      }

      const cg = ctx.createLinearGradient(x, y, x, y + h);
      cg.addColorStop(0, '#cbd5e1');
      cg.addColorStop(0.5, '#94a3b8');
      cg.addColorStop(1, '#475569');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();

      // Dual Axial Fan Shrouds
      [0.28, 0.72].forEach((fx, idx) => {
        const cx = x + w * fx;
        const cy = y + h * 0.52;
        const fr = Math.min(w * 0.19, h * 0.36);
        ctx.beginPath();
        ctx.arc(cx, cy, fr, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const rot = a.running ? t * (a.fanVfd / 14) + idx : 0;
        for (let b = 0; b < 5; b++) {
          const ang = rot + (b * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * (fr - 2), cy + Math.sin(ang) * (fr - 2));
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      });

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(a.id, x, y - 8);
      ctx.fillStyle = a.status === 'warn' ? '#fbbf24' : '#38bdf8';
      ctx.font = '600 10px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${a.outletTemp.toFixed(1)}°C · ${Math.round(a.fanVfd)}%`, x + w, y - 8);
      ctx.restore();
    };

    const drawChamber25D = (
      x: number,
      y: number,
      w: number,
      h: number,
      a: ChamberAsset,
      sel: boolean
    ) => {
      ctx.save();
      if (sel || a.status !== 'ok') {
        ctx.strokeStyle = a.status === 'warn' ? '#f59e0b' : '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(x - 5, y - 5, w + 10, h + 10, 8);
        ctx.stroke();
      }

      // Outer Insulated Cold-Room Frame
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();

      // Interior Cutaway
      ctx.fillStyle = '#111a27';
      ctx.fillRect(x + 6, y + 6, w - 12, h - 12);

      // Ceiling Evaporator Unit
      ctx.fillStyle = a.defrost ? '#ea580c' : '#94a3b8';
      ctx.beginPath();
      ctx.roundRect(x + w * 0.22, y + 11, w * 0.56, 16, 3);
      ctx.fill();

      // Pallet Racks on Left & Right
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(x + 12, y + 34, 3, h - 44);
      ctx.fillRect(x + w - 15, y + 34, 3, h - 44);
      ctx.fillStyle = '#b48a5a';
      for (let lv = 0; lv < 2; lv++) {
        ctx.fillRect(x + 16, y + h - 24 - lv * 22, 16, 14);
        ctx.fillRect(x + w - 32, y + h - 24 - lv * 22, 16, 14);
      }

      // Temperature Center Readout Badge
      ctx.fillStyle = 'rgba(12, 22, 36, 0.92)';
      ctx.beginPath();
      ctx.roundRect(x + w * 0.16, y + h * 0.44, w * 0.68, 28, 6);
      ctx.fill();
      ctx.strokeStyle = a.doorOpen ? '#f59e0b' : '#38bdf8';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = a.doorOpen ? '#fbbf24' : '#f8fafc';
      ctx.font = '700 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${a.temp.toFixed(1)}°C`, x + w / 2, y + h * 0.44 + 19);

      // Label
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px Inter, sans-serif';
      ctx.fillText(a.id + (a.doorOpen ? ' · PUERTA' : ''), x + w / 2, y + h + 15);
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
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const state = usePlantStore.getState();
        const t = performance.now() / 1000;
        const assetMap = Object.fromEntries(state.assets.map((a) => [a.id, a])) as Record<string, PlantAsset>;

        // Deep Matte Blueprint Background + Subtle Micro-Grid
        ctx.fillStyle = '#0d141f';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.055)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < w; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
          ctx.stroke();
        }
        for (let gy = 0; gy < h; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }

        const hits: HitBox[] = [];
        const isPortrait = w < 640;

        if (!isPortrait) {
          // LANDSCAPE DESKTOP SYNOPTIC (Matches concept render #2!)
          const cW = Math.min(176, w * 0.19);
          const cH = Math.min(82, h * 0.16);
          const cX = w * 0.055;
          const compIds = ['COMP-01', 'COMP-02', 'COMP-03'];
          const compYs = [h * 0.14, h * 0.42, h * 0.69];

          const sepBox = { x: w * 0.38, y: h * 0.34, w: Math.min(72, w * 0.072), h: Math.min(185, h * 0.36) };
          const recBox = { x: w * 0.51, y: h * 0.42, w: Math.min(72, w * 0.072), h: Math.min(175, h * 0.34) };
          const cdW = Math.min(164, w * 0.175);
          const cdH = Math.min(78, h * 0.15);
          const cd1 = { x: w * 0.61, y: h * 0.11, w: cdW, h: cdH };
          const cd2 = { x: w * 0.805, y: h * 0.11, w: cdW, h: cdH };

          const chW = Math.min(156, w * 0.165);
          const chH = Math.min(150, h * 0.28);
          const ch1 = { x: w * 0.625, y: h * 0.54, w: chW, h: chH };
          const ch2 = { x: w * 0.81, y: h * 0.54, w: chW, h: chH };

          // Pipes (drawn behind machinery)
          const showF = state.pidShowFlow;
          // Hot gas discharge (red)
          drawPipe(
            [
              [cX + cW * 0.82, compYs[0] + cH * 0.25],
              [w * 0.32, compYs[0] + cH * 0.25],
              [w * 0.32, cd1.y + cdH * 0.35],
              [cd1.x, cd1.y + cdH * 0.35]
            ],
            '#b91c1c',
            '#fca5a5',
            7,
            1.4,
            t,
            showF
          );
          drawPipe(
            [
              [cX + cW * 0.82, compYs[1] + cH * 0.25],
              [w * 0.32, compYs[1] + cH * 0.25],
              [w * 0.32, compYs[0] + cH * 0.25]
            ],
            '#b91c1c',
            '#fca5a5',
            7,
            1.2,
            t,
            showF
          );
          drawPipe(
            [
              [cd1.x + cdW, cd1.y + cdH * 0.35],
              [cd2.x, cd2.y + cdH * 0.35]
            ],
            '#b91c1c',
            '#fca5a5',
            6,
            1.2,
            t,
            showF
          );

          // High-pressure liquid (amber) COND -> REC -> SEP
          drawPipe(
            [
              [cd1.x + cdW * 0.5, cd1.y + cdH],
              [cd1.x + cdW * 0.5, recBox.y - 26],
              [recBox.x + recBox.w / 2, recBox.y - 26],
              [recBox.x + recBox.w / 2, recBox.y]
            ],
            '#b45309',
            '#fde68a',
            6.5,
            1.0,
            t,
            showF
          );
          drawPipe(
            [
              [recBox.x, recBox.y + recBox.h * 0.78],
              [sepBox.x + sepBox.w / 2, recBox.y + recBox.h * 0.78],
              [sepBox.x + sepBox.w / 2, sepBox.y + sepBox.h]
            ],
            '#b45309',
            '#fde68a',
            6,
            0.9,
            t,
            showF
          );

          // Cold pumped liquid (cyan) SEP -> CHAMBERS
          drawPipe(
            [
              [sepBox.x + sepBox.w, sepBox.y + sepBox.h * 0.72],
              [w * 0.6, sepBox.y + sepBox.h * 0.72],
              [w * 0.6, ch1.y - 24],
              [ch1.x + chW / 2, ch1.y - 24],
              [ch1.x + chW / 2, ch1.y]
            ],
            '#0284c7',
            '#7dd3fc',
            7,
            1.2,
            t,
            showF
          );
          drawPipe(
            [
              [ch1.x + chW / 2, ch1.y - 24],
              [ch2.x + chW / 2, ch1.y - 24],
              [ch2.x + chW / 2, ch2.y]
            ],
            '#0284c7',
            '#7dd3fc',
            6.5,
            1.1,
            t,
            showF
          );

          // Suction return (steel blue) CHAMBERS -> SEP -> COMPRESSORS
          drawPipe(
            [
              [ch2.x + chW, ch2.y + 36],
              [w * 0.985, ch2.y + 36],
              [w * 0.985, cd1.y + cdH + 28],
              [sepBox.x + sepBox.w / 2, cd1.y + cdH + 28],
              [sepBox.x + sepBox.w / 2, sepBox.y]
            ],
            '#334155',
            '#93c5fd',
            7.5,
            1.1,
            t,
            showF
          );
          drawPipe(
            [
              [sepBox.x, sepBox.y + 28],
              [w * 0.28, sepBox.y + 28],
              [w * 0.28, compYs[2] + cH * 0.45],
              [cX + cW * 0.82, compYs[2] + cH * 0.45]
            ],
            '#334155',
            '#93c5fd',
            7,
            1.0,
            t,
            showF
          );

          // Draw Machinery
          compIds.forEach((id, i) => {
            const a = assetMap[id] as CompressorAsset;
            drawCompressor25D(cX, compYs[i], cW, cH, a, state.selectedId === id, t);
            hits.push({ id, x: cX, y: compYs[i], w: cW, h: cH });
          });

          drawVessel25D(sepBox.x, sepBox.y, sepBox.w, sepBox.h, assetMap['SEP-01'] as VesselAsset, state.selectedId === 'SEP-01', t);
          hits.push({ id: 'SEP-01', ...sepBox });

          drawVessel25D(recBox.x, recBox.y, recBox.w, recBox.h, assetMap['REC-01'] as VesselAsset, state.selectedId === 'REC-01', t);
          hits.push({ id: 'REC-01', ...recBox });

          drawCondenser25D(cd1.x, cd1.y, cd1.w, cd1.h, assetMap['COND-01'] as CondenserAsset, state.selectedId === 'COND-01', t);
          hits.push({ id: 'COND-01', ...cd1 });

          drawCondenser25D(cd2.x, cd2.y, cd2.w, cd2.h, assetMap['COND-02'] as CondenserAsset, state.selectedId === 'COND-02', t);
          hits.push({ id: 'COND-02', ...cd2 });

          drawChamber25D(ch1.x, ch1.y, ch1.w, ch1.h, assetMap['CAM-01'] as ChamberAsset, state.selectedId === 'CAM-01');
          hits.push({ id: 'CAM-01', ...ch1 });

          drawChamber25D(ch2.x, ch2.y, ch2.w, ch2.h, assetMap['CAM-02'] as ChamberAsset, state.selectedId === 'CAM-02');
          hits.push({ id: 'CAM-02', ...ch2 });

          // Analog Pressure Gauges
          if (state.pidShowTags) {
            drawGauge(w * 0.32, compYs[0] + cH * 0.25, state.highPressureBar, 0, 20, 'b');
            drawGauge(w * 0.57, cd1.y + cdH * 0.35, state.highPressureBar, 0, 20, 'b');
            drawGauge(w * 0.35, sepBox.y + 12, state.lowPressureBar, 0, 6, 'b');
          }
        } else {
          // MOBILE PORTRAIT SYNOPTIC (Vertical 4-zone industrial flow!)
          const pad = 16;
          const half = (w - pad * 3) / 2;
          const row1Y = 34;
          const row2Y = h * 0.25;
          const row3Y = h * 0.51;
          const row4Y = h * 0.74;

          drawPipe(
            [
              [w * 0.5, row1Y + 62],
              [w * 0.5, row4Y]
            ],
            '#334155',
            '#7dd3fc',
            6,
            1.1,
            t,
            state.pidShowFlow
          );

          drawCondenser25D(pad, row1Y, half, 62, assetMap['COND-01'] as CondenserAsset, state.selectedId === 'COND-01', t);
          hits.push({ id: 'COND-01', x: pad, y: row1Y, w: half, h: 62 });
          drawCondenser25D(pad * 2 + half, row1Y, half, 62, assetMap['COND-02'] as CondenserAsset, state.selectedId === 'COND-02', t);
          hits.push({ id: 'COND-02', x: pad * 2 + half, y: row1Y, w: half, h: 62 });

          drawCompressor25D(pad, row2Y, half, 68, assetMap['COMP-01'] as CompressorAsset, state.selectedId === 'COMP-01', t);
          hits.push({ id: 'COMP-01', x: pad, y: row2Y, w: half, h: 68 });
          drawCompressor25D(pad * 2 + half, row2Y, half, 68, assetMap['COMP-02'] as CompressorAsset, state.selectedId === 'COMP-02', t);
          hits.push({ id: 'COMP-02', x: pad * 2 + half, y: row2Y, w: half, h: 68 });

          drawVessel25D(w * 0.22, row3Y, 58, 108, assetMap['SEP-01'] as VesselAsset, state.selectedId === 'SEP-01', t);
          hits.push({ id: 'SEP-01', x: w * 0.22, y: row3Y, w: 58, h: 108 });
          drawVessel25D(w * 0.62, row3Y, 58, 108, assetMap['REC-01'] as VesselAsset, state.selectedId === 'REC-01', t);
          hits.push({ id: 'REC-01', x: w * 0.62, y: row3Y, w: 58, h: 108 });

          drawChamber25D(pad, row4Y, half, 104, assetMap['CAM-01'] as ChamberAsset, state.selectedId === 'CAM-01');
          hits.push({ id: 'CAM-01', x: pad, y: row4Y, w: half, h: 104 });
          drawChamber25D(pad * 2 + half, row4Y, half, 104, assetMap['CAM-02'] as ChamberAsset, state.selectedId === 'CAM-02');
          hits.push({ id: 'CAM-02', x: pad * 2 + half, y: row4Y, w: half, h: 104 });
        }

        hitBoxesRef.current = hits;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hit = hitBoxesRef.current.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) selectAsset(hit.id, false, true);
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={handlePointerDown}
      className="w-full h-full block cursor-pointer"
    />
  );
}

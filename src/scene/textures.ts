import * as THREE from 'three';

export interface IndustrialTextureSet {
  floorMap: THREE.CanvasTexture;
  floorRoughness: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  steelMap: THREE.CanvasTexture;
  steelBump: THREE.CanvasTexture;
  panelMap: THREE.CanvasTexture;
  panelBump: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  plcMap: THREE.CanvasTexture;
  plcEmissive: THREE.CanvasTexture;
  cargoMap: THREE.CanvasTexture;
}

let cachedTextures: IndustrialTextureSet | null = null;

function createPrng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatX > 1 || repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function getIndustrialTextures(): IndustrialTextureSet {
  if (cachedTextures) return cachedTextures;
  const rnd = createPrng(2026);

  // 1) INDUSTRIAL EPOXY CONCRETE FLOOR (Neutral charcoal troweled concrete + roughness variation + joints)
  const [fC, fG] = makeCanvas(512);
  const [fRC, fRG] = makeCanvas(512);
  const [fBC, fBG] = makeCanvas(512);

  fG.fillStyle = '#4a4f56';
  fG.fillRect(0, 0, 512, 512);
  fRG.fillStyle = '#888888'; // realistic satin-matte troweled epoxy concrete
  fRG.fillRect(0, 0, 512, 512);
  fBG.fillStyle = '#808080';
  fBG.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 320; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 18 + rnd() * 72;
    const v = Math.round(54 + rnd() * 44);
    const gr = fG.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v + 2},${v + 3},0.28)`);
    gr.addColorStop(1, `rgba(${v},${v + 2},${v + 3},0)`);
    fG.fillStyle = gr;
    fG.fillRect(x - r, y - r, r * 2, r * 2);

    const rv = Math.round(70 + rnd() * 125);
    const rgr = fRG.createRadialGradient(x, y, 2, x, y, r);
    rgr.addColorStop(0, `rgba(${rv},${rv},${rv},0.42)`);
    rgr.addColorStop(1, `rgba(${rv},${rv},${rv},0)`);
    fRG.fillStyle = rgr;
    fRG.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 5500; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const sz = 1 + rnd() * 2.2;
    const light = rnd() > 0.5;
    fG.fillStyle = light ? 'rgba(190,196,204,0.12)' : 'rgba(18,20,24,0.18)';
    fG.fillRect(x, y, sz, sz);
    fBG.fillStyle = light ? 'rgba(185,185,185,0.28)' : 'rgba(85,85,85,0.28)';
    fBG.fillRect(x, y, sz, sz);
  }

  // Subtle forklift tire wear tracks
  fG.strokeStyle = 'rgba(20,22,26,0.24)';
  fG.lineWidth = 10;
  fG.beginPath();
  fG.moveTo(0, 148);
  fG.lineTo(512, 152);
  fG.moveTo(0, 178);
  fG.lineTo(512, 182);
  fG.stroke();

  fRG.strokeStyle = 'rgba(185,185,185,0.4)';
  fRG.lineWidth = 10;
  fRG.beginPath();
  fRG.moveTo(0, 148);
  fRG.lineTo(512, 152);
  fRG.moveTo(0, 178);
  fRG.lineTo(512, 182);
  fRG.stroke();

  // Expansion concrete slab saw-cut joints (2x2 grid)
  [fG, fBG].forEach((ctx, idx) => {
    ctx.strokeStyle = idx === 0 ? 'rgba(14,16,20,0.68)' : 'rgba(16,16,16,0.95)';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(1.5, 1.5, 509, 509);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  });

  // 2) BRUSHED STAINLESS STEEL & RIVETED CLADDING
  const [sC, sG] = makeCanvas(512);
  const [sBC, sBG] = makeCanvas(512);
  sG.fillStyle = '#cfd7df';
  sG.fillRect(0, 0, 512, 512);
  sBG.fillStyle = '#808080';
  sBG.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const v = Math.round(190 + (rnd() - 0.5) * 34);
    sG.fillStyle = `rgba(${v},${v + 3},${v + 6},0.4)`;
    sG.fillRect(0, y, 512, 1);
    const bv = Math.round(128 + (rnd() - 0.5) * 36);
    sBG.fillStyle = `rgb(${bv},${bv},${bv})`;
    sBG.fillRect(0, y, 512, 1);
  }
  [128, 256, 384].forEach((sy) => {
    sG.fillStyle = 'rgba(30,38,48,0.38)';
    sG.fillRect(0, sy, 512, 2.5);
    sG.fillStyle = 'rgba(255,255,255,0.32)';
    sG.fillRect(0, sy + 2.5, 512, 1.5);
    sBG.fillStyle = '#242424';
    sBG.fillRect(0, sy, 512, 3);
    for (let rx = 16; rx < 512; rx += 32) {
      sG.beginPath();
      sG.arc(rx, sy - 8, 2.4, 0, Math.PI * 2);
      sG.fillStyle = 'rgba(50,60,72,0.5)';
      sG.fill();
      sBG.beginPath();
      sBG.arc(rx, sy - 8, 2.4, 0, Math.PI * 2);
      sBG.fillStyle = '#e5e5e5';
      sBG.fill();
    }
  });

  // 3) INSULATED COLD-ROOM SANDWICH PANEL (micro-ribs + vertical lock joints)
  const [pC, pG] = makeCanvas(512);
  const [pBC, pBG] = makeCanvas(512);
  pG.fillStyle = '#dce3eb';
  pG.fillRect(0, 0, 512, 512);
  pBG.fillStyle = '#808080';
  pBG.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 16) {
    const gr = pG.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, '#c0cad4');
    gr.addColorStop(0.25, '#eef4f9');
    gr.addColorStop(0.75, '#d8e0e8');
    gr.addColorStop(1, '#a9b4c2');
    pG.fillStyle = gr;
    pG.fillRect(x, 0, 16, 512);

    const bgr = pBG.createLinearGradient(x, 0, x + 16, 0);
    bgr.addColorStop(0, '#555555');
    bgr.addColorStop(0.3, '#c8c8c8');
    bgr.addColorStop(0.8, '#959595');
    bgr.addColorStop(1, '#454545');
    pBG.fillStyle = bgr;
    pBG.fillRect(x, 0, 16, 512);
  }
  [0, 256].forEach((px) => {
    pG.fillStyle = 'rgba(28,36,46,0.45)';
    pG.fillRect(px, 0, 3, 512);
    pBG.fillStyle = '#141414';
    pBG.fillRect(px, 0, 3, 512);
  });

  // 4) POURED ARCHITECTURAL CONCRETE WALL
  const [cC, cG] = makeCanvas(512);
  const [cBC, cBG] = makeCanvas(512);
  cG.fillStyle = '#626a75';
  cG.fillRect(0, 0, 512, 512);
  cBG.fillStyle = '#808080';
  cBG.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 320; i++) {
    const x = rnd() * 512;
    const y = rnd() * 512;
    const r = 12 + rnd() * 52;
    const v = Math.round(74 + rnd() * 44);
    cG.fillStyle = `rgba(${v},${v + 3},${v + 7},0.18)`;
    cG.beginPath();
    cG.arc(x, y, r, 0, Math.PI * 2);
    cG.fill();
  }
  [128, 256, 384].forEach((sy) => {
    cG.fillStyle = 'rgba(22,26,32,0.42)';
    cG.fillRect(0, sy, 512, 2);
    cBG.fillStyle = '#252525';
    cBG.fillRect(0, sy, 512, 2.5);
    for (let tx = 64; tx < 512; tx += 128) {
      cG.beginPath();
      cG.arc(tx, sy - 64, 4.2, 0, Math.PI * 2);
      cG.fillStyle = 'rgba(20,24,30,0.55)';
      cG.fill();
      cBG.beginPath();
      cBG.arc(tx, sy - 64, 4.2, 0, Math.PI * 2);
      cBG.fillStyle = '#181818';
      cBG.fill();
    }
  });

  // 5) REAL STAINLESS PLC / VFD CONTROL CABINET FRONT (Albedo + Emissive Map for Bloom!)
  const [plcC, plcG] = makeCanvas(512);
  const [plcEC, plcEG] = makeCanvas(512);

  plcG.fillStyle = '#bcc6d0';
  plcG.fillRect(0, 0, 512, 512);
  plcEG.fillStyle = '#000000';
  plcEG.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    plcG.fillStyle = `rgba(255,255,255,${(rnd() * 0.08).toFixed(2)})`;
    plcG.fillRect(0, y, 512, 1);
  }
  plcG.strokeStyle = '#334155';
  plcG.lineWidth = 10;
  plcG.strokeRect(12, 12, 488, 488);

  // Recessed HMI Bezel + Dark Display
  plcG.fillStyle = '#1e293b';
  plcG.fillRect(58, 42, 396, 212);
  plcG.fillStyle = '#061324';
  plcG.fillRect(72, 56, 368, 184);

  // Draw glowing HMI telemetry UI on BOTH albedo and emissive maps!
  [plcG, plcEG].forEach((g) => {
    g.fillStyle = '#0ea5e9';
    g.fillRect(72, 56, 368, 22);
    g.fillStyle = '#38bdf8';
    g.fillRect(88, 94, 110, 42);
    g.fillStyle = '#0b2540';
    g.fillRect(208, 94, 214, 42);
    g.fillStyle = '#22c55e';
    g.fillRect(218, 106, 146, 18);
    g.strokeStyle = '#38bdf8';
    g.lineWidth = 3.5;
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const px = 88 + i * 16.5;
      const py = 196 + Math.sin(i * 0.65) * 18;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  });

  // Illuminated pilot lamps
  ['#22c55e', '#38bdf8', '#f59e0b'].forEach((col, i) => {
    const lx = 98 + i * 62;
    const ly = 296;
    plcG.beginPath();
    plcG.arc(lx, ly, 15, 0, Math.PI * 2);
    plcG.fillStyle = '#334155';
    plcG.fill();
    [plcG, plcEG].forEach((g) => {
      g.beginPath();
      g.arc(lx, ly, 10, 0, Math.PI * 2);
      g.fillStyle = col;
      g.fill();
    });
  });

  // Red E-Stop Mushroom Button on Yellow Collar
  plcG.fillStyle = '#eab308';
  plcG.fillRect(342, 266, 68, 68);
  plcG.beginPath();
  plcG.arc(376, 300, 22, 0, Math.PI * 2);
  plcG.fillStyle = '#dc2626';
  plcG.fill();

  // Yellow High-Voltage Warning Triangle
  plcG.beginPath();
  plcG.moveTo(96, 360);
  plcG.lineTo(136, 430);
  plcG.lineTo(56, 430);
  plcG.closePath();
  plcG.fillStyle = '#eab308';
  plcG.fill();
  plcG.strokeStyle = '#0f172a';
  plcG.lineWidth = 4;
  plcG.stroke();

  // Cooling Louvers
  for (let ly = 370; ly < 465; ly += 14) {
    plcG.fillStyle = '#1e293b';
    plcG.fillRect(176, ly, 250, 6);
    plcG.fillStyle = '#e2e8f0';
    plcG.fillRect(176, ly + 6, 250, 2);
  }

  // 6) SHRINK-WRAPPED LOGISTICS CARGO CARTONS
  const [kC, kG] = makeCanvas(512);
  kG.fillStyle = '#a48766';
  kG.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const x = col * 170 + 3;
      const y = row * 128 + 3;
      const w = 164;
      const h = 122;
      const shade = Math.round(145 + rnd() * 32);
      kG.fillStyle = `rgb(${shade + 14},${shade - 2},${shade - 28})`;
      kG.fillRect(x, y, w, h);
      kG.strokeStyle = 'rgba(55,36,18,0.65)';
      kG.lineWidth = 3;
      kG.strokeRect(x, y, w, h);
      kG.fillStyle = 'rgba(225,205,175,0.45)';
      kG.fillRect(x + w / 2 - 10, y, 20, h);
      kG.fillStyle = '#eef2f6';
      kG.fillRect(x + 14, y + 16, 52, 34);
      kG.fillStyle = '#1e293b';
      for (let b = 0; b < 9; b++) kG.fillRect(x + 18 + b * 5, y + 24, b % 2 ? 2.5 : 1.5, 18);
    }
  }
  const wg = kG.createLinearGradient(0, 0, 512, 512);
  wg.addColorStop(0.2, 'rgba(255,255,255,0)');
  wg.addColorStop(0.35, 'rgba(220,238,255,0.24)');
  wg.addColorStop(0.45, 'rgba(255,255,255,0)');
  wg.addColorStop(0.7, 'rgba(220,238,255,0.18)');
  wg.addColorStop(0.82, 'rgba(255,255,255,0)');
  kG.fillStyle = wg;
  kG.fillRect(0, 0, 512, 512);

  cachedTextures = {
    floorMap: finalizeTex(fC, 14, 14, true),
    floorRoughness: finalizeTex(fRC, 14, 14, false),
    floorBump: finalizeTex(fBC, 14, 14, false),
    steelMap: finalizeTex(sC, 2, 2, true),
    steelBump: finalizeTex(sBC, 2, 2, false),
    panelMap: finalizeTex(pC, 2, 1, true),
    panelBump: finalizeTex(pBC, 2, 1, false),
    concreteMap: finalizeTex(cC, 6, 1, true),
    concreteBump: finalizeTex(cBC, 6, 1, false),
    plcMap: finalizeTex(plcC, 1, 1, true),
    plcEmissive: finalizeTex(plcEC, 1, 1, true),
    cargoMap: finalizeTex(kC, 1, 1, true)
  };

  return cachedTextures;
}

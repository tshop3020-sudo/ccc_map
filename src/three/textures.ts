import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createFootballFieldTexture(
  anisotropy: number,
  labelText = 'ลาน 10 ปี'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Mowed grass stripes
  const stripes = 12;
  const stripeW = canvas.width / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f38' : '#287e31';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Pitch markings
  const pad = 44;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;

  // Outer boundary
  ctx.strokeRect(pad, pad, w, h);

  // Halfway line
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, pad);
  ctx.lineTo(canvas.width / 2, pad + h);
  ctx.stroke();

  // Center circle
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 105, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right penalty areas
  const penW = 145;
  const penH = 380;
  const penY = (canvas.height - penH) / 2;
  ctx.strokeRect(pad, penY, penW, penH);
  ctx.strokeRect(canvas.width - pad - penW, penY, penW, penH);

  // Goal areas
  const goalW = 55;
  const goalH = 180;
  const goalY = (canvas.height - goalH) / 2;
  ctx.strokeRect(pad, goalY, goalW, goalH);
  ctx.strokeRect(canvas.width - pad - goalW, goalY, goalW, goalH);

  // Penalty arcs
  ctx.beginPath();
  ctx.arc(pad + 108, canvas.height / 2, 75, -0.72, 0.72);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(canvas.width - pad - 108, canvas.height / 2, 75, Math.PI - 0.72, Math.PI + 0.72);
  ctx.stroke();

  // Subtle painted turf label matching reference map
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 42px "Prompt", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width / 2, canvas.height * 0.78);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createBasketballCourtTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Teal/sky blue outer apron
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Playing surface
  const pad = 42;
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);

  // Red/orange painted keys & center circle
  ctx.fillStyle = '#dc2626';
  const keyW = 140;
  const keyH = 135;
  ctx.fillRect((canvas.width - keyW) / 2, pad, keyW, keyH);
  ctx.fillRect((canvas.width - keyW) / 2, canvas.height - pad - keyH, keyW, keyH);

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 62, 0, Math.PI * 2);
  ctx.fill();

  // White court lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(pad, pad, canvas.width - pad * 2, canvas.height - pad * 2);

  // Center line
  ctx.beginPath();
  ctx.moveTo(pad, canvas.height / 2);
  ctx.lineTo(canvas.width - pad, canvas.height / 2);
  ctx.stroke();

  // Center circle outline
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();

  // 3-point arcs
  ctx.beginPath();
  ctx.arc(canvas.width / 2, pad + 35, 165, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height - pad - 35, 165, Math.PI + 0.15, -0.15);
  ctx.stroke();

  // Key outlines
  ctx.strokeRect((canvas.width - keyW) / 2, pad, keyW, keyH);
  ctx.strokeRect((canvas.width - keyW) / 2, canvas.height - pad - keyH, keyW, keyH);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createRoadTexture(
  anisotropy: number,
  lanes = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Asphalt base
  ctx.fillStyle = '#4b5563';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt grain
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge solid lines
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);

  // Center dashed line
  ctx.fillStyle = lanes > 2 ? '#facc15' : '#f3f4f6';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(252, y, 8, 36);
  }

  if (lanes > 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(132, y, 5, 30);
      ctx.fillRect(375, y, 5, 30);
    }
  }

  const tex = finalizeColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createEntranceSignTexture(
  anisotropy: number,
  emissiveMode = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  if (emissiveMode) {
    ctx.fillStyle = '#091534';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 64px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่', canvas.width / 2, canvas.height * 0.46, canvas.width - 96);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 24px "Prompt", sans-serif';
    ctx.fillText('CHIANG MAI COMMERCIAL TECHNOLOGICAL COLLEGE', canvas.width / 2, canvas.height * 0.77, canvas.width - 120);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(1, '#172554');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Gold inner border
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

    // Main Thai school sign text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px "Prompt", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('วิทยาลัยเทคโนโลยีพณิชยการเชียงใหม่', canvas.width / 2, canvas.height * 0.46, canvas.width - 96);

    ctx.fillStyle = '#fcd34d';
    ctx.font = '600 24px "Prompt", sans-serif';
    ctx.fillText('CHIANG MAI COMMERCIAL TECHNOLOGICAL COLLEGE', canvas.width / 2, canvas.height * 0.77, canvas.width - 120);
  }

  return finalizeColorTexture(canvas, anisotropy);
}

export function createThaiFlagTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 300;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;

  // 1:1:2:1:1 proportions (6 bands)
  const h = canvas.height / 6;
  ctx.fillStyle = '#a51931'; // Red
  ctx.fillRect(0, 0, 300, h);
  ctx.fillStyle = '#f4f5f8'; // White
  ctx.fillRect(0, h, 300, h);
  ctx.fillStyle = '#2d2a4a'; // Navy Blue (2 units)
  ctx.fillRect(0, h * 2, 300, h * 2);
  ctx.fillStyle = '#f4f5f8'; // White
  ctx.fillRect(0, h * 4, 300, h);
  ctx.fillStyle = '#a51931'; // Red
  ctx.fillRect(0, h * 5, 300, h);

  return finalizeColorTexture(canvas, anisotropy);
}

export function createRoofTexture(
  baseHex: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle ribbed roof tile pattern
  ctx.fillStyle = 'rgba(0,0,0,0.09)';
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 0, 4, 256);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }

  const tex = finalizeColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

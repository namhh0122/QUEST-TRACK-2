// 그림 파일 없이 코드로 그리는 무늬(나무 결, 포장지, 러그, 창밖 밤하늘).
import * as THREE from 'three';

// 매번 같은 무늬가 나오도록 씨앗이 있는 난수
export function rng(seed = 1) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

function woodGrain(g, x, y, w, h, r, horizontal) {
  for (let k = 0; k < 16; k++) {
    g.strokeStyle = `rgba(45, 22, 8, ${0.06 + r() * 0.12})`;
    g.lineWidth = 0.8 + r() * 1.6;
    g.beginPath();
    if (horizontal) {
      const yy = y + r() * h;
      g.moveTo(x, yy);
      g.bezierCurveTo(x + w * 0.33, yy + (r() - 0.5) * 6, x + w * 0.66, yy + (r() - 0.5) * 6, x + w, yy);
    } else {
      const xx = x + r() * w;
      g.moveTo(xx, y);
      g.bezierCurveTo(xx + (r() - 0.5) * 6, y + h * 0.33, xx + (r() - 0.5) * 6, y + h * 0.66, xx, y + h);
    }
    g.stroke();
  }
  // 옹이
  if (r() < 0.35) {
    const kx = x + r() * w, ky = y + r() * h;
    g.fillStyle = 'rgba(60, 28, 10, .45)';
    g.beginPath(); g.ellipse(kx, ky, horizontal ? 9 : 4, horizontal ? 4 : 9, 0, 0, Math.PI * 2); g.fill();
  }
}

// 바닥: 가로로 깔린 나무 마루. 한 장이 2m × 2m.
export const woodFloor = () => once('floor', () => canvasTexture(1024, 1024, (g, w, h) => {
  const r = rng(7);
  const rows = 10, ph = h / rows;
  for (let i = 0; i < rows; i++) {
    let x = -r() * 300;
    while (x < w) {
      const len = 260 + r() * 340;
      const c = [112 + r() * 34, 64 + r() * 20, 32 + r() * 14].map((v) => v | 0);
      g.fillStyle = `rgb(${c})`;
      g.fillRect(x, i * ph, len, ph);
      woodGrain(g, x, i * ph, len, ph, r, true);
      g.fillStyle = 'rgba(30, 14, 4, .85)';
      g.fillRect(x, i * ph, 3, ph);
      x += len;
    }
    g.fillStyle = 'rgba(30, 14, 4, .75)';
    g.fillRect(0, i * ph, w, 3);
  }
}));

// 벽: 세로로 세운 밝은 소나무 판자. 한 장이 1.2m × 2.4m.
export const woodWall = () => once('wall', () => canvasTexture(512, 1024, (g, w, h) => {
  const r = rng(21);
  const boards = 4, bw = w / boards;
  for (let i = 0; i < boards; i++) {
    const c = [176 + r() * 26, 118 + r() * 20, 66 + r() * 16].map((v) => v | 0);
    g.fillStyle = `rgb(${c})`;
    g.fillRect(i * bw, 0, bw, h);
    woodGrain(g, i * bw, 0, bw, h, r, false);
    g.fillStyle = 'rgba(70, 36, 14, .8)';
    g.fillRect(i * bw, 0, 4, h);
    g.fillStyle = 'rgba(255, 220, 170, .15)';
    g.fillRect(i * bw + 4, 0, 2, h);
  }
}));

// 천장: 어두운 나무 판자
export const woodCeiling = () => once('ceiling', () => canvasTexture(512, 512, (g, w, h) => {
  const r = rng(5);
  const rows = 4, ph = h / rows;
  for (let i = 0; i < rows; i++) {
    const c = [86 + r() * 20, 50 + r() * 12, 26 + r() * 8].map((v) => v | 0);
    g.fillStyle = `rgb(${c})`;
    g.fillRect(0, i * ph, w, ph);
    woodGrain(g, 0, i * ph, w, ph, r, true);
    g.fillStyle = 'rgba(20, 8, 2, .8)';
    g.fillRect(0, i * ph, w, 3);
  }
}));

// 가구용 나무 (탁자, 선반)
export const woodFurniture = () => once('furniture', () => canvasTexture(256, 256, (g, w, h) => {
  const r = rng(13);
  g.fillStyle = '#8a5530';
  g.fillRect(0, 0, w, h);
  woodGrain(g, 0, 0, w, h, r, true);
  woodGrain(g, 0, 0, w, h, r, true);
}));

// 벽돌 (벽난로)
export const bricks = () => once('bricks', () => canvasTexture(256, 256, (g, w, h) => {
  const r = rng(3);
  g.fillStyle = '#5a3a2c';
  g.fillRect(0, 0, w, h);
  const bh = 32, bw = 64;
  for (let row = 0; row < h / bh; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -bw; x < w + bw; x += bw) {
      const c = [140 + r() * 40, 58 + r() * 20, 40 + r() * 14].map((v) => v | 0);
      g.fillStyle = `rgb(${c})`;
      g.fillRect(x + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
}));

// 포장지: kind = 'stripe' | 'dot' | 'check' | 'star' | 'plain'
export function wrappingPaper(bg, fg, kind) {
  return once(`paper-${bg}-${fg}-${kind}`, () => canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.strokeStyle = fg;
    if (kind === 'stripe') {
      g.lineWidth = 18;
      for (let x = -w; x < w * 2; x += 56) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, h); g.stroke(); }
    } else if (kind === 'dot') {
      for (let y = 0; y < h; y += 42) for (let x = (y / 42) % 2 ? 21 : 0; x < w + 21; x += 42) {
        g.beginPath(); g.arc(x, y + 21, 8, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === 'check') {
      g.globalAlpha = 0.5;
      for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h);
      for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 32);
    } else if (kind === 'star') {
      for (let y = 0; y < h; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x < w + 32; x += 64) star(g, x, y + 32, 12, 5);
    }
  }));
}

function star(g, cx, cy, R, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? r : R;
    g.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
  }
  g.closePath(); g.fill();
}

// 벽난로 앞 러그
export const rug = () => once('rug', () => canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#8e1f26'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8c27a'; g.lineWidth = 10; g.strokeRect(24, 24, w - 48, h - 48);
  g.strokeStyle = '#1f5b35'; g.lineWidth = 18; g.strokeRect(52, 52, w - 104, h - 104);
  g.fillStyle = '#e8c27a';
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const x = 110 + i * 58, y = 110 + j * 58;
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore();
  }
}));

// 창밖: 눈 내리는 밤
export const nightWindow = () => once('night', () => canvasTexture(256, 384, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0b1636'); grad.addColorStop(0.75, '#22386b'); grad.addColorStop(1, '#d9e6ff');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  const r = rng(11);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.4 + r() * 0.6;
    g.beginPath(); g.arc(r() * w, r() * h * 0.85, 1 + r() * 2.2, 0, Math.PI * 2); g.fill();
  }
  // 멀리 보이는 눈 덮인 언덕
  g.globalAlpha = 1;
  g.fillStyle = '#e8f0ff';
  g.beginPath(); g.moveTo(0, h);
  g.quadraticCurveTo(w * 0.3, h * 0.8, w * 0.6, h * 0.9);
  g.quadraticCurveTo(w * 0.85, h * 0.96, w, h * 0.86);
  g.lineTo(w, h); g.fill();
}));

// 글씨 판
export function signTexture(text, { bg = '#5a2e14', fg = '#ffe2a8', border = '#c9973f', w = 1024, h = 256 } = {}) {
  return once(`sign-${text}`, () => canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = border; g.lineWidth = 16; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = fg;
    g.font = `bold ${Math.floor(h * 0.42)}px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 4);
  }));
}

// 창고 바닥: 편의점 같은 밝은 타일. 한 장이 1.2m × 1.2m (타일 4장)
export const tileFloor = () => once('tile', () => canvasTexture(512, 512, (g, w, h) => {
  const r = rng(17);
  const n = 2, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = (i + j) % 2 ? 236 : 222;
    const c = v + ((r() * 8) | 0);
    g.fillStyle = `rgb(${c}, ${c - 6}, ${c - 16})`;
    g.fillRect(i * s, j * s, s, s);
  }
  g.strokeStyle = 'rgba(120, 100, 80, .5)';
  g.lineWidth = 4;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke();
  }
}));

// 레일 벨트: 어두운 고무에 금색 V 무늬. 세로(v) 한 장이 0.5m
export const beltTexture = () => once('belt', () => {
  const t = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#2b2522'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8a944'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(10, h * 0.75); g.lineTo(w / 2, h * 0.35); g.lineTo(w - 10, h * 0.75); g.stroke();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 6);
  });
  return t;
});

// 사탕 지팡이 줄무늬 (레일 손잡이, 엘프 바지)
export const candyStripe = () => once('candy', () => canvasTexture(128, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d0202a'; g.lineWidth = 22;
  for (let x = -w; x < w * 2; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w, h); g.stroke(); }
}));

// 책상 위 편지
export const letterPaper = () => once('letter', () => canvasTexture(256, 320, (g, w, h) => {
  g.fillStyle = '#fbf3dd'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(80, 120, 200, .45)'; g.lineWidth = 3;
  for (let y = 70; y < h - 20; y += 26) { g.beginPath(); g.moveTo(24, y); g.lineTo(w - 24, y); g.stroke(); }
  g.fillStyle = '#b3262e';
  g.font = 'bold 30px "Malgun Gothic", sans-serif';
  g.fillText('산타 할아버지께', 24, 48);
  g.strokeStyle = 'rgba(60, 40, 30, .7)'; g.lineWidth = 4;
  const r = rng(29);
  for (let y = 66; y < h - 40; y += 26) { g.beginPath(); g.moveTo(28, y); g.lineTo(40 + r() * (w - 80), y); g.stroke(); }
  // 크레용 그림: 트리
  g.fillStyle = '#2f8a46';
  g.beginPath(); g.moveTo(w - 60, h - 90); g.lineTo(w - 90, h - 30); g.lineTo(w - 30, h - 30); g.fill();
  g.fillStyle = '#f2c230';
  g.beginPath(); g.arc(w - 60, h - 92, 7, 0, Math.PI * 2); g.fill();
}));

// 축구공
export const soccerTexture = () => once('soccer', () => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1b1b';
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const x = (i + (row % 2) * 0.5) * (w / 6) + 20, y = 22 + row * 42;
    g.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
      g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
    }
    g.fill();
  }
}));

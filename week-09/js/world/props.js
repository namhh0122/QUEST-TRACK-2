// 크리스마스 소품 만들기. 모두 THREE.Group 을 돌려주고, 바닥 가운데가 (0,0,0) 이다.
// 다른 방(창고 등)에서도 그대로 가져다 쓸 수 있다.
import * as THREE from 'three';
import { woodFurniture, wrappingPaper, nightWindow, signTexture, candyStripe, letterPaper, rng } from './textures.js';

export const COLORS = {
  red: 0xb3262e, green: 0x1f6b3a, darkGreen: 0x144a28, gold: 0xe2b14a, cream: 0xfff1d6,
  white: 0xf7f3ea, blue: 0x2f5fa8, purple: 0x6b3fa0, wood: 0x8a5530, darkWood: 0x4a2a14,
};

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = `${color}-${JSON.stringify(opts)}`;
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...opts }));
  return matCache.get(key);
}
const furnitureMat = () => mat(0xffffff, { map: woodFurniture(), roughness: 0.7 });

export function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function cyl(rt, rb, h, material, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ───────── 선물 상자 ─────────
const PAPERS = [
  ['#b3262e', '#f7e6c4', 'stripe'], ['#1f6b3a', '#e2b14a', 'dot'], ['#f2ead8', '#b3262e', 'star'],
  ['#2f5fa8', '#ffffff', 'dot'], ['#6b3fa0', '#e2b14a', 'star'], ['#c9973f', '#7a1b20', 'check'],
  ['#e8e2d0', '#1f6b3a', 'stripe'], ['#a01f2a', '#1f6b3a', 'check'],
];
const RIBBONS = [COLORS.gold, COLORS.red, COLORS.green, COLORS.white, COLORS.gold];

export function makeGift({ w = 0.4, h = 0.3, d = 0.4, paper = 0, ribbon = 0, bow = true, ribbonOn = true } = {}) {
  const g = new THREE.Group();
  g.name = 'gift';
  const [bg, fg, kind] = PAPERS[paper % PAPERS.length];
  g.add(box(w, h, d, mat(0xffffff, { map: wrappingPaper(bg, fg, kind), roughness: 0.55 }), 0, h / 2, 0));
  if (!ribbonOn) return g;
  const rm = mat(RIBBONS[ribbon % RIBBONS.length], { roughness: 0.35, metalness: 0.2 });
  const t = Math.min(w, d) * 0.12;
  g.add(box(t, h + 0.004, d + 0.004, rm, 0, h / 2, 0));
  g.add(box(w + 0.004, h + 0.004, t, rm, 0, h / 2, 0));
  if (bow) {
    const loop = new THREE.TorusGeometry(t * 1.3, t * 0.35, 6, 12);
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(loop, rm);
      l.position.set(s * t * 1.1, h + t * 0.9, 0);
      l.rotation.set(0, 0, s * 0.6);
      l.castShadow = true;
      g.add(l);
    }
  }
  return g;
}

// 선물 무더기 (씨앗이 같으면 늘 같은 모양)
export function makeGiftPile({ count = 6, spread = 0.8, seed = 1, maxSize = 0.5 } = {}) {
  const g = new THREE.Group();
  const r = rng(seed);
  const placed = [];
  for (let i = 0; i < count; i++) {
    const w = 0.2 + r() * (maxSize - 0.2), d = 0.2 + r() * (maxSize - 0.2), h = 0.15 + r() * (maxSize - 0.15);
    const x = (r() - 0.5) * spread * 2, z = (r() - 0.5) * spread * 2;
    // 이미 놓인 상자 위에 겹치면 그 위에 쌓는다
    let y = 0;
    for (const p of placed) if (Math.abs(p.x - x) < (p.w + w) / 2.4 && Math.abs(p.z - z) < (p.d + d) / 2.4) y = Math.max(y, p.y + p.h);
    if (y > maxSize * 1.6) continue;
    const gift = makeGift({ w, h, d, paper: (r() * 8) | 0, ribbon: (r() * 5) | 0, bow: r() > 0.3 });
    gift.position.set(x, y, z);
    gift.rotation.y = (r() - 0.5) * 0.8;
    g.add(gift);
    placed.push({ x, z, y, w, d, h });
  }
  return g;
}

// ───────── 포장대 ─────────
export function makeWrappingTable({ w = 2.4, d = 1.1, h = 0.9, seed = 1 } = {}) {
  const g = new THREE.Group();
  g.name = 'wrapping-table';
  const wm = furnitureMat();
  g.add(box(w, 0.07, d, wm, 0, h - 0.035, 0));
  // 초록 작업 매트
  g.add(box(w * 0.55, 0.006, d * 0.75, mat(0x2d6b45, { roughness: 0.9 }), -w * 0.12, h + 0.003, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.08, h - 0.07, 0.08, wm, sx * (w / 2 - 0.08), (h - 0.07) / 2, sz * (d / 2 - 0.08)));
  g.add(box(w - 0.2, 0.04, d - 0.2, wm, 0, 0.22, 0));   // 아래 선반

  const top = h;
  // 포장지 롤
  const papers = [['#b3262e', '#f7e6c4', 'stripe'], ['#1f6b3a', '#e2b14a', 'dot'], ['#2f5fa8', '#ffffff', 'dot']];
  papers.forEach(([bg, fg, k], i) => {
    const roll = cyl(0.055, 0.055, 0.7, mat(0xffffff, { map: wrappingPaper(bg, fg, k) }));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(w * 0.3, top + 0.055, -d * 0.3 + i * 0.14);
    g.add(roll);
  });
  // 펼쳐 둔 포장지 + 반쯤 싼 상자
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.55), mat(0xffffff, { map: wrappingPaper('#b3262e', '#f7e6c4', 'stripe'), side: THREE.DoubleSide }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(-w * 0.12, top + 0.01, 0.02);
  sheet.receiveShadow = true;
  g.add(sheet);
  const plainBox = box(0.32, 0.22, 0.26, mat(0xc49a6c, { roughness: 0.9 }), -w * 0.12, top + 0.12, 0.02);
  plainBox.rotation.y = 0.25;
  g.add(plainBox);
  // 리본 실패
  [COLORS.gold, COLORS.red, COLORS.green].forEach((c, i) => {
    const spool = cyl(0.07, 0.07, 0.05, mat(c, { roughness: 0.4, metalness: 0.2 }));
    spool.position.set(-w * 0.42 + i * 0.17, top + 0.025, -d * 0.32);
    g.add(spool);
    const hole = cyl(0.025, 0.025, 0.052, mat(0xe8d8b8));
    hole.position.copy(spool.position);
    g.add(hole);
  });
  // 가위
  const scissors = new THREE.Group();
  scissors.add(box(0.22, 0.008, 0.018, mat(0xcfd6dc, { metalness: 0.8, roughness: 0.25 }), 0.05, 0, 0));
  scissors.add(box(0.22, 0.008, 0.018, mat(0xcfd6dc, { metalness: 0.8, roughness: 0.25 }), 0.05, 0.004, 0.02));
  scissors.children[1].rotation.y = 0.25;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 6, 12), mat(COLORS.red));
  handle.rotation.x = Math.PI / 2;
  handle.position.set(-0.08, 0, 0);
  scissors.add(handle);
  scissors.position.set(w * 0.05, top + 0.006, d * 0.3);
  scissors.rotation.y = -0.4;
  g.add(scissors);
  // 테이프 디스펜서
  g.add(box(0.16, 0.08, 0.07, mat(COLORS.darkWood), -w * 0.42, top + 0.04, d * 0.25));
  const tape = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 8, 16), mat(0xf2ead0, { transparent: true, opacity: 0.85 }));
  tape.position.set(-w * 0.42, top + 0.1, d * 0.25);
  g.add(tape);
  // 다 싼 선물 하나
  const done = makeGift({ w: 0.28, h: 0.2, d: 0.28, paper: seed + 1, ribbon: seed });
  done.position.set(w * 0.08, top, -d * 0.28);
  g.add(done);
  // 아래 선반의 빈 상자들
  const pile = makeGiftPile({ count: 4, spread: w * 0.3, seed: seed + 10, maxSize: 0.3 });
  pile.position.y = 0.24;
  g.add(pile);
  return g;
}

// ───────── 크리스마스 트리 ─────────
export function makeTree({ height = 2.9, seed = 4 } = {}) {
  const g = new THREE.Group();
  g.name = 'tree';
  const r = rng(seed);
  // 화분
  const pot = cyl(0.32, 0.26, 0.38, mat(COLORS.red, { roughness: 0.5 }), 24);
  pot.position.y = 0.19;
  const rim = cyl(0.34, 0.34, 0.05, mat(COLORS.gold, { metalness: 0.5, roughness: 0.3 }), 24);
  rim.position.y = 0.36;
  const trunk = cyl(0.08, 0.1, 0.4, mat(0x5a3a1e));
  trunk.position.y = 0.55;
  g.add(pot, rim, trunk);
  // 잎 (원뿔 여러 겹)
  const leaf = mat(COLORS.darkGreen, { roughness: 0.85 });
  const layers = 5;
  const base = 0.55, top = height - 0.2;
  const cones = [];
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const radius = 1.05 * (1 - t * 0.78);
    const ch = (top - base) / layers * 1.7;
    const y = base + t * (top - base - ch * 0.5) + ch / 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(radius, ch, 20), leaf);
    c.position.y = y;
    c.castShadow = true;
    g.add(c);
    cones.push({ y, radius, ch });
  }
  // 장식 공
  const ballColors = [COLORS.red, COLORS.gold, 0xc0c8d0, COLORS.blue, COLORS.purple];
  const ballGeo = new THREE.SphereGeometry(0.055, 12, 10);
  for (const c of cones) {
    const n = Math.round(c.radius * 11);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r();
      const yy = c.y - c.ch * 0.4 + r() * 0.1;
      const rr = c.radius * 0.85 * (1 - (yy - (c.y - c.ch / 2)) / c.ch) + 0.02;
      const ball = new THREE.Mesh(ballGeo, mat(ballColors[(r() * ballColors.length) | 0], { metalness: 0.6, roughness: 0.25 }));
      ball.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr);
      g.add(ball);
    }
  }
  // 꼭대기 별
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 ? 0.08 : 0.19;
    i === 0 ? shape.moveTo(Math.cos(a) * rad, Math.sin(a) * rad) : shape.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, mat(0xffd35a, { emissive: 0xffc23a, emissiveIntensity: 1.6, metalness: 0.4 }));
  star.position.y = height + 0.05;
  g.add(star);
  // 트리 전구 (나선)
  const bulbs = [];
  const bulbGeo = new THREE.SphereGeometry(0.028, 8, 6);
  const turns = 5, count = 70;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const y = base + 0.15 + t * (top - base - 0.25);
    const rr = 1.0 * (1 - (y - base) / (top - base)) * 0.95 + 0.04;
    const a = t * turns * Math.PI * 2;
    const b = new THREE.Mesh(bulbGeo, BULB_DEFAULT);
    b.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    g.add(b);
    bulbs.push(b);
  }
  return { group: g, bulbs };
}

// ───────── 반짝이 전구 줄 ─────────
const BULB_DEFAULT = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffd080, emissiveIntensity: 1.5 });
// 전구 색을 4 종류 재질로 나눠서, 재질 밝기만 바꿔 반짝이게 한다 (가볍다)
export function makeTwinkleMaterials() {
  return [0xff4040, 0x40ff70, 0xffd040, 0x5aa0ff].map((c) => new THREE.MeshStandardMaterial({
    color: c, emissive: c, emissiveIntensity: 1.5, roughness: 0.3,
  }));
}
export function assignTwinkle(bulbs, materials) {
  bulbs.forEach((b, i) => { b.material = materials[i % materials.length]; });
}
export function updateTwinkle(materials, t) {
  materials.forEach((m, i) => { m.emissiveIntensity = 1.1 + 0.9 * Math.max(0, Math.sin(t * 1.6 + i * 1.7)); });
}

// points: 전구 줄이 걸리는 점들 [Vector3]. 점 사이가 살짝 처진다.
export function makeStringLights(points, { sag = 0.18, spacing = 0.28 } = {}) {
  const g = new THREE.Group();
  const bulbs = [];
  const wire = [];
  const bulbGeo = new THREE.SphereGeometry(0.035, 8, 6);
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const len = a.distanceTo(b);
    const n = Math.max(2, Math.round(len / spacing));
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag * Math.min(1, len / 2);
      wire.push(p);
      if (j < n) {
        const bulb = new THREE.Mesh(bulbGeo, BULB_DEFAULT);
        bulb.position.copy(p).y -= 0.04;
        g.add(bulb);
        bulbs.push(bulb);
      }
    }
  }
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x1d3a22 }));
  g.add(line);
  return { group: g, bulbs };
}

// ───────── 리스 ─────────
export function makeWreath(radius = 0.38) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.24, 10, 28), mat(COLORS.darkGreen, { roughness: 0.9 }));
  g.add(ring);
  const r = rng(9);
  const berry = new THREE.SphereGeometry(0.03, 8, 6);
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2;
    const b = new THREE.Mesh(berry, mat(COLORS.red, { roughness: 0.3 }));
    b.position.set(Math.cos(a) * radius, Math.sin(a) * radius, radius * 0.22);
    g.add(b);
  }
  const bowM = mat(COLORS.red, { roughness: 0.4 });
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), bowM);
    loop.position.set(s * 0.09, -radius, 0.08);
    loop.rotation.z = s * 0.5;
    g.add(loop);
  }
  return g;
}

// ───────── 매다는 등 ─────────
export function makePendantLamp({ drop = 0.9, intensity = 9, castShadow = false } = {}) {
  const g = new THREE.Group();
  const cord = cyl(0.008, 0.008, drop, mat(0x222222));
  cord.position.y = -drop / 2;
  g.add(cord);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, 0.22, 20, 1, true), mat(COLORS.green, { side: THREE.DoubleSide, roughness: 0.5 }));
  shade.position.y = -drop - 0.11;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfff1c8, emissive: 0xffd58a, emissiveIntensity: 3 }));
  bulb.position.y = -drop - 0.17;
  g.add(bulb);
  const light = new THREE.PointLight(0xffc27a, intensity, 10, 1.5);
  light.position.y = -drop - 0.25;
  if (castShadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(1024, 1024);
    light.shadow.bias = -0.003;
    light.shadow.camera.near = 0.1;
  }
  g.add(light);
  return g;
}

// ───────── 창문 (밖은 눈 오는 밤) ─────────
export function makeWindow({ w = 1.2, h = 1.4 } = {}) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: nightWindow() }));
  glass.position.z = 0.01;
  g.add(glass);
  const fm = mat(COLORS.white, { roughness: 0.6 });
  const t = 0.08;
  g.add(box(w + t * 2, t, 0.08, fm, 0, h / 2 + t / 2, 0.04));
  g.add(box(w + t * 2, t, 0.08, fm, 0, -h / 2 - t / 2, 0.04));
  g.add(box(t, h, 0.08, fm, -w / 2 - t / 2, 0, 0.04));
  g.add(box(t, h, 0.08, fm, w / 2 + t / 2, 0, 0.04));
  g.add(box(0.04, h, 0.05, fm, 0, 0, 0.03));
  g.add(box(w, 0.04, 0.05, fm, 0, 0, 0.03));
  // 창턱과 쌓인 눈
  g.add(box(w + 0.3, 0.05, 0.2, mat(COLORS.darkWood), 0, -h / 2 - t - 0.025, 0.1));
  const snow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xffffff, { roughness: 1 }));
  snow.scale.set(w * 0.9, 0.08, 0.05);
  snow.position.set(0, -h / 2 + 0.01, 0.02);
  g.add(snow);
  return g;
}

// ───────── 글씨 판 ─────────
export function makeSign(text, w = 2.2, h = 0.55) {
  const g = new THREE.Group();
  g.add(box(w + 0.08, h + 0.08, 0.04, mat(COLORS.darkWood), 0, 0, -0.02));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(0xffffff, { map: signTexture(text) }));
  face.position.z = 0.002;
  g.add(face);
  return g;
}

// ───────── 레일 위 빈 상자 (뚜껑 없음) ─────────
export const BOX_SIZE = { w: 0.4, h: 0.24, d: 0.32 };
export const BOX_COLORS = [0xc0392b, 0x2e8b57, 0xd4a537, 0x3e6fb8, 0xf1ece0, 0x8e44ad];
export function makeOpenBox(colorIndex = 0) {
  const { w, h, d } = BOX_SIZE;
  const t = 0.014;
  const g = new THREE.Group();
  g.name = 'open-box';
  const outer = mat(BOX_COLORS[colorIndex % BOX_COLORS.length], { roughness: 0.75 });
  g.add(box(w, t, d, outer, 0, t / 2, 0));
  g.add(box(w, h, t, outer, 0, h / 2, -d / 2 + t / 2));
  g.add(box(w, h, t, outer, 0, h / 2, d / 2 - t / 2));
  g.add(box(t, h, d - 2 * t, outer, -w / 2 + t / 2, h / 2, 0));
  g.add(box(t, h, d - 2 * t, outer, w / 2 - t / 2, h / 2, 0));
  // 안쪽 종이 완충재
  g.add(box(w - 2 * t, 0.02, d - 2 * t, mat(0xf3e2b8, { roughness: 1 }), 0, t + 0.01, 0));
  return g;
}

// ───────── 내 작업 책상 ─────────
// slot: 상자를 놓는 자리 / letter: 편지 자리
export function makeWorkDesk({ w = 1.4, d = 0.8, h = 0.85 } = {}) {
  const g = new THREE.Group();
  g.name = 'work-desk';
  const wm = furnitureMat();
  g.add(box(w, 0.06, d, wm, 0, h - 0.03, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.07, h - 0.06, 0.07, wm, sx * (w / 2 - 0.07), (h - 0.06) / 2, sz * (d / 2 - 0.07)));
  g.add(box(w - 0.14, 0.03, d - 0.14, wm, 0, 0.2, 0));
  // 상자 놓는 자리: 빨간 줄무늬 포장지
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.5), mat(0xffffff, { map: wrappingPaper('#b3262e', '#f7e6c4', 'stripe'), side: THREE.DoubleSide }));
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.set(-0.12, h + 0.002, 0);
  sheet.receiveShadow = true;
  g.add(sheet);
  // 뒤쪽 포장지 롤 걸이
  const rack = box(w - 0.1, 0.04, 0.04, mat(COLORS.darkWood), 0, h + 0.42, -d / 2 + 0.06);
  g.add(rack);
  for (const sx of [-1, 1]) g.add(box(0.04, 0.42, 0.04, mat(COLORS.darkWood), sx * (w / 2 - 0.07), h + 0.21, -d / 2 + 0.06));
  [['#b3262e', '#f7e6c4', 'stripe'], ['#1f6b3a', '#e2b14a', 'dot'], ['#2f5fa8', '#ffffff', 'star'], ['#f2ead8', '#b3262e', 'star']].forEach(([bg, fg, k], i) => {
    const roll = cyl(0.05, 0.05, 0.28, mat(0xffffff, { map: wrappingPaper(bg, fg, k) }));
    roll.rotation.z = Math.PI / 2;
    roll.position.set(-w / 2 + 0.26 + i * 0.3, h + 0.34, -d / 2 + 0.11);
    g.add(roll);
  });
  // 리본 실패 · 가위 · 테이프
  [COLORS.gold, COLORS.red, COLORS.green].forEach((c, i) => {
    const spool = cyl(0.06, 0.06, 0.05, mat(c, { roughness: 0.4, metalness: 0.2 }));
    spool.position.set(w / 2 - 0.12, h + 0.025 + i * 0.05, -0.18);
    g.add(spool);
  });
  g.add(box(0.15, 0.07, 0.06, mat(COLORS.darkWood), w / 2 - 0.14, h + 0.035, 0.05));
  const tape = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 8, 16), mat(0xf2ead0, { transparent: true, opacity: 0.85 }));
  tape.position.set(w / 2 - 0.14, h + 0.09, 0.05);
  g.add(tape);
  const slot = new THREE.Object3D();
  slot.position.set(-0.12, h + 0.004, 0);
  g.add(slot);
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.27), new THREE.MeshStandardMaterial({ map: letterPaper(), roughness: 0.9, emissive: 0xffc860, emissiveIntensity: 0 }));
  letter.rotation.set(-Math.PI / 2, 0, 0.18);
  letter.position.set(w / 2 - 0.36, h + 0.004, 0.2);
  g.add(letter);
  return { group: g, slot, letter };
}

// ───────── 산타 선물 포대 ─────────
export function makeSantaSack({ scale = 1, filled = 2, seed = 2 } = {}) {
  const g = new THREE.Group();
  g.name = 'santa-sack';
  const prof = [[0, 0], [0.3, 0.02], [0.44, 0.15], [0.5, 0.38], [0.46, 0.6], [0.34, 0.76], [0.2, 0.86], [0.15, 0.9], [0.19, 0.96], [0.26, 1.02], [0.27, 1.04]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const sack = new THREE.Mesh(new THREE.LatheGeometry(prof, 28), mat(0x9c1c22, { roughness: 0.95, side: THREE.DoubleSide }));
  sack.castShadow = true;
  sack.receiveShadow = true;
  g.add(sack);
  const rope = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 24), mat(COLORS.gold, { roughness: 0.5, metalness: 0.3 }));
  rope.rotation.x = Math.PI / 2;
  rope.position.y = 0.89;
  g.add(rope);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), mat(0x2a0808, { roughness: 1 }));
  inside.rotation.x = -Math.PI / 2;
  inside.position.y = 0.98;
  g.add(inside);
  const r = rng(seed);
  for (let i = 0; i < filled; i++) {
    const gift = makeGift({ w: 0.16, h: 0.14, d: 0.16, paper: (r() * 8) | 0, ribbon: i });
    gift.position.set((r() - 0.5) * 0.18, 0.93, (r() - 0.5) * 0.18);
    gift.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
    g.add(gift);
  }
  g.scale.setScalar(scale);
  return g;
}

// ───────── 사탕 지팡이 기둥 ─────────
export function makeCandyCane(height = 1.2) {
  const g = new THREE.Group();
  const m = mat(0xffffff, { map: candyStripe(), roughness: 0.35 });
  const stick = cyl(0.04, 0.04, height, m, 12);
  stick.position.y = height / 2;
  g.add(stick);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.04, 10, 20, Math.PI), m);
  hook.position.set(0.12, height, 0);
  hook.castShadow = true;
  g.add(hook);
  return g;
}

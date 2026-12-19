// 크리스마스 소품 만들기. 모두 THREE.Group 을 돌려주고, 바닥 가운데가 (0,0,0) 이다.
// 다른 방(창고 등)에서도 그대로 가져다 쓸 수 있다.
import * as THREE from 'three';
import { woodFurniture, bricks, wrappingPaper, rug as rugTexture, nightWindow, signTexture, rng } from './textures.js';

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

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, material, seg = 16) {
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

export function makeGift({ w = 0.4, h = 0.3, d = 0.4, paper = 0, ribbon = 0, bow = true } = {}) {
  const g = new THREE.Group();
  g.name = 'gift';
  const [bg, fg, kind] = PAPERS[paper % PAPERS.length];
  g.add(box(w, h, d, mat(0xffffff, { map: wrappingPaper(bg, fg, kind), roughness: 0.55 }), 0, h / 2, 0));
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

// ───────── 선물 선반 ─────────
export function makeShelf({ w = 2.2, h = 2.4, d = 0.5, seed = 1 } = {}) {
  const g = new THREE.Group();
  g.name = 'shelf';
  const wm = furnitureMat();
  g.add(box(0.05, h, d, wm, -w / 2 + 0.025, h / 2, 0));
  g.add(box(0.05, h, d, wm, w / 2 - 0.025, h / 2, 0));
  g.add(box(w, h, 0.03, mat(0x6b3f22), 0, h / 2, -d / 2 + 0.015));
  const levels = 4;
  const r = rng(seed);
  for (let i = 0; i <= levels; i++) {
    const y = 0.08 + (i * (h - 0.1)) / levels;
    g.add(box(w - 0.1, 0.04, d - 0.03, wm, 0, y, 0.015));
    if (i === levels) break;
    // 선반마다 선물 채우기
    let x = -w / 2 + 0.1;
    while (x < w / 2 - 0.3) {
      const gw = 0.2 + r() * 0.3;
      if (x + gw > w / 2 - 0.08) break;
      const gh = 0.15 + r() * Math.min(0.3, (h - 0.1) / levels - 0.2);
      const gift = makeGift({ w: gw, h: gh, d: 0.25 + r() * 0.15, paper: (r() * 8) | 0, ribbon: (r() * 5) | 0, bow: r() > 0.4 });
      gift.position.set(x + gw / 2, y + 0.02, 0.02);
      g.add(gift);
      x += gw + 0.04 + r() * 0.08;
    }
  }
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

// ───────── 벽난로 ─────────
export function makeFireplace({ w = 1.9, h = 1.3, d = 0.6 } = {}) {
  const g = new THREE.Group();
  g.name = 'fireplace';
  const bm = mat(0xffffff, { map: bricks(), roughness: 0.95 });
  const thick = 0.32;
  g.add(box(thick, h, d, bm, -w / 2 + thick / 2, h / 2, 0));
  g.add(box(thick, h, d, bm, w / 2 - thick / 2, h / 2, 0));
  g.add(box(w, h * 0.3, d, bm, 0, h - h * 0.15, 0));
  g.add(box(w - thick * 2, 0.1, d, mat(0x2a1a12), 0, 0.05, 0));
  g.add(box(w - thick * 2, h * 0.7, 0.05, mat(0x120806, { roughness: 1 }), 0, h * 0.35, -d / 2 + 0.03));
  // 선반(맨틀)
  g.add(box(w + 0.25, 0.08, d + 0.15, mat(COLORS.darkWood), 0, h + 0.04, 0.05));
  // 장작
  const logM = mat(0x5a3a1e, { roughness: 1 });
  for (const [x, z, ry] of [[-0.18, 0, 0.3], [0.18, 0.02, -0.25], [0, -0.08, 0]]) {
    const log = cyl(0.06, 0.06, 0.55, logM, 8);
    log.rotation.set(0, ry, Math.PI / 2);
    log.position.set(x, 0.16, z);
    g.add(log);
  }
  // 불꽃 (가볍게 빛나는 원뿔)
  const flames = [];
  const flameM = [0xff7a1a, 0xffb02e, 0xffe27a].map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  [[0, 0.32, 0.12, 0], [-0.17, 0.25, 0.09, 1], [0.17, 0.26, 0.09, 1], [0, 0.2, 0.07, 2], [-0.08, 0.18, 0.05, 2], [0.09, 0.2, 0.05, 2]].forEach(([x, hh, rr, mi], i) => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 8), flameM[mi]);
    f.position.set(x, 0.2 + hh / 2, 0.02);
    f.userData.baseH = hh;
    f.userData.phase = i * 1.3;
    g.add(f);
    flames.push(f);
  });
  const light = new THREE.PointLight(0xff8a3a, 6, 9, 1.6);
  light.position.set(0, 0.55, 0.55);
  g.add(light);
  return { group: g, flames, light };
}
export function updateFire({ flames, light }, t) {
  for (const f of flames) {
    const s = 0.8 + 0.25 * Math.sin(t * 9 + f.userData.phase) + 0.12 * Math.sin(t * 23 + f.userData.phase * 2);
    f.scale.set(1, s, 1);
    f.position.y = 0.2 + (f.userData.baseH * s) / 2;
  }
  light.intensity = 6 + 1.2 * Math.sin(t * 7) + 0.8 * Math.sin(t * 17.3);
}

// ───────── 양말 ─────────
export function makeStocking(color = COLORS.red) {
  const g = new THREE.Group();
  const m = mat(color, { roughness: 0.9 });
  g.add(box(0.16, 0.34, 0.06, m, 0, -0.22, 0));
  g.add(box(0.24, 0.12, 0.06, m, 0.04, -0.42, 0));
  g.add(box(0.2, 0.08, 0.08, mat(COLORS.white, { roughness: 1 }), 0, -0.04, 0));
  return g;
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

// ───────── 러그 ─────────
export function makeRug(w = 2.4, d = 1.6) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0xffffff, { map: rugTexture(), roughness: 1 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.005;
  m.receiveShadow = true;
  const g = new THREE.Group();
  g.add(m);
  return g;
}

// ───────── 문 (닫힌 문, 이름표 달림) ─────────
export function makeDoor({ w = 1.4, h = 2.4, label = '' } = {}) {
  const g = new THREE.Group();
  g.name = 'door';
  const dm = mat(0x7a1f22, { roughness: 0.6 });
  g.add(box(w - 0.02, h - 0.01, 0.08, dm, 0, h / 2, -0.04));
  // 문 판 무늬
  const pm = mat(0x641a1c, { roughness: 0.6 });
  for (const sx of [-1, 1]) for (const [y, ph] of [[h * 0.28, h * 0.36], [h * 0.72, h * 0.3]]) {
    g.add(box(w * 0.36, ph, 0.02, pm, sx * w * 0.22, y, 0.01));
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mat(COLORS.gold, { metalness: 0.8, roughness: 0.25 }));
  knob.position.set(w * 0.38, h * 0.47, 0.04);
  g.add(knob);
  if (label) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.22), mat(0xffffff, { map: signTexture(label) }));
    sign.position.set(0, h * 0.86, 0.03);
    g.add(sign);
  }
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

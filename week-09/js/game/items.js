// 아이들이 편지로 부탁하는 선물들. 창고 선반에 하나씩 칸이 있다.
// 새 선물을 넣으려면 ITEMS 에 한 줄 + 모양 만드는 함수 하나를 추가하면 된다.
import * as THREE from 'three';
import { mat, box, cyl } from '../world/props.js';
import { soccerTexture } from '../world/textures.js';

// 받침 있으면 a(을/이), 없으면 b(를/가)
export function josa(word, a, b) {
  const c = word.charCodeAt(word.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return word + b;
  return word + ((c - 0xac00) % 28 ? a : b);
}

function sphere(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), material);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = true;
  return m;
}

function makeBear() {
  const g = new THREE.Group();
  const fur = mat(0x9a6232, { roughness: 0.95 }), light = mat(0xd9b07a, { roughness: 0.95 }), black = mat(0x1a1210);
  g.add(sphere(0.075, fur, 0, 0.08, 0, 1, 1.1, 0.9));
  g.add(sphere(0.04, light, 0, 0.08, 0.055, 1, 1.1, 0.5));
  g.add(sphere(0.058, fur, 0, 0.19, 0));
  for (const s of [-1, 1]) {
    g.add(sphere(0.022, fur, s * 0.042, 0.24, 0));
    g.add(sphere(0.026, fur, s * 0.075, 0.1, 0.02));          // 팔
    g.add(sphere(0.03, fur, s * 0.045, 0.025, 0.045));        // 발
    g.add(sphere(0.008, black, s * 0.02, 0.205, 0.052));      // 눈
  }
  g.add(sphere(0.024, light, 0, 0.18, 0.05));
  g.add(sphere(0.009, black, 0, 0.188, 0.072));
  return g;
}

function makeBunny() {
  const g = new THREE.Group();
  const fur = mat(0xf4f1ec, { roughness: 0.95 }), pink = mat(0xf2a0b4), black = mat(0x1a1210);
  g.add(sphere(0.07, fur, 0, 0.075, 0, 1, 1.1, 0.95));
  g.add(sphere(0.055, fur, 0, 0.18, 0.01));
  for (const s of [-1, 1]) {
    g.add(sphere(0.02, fur, s * 0.025, 0.27, 0, 1, 3, 0.7));
    g.add(sphere(0.011, pink, s * 0.025, 0.27, 0.012, 1, 2.6, 0.4));
    g.add(sphere(0.008, black, s * 0.022, 0.195, 0.05));
    g.add(sphere(0.025, fur, s * 0.04, 0.02, 0.05));
  }
  g.add(sphere(0.01, pink, 0, 0.18, 0.064));
  return g;
}

function makeCar() {
  const g = new THREE.Group();
  g.add(box(0.26, 0.07, 0.13, mat(0xd42a2a, { roughness: 0.35, metalness: 0.3 }), 0, 0.065, 0));
  g.add(box(0.13, 0.06, 0.11, mat(0xbfe3ff, { roughness: 0.2 }), -0.02, 0.13, 0));
  const wheel = mat(0x1d1d1d, { roughness: 0.8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.035, 0.035, 0.022, wheel, 14);
    w.rotation.x = Math.PI / 2;
    w.position.set(sx * 0.08, 0.035, sz * 0.068);
    g.add(w);
  }
  g.add(box(0.01, 0.02, 0.03, mat(0xfff3b0, { emissive: 0xffe680, emissiveIntensity: 0.6 }), 0.13, 0.07, 0.04));
  g.add(box(0.01, 0.02, 0.03, mat(0xfff3b0, { emissive: 0xffe680, emissiveIntensity: 0.6 }), 0.13, 0.07, -0.04));
  return g;
}

function makeRobot() {
  const g = new THREE.Group();
  const metal = mat(0xa9b4bf, { roughness: 0.35, metalness: 0.6 }), dark = mat(0x4a5560, { metalness: 0.5, roughness: 0.4 });
  for (const s of [-1, 1]) {
    g.add(box(0.04, 0.08, 0.05, dark, s * 0.035, 0.04, 0));
    g.add(box(0.03, 0.1, 0.03, dark, s * 0.08, 0.14, 0));
  }
  g.add(box(0.12, 0.11, 0.08, metal, 0, 0.135, 0));
  g.add(box(0.06, 0.04, 0.005, mat(0xe2b14a, { emissive: 0xc08a20, emissiveIntensity: 0.4 }), 0, 0.14, 0.042));
  g.add(box(0.09, 0.075, 0.075, metal, 0, 0.23, 0));
  const eye = mat(0x6ff0ff, { emissive: 0x30d8ff, emissiveIntensity: 1.5 });
  g.add(box(0.018, 0.018, 0.005, eye, -0.02, 0.235, 0.038));
  g.add(box(0.018, 0.018, 0.005, eye, 0.02, 0.235, 0.038));
  const ant = cyl(0.004, 0.004, 0.04, dark, 6);
  ant.position.y = 0.285;
  g.add(ant);
  g.add(sphere(0.012, mat(0xff3030, { emissive: 0xff2020, emissiveIntensity: 1 }), 0, 0.31, 0));
  return g;
}

function makeBall() {
  const g = new THREE.Group();
  g.add(sphere(0.1, mat(0xffffff, { map: soccerTexture(), roughness: 0.5 }), 0, 0.1, 0));
  return g;
}

function makeBook() {
  const g = new THREE.Group();
  const cover = mat(0x2a7a5a, { roughness: 0.7 });
  g.add(box(0.21, 0.045, 0.16, cover, 0, 0.0225, 0));
  g.add(box(0.2, 0.035, 0.15, mat(0xfaf3e0, { roughness: 1 }), 0.006, 0.0225, 0));
  g.add(box(0.06, 0.003, 0.06, mat(0xe2b14a, { metalness: 0.5, roughness: 0.3 }), 0.02, 0.046, 0));
  const top = box(0.19, 0.035, 0.14, mat(0xb3262e, { roughness: 0.7 }), 0, 0.064, 0);
  top.rotation.y = 0.25;
  g.add(top);
  return g;
}

function makeTrain() {
  const g = new THREE.Group();
  g.add(box(0.26, 0.03, 0.1, mat(0x262626), 0, 0.05, 0));
  const boiler = cyl(0.045, 0.045, 0.14, mat(0x2f5fa8, { roughness: 0.4, metalness: 0.3 }), 16);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.045, 0.11, 0);
  g.add(boiler);
  g.add(box(0.09, 0.11, 0.1, mat(0xc0392b, { roughness: 0.45 }), -0.075, 0.12, 0));
  g.add(box(0.11, 0.015, 0.12, mat(0x262626), -0.075, 0.18, 0));
  const chimney = cyl(0.018, 0.025, 0.06, mat(0x262626), 10);
  chimney.position.set(0.09, 0.175, 0);
  g.add(chimney);
  const wheel = mat(0xe2b14a, { metalness: 0.6, roughness: 0.3 });
  for (const x of [-0.08, 0, 0.08]) for (const sz of [-1, 1]) {
    const w = cyl(0.032, 0.032, 0.015, wheel, 14);
    w.rotation.x = Math.PI / 2;
    w.position.set(x, 0.035, sz * 0.055);
    g.add(w);
  }
  return g;
}

function makeBlocks() {
  const g = new THREE.Group();
  const s = 0.075;
  [[-0.04, 0, 0, 0xd42a2a], [0.04, 0, 0.01, 0x2f5fa8], [0, 1, 0.005, 0xf2c230], [0.085, 0, -0.07, 0x2e8b57]].forEach(([x, row, z, c], i) => {
    const b = box(s, s, s, mat(c, { roughness: 0.6 }), x, s / 2 + row * s, z);
    b.rotation.y = i * 0.3;
    g.add(b);
  });
  return g;
}

export const ITEMS = [
  { id: 'bear', name: '곰 인형', emoji: '🧸', make: makeBear },
  { id: 'car', name: '장난감 자동차', emoji: '🚗', make: makeCar },
  { id: 'robot', name: '로봇', emoji: '🤖', make: makeRobot },
  { id: 'ball', name: '축구공', emoji: '⚽', make: makeBall },
  { id: 'book', name: '동화책', emoji: '📚', make: makeBook },
  { id: 'train', name: '기차', emoji: '🚂', make: makeTrain },
  { id: 'blocks', name: '블록 세트', emoji: '🧱', make: makeBlocks },
  { id: 'bunny', name: '토끼 인형', emoji: '🐰', make: makeBunny },
];

export const itemById = (id) => ITEMS.find((i) => i.id === id);

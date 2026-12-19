// 같이 일하는 엘프들. 앞(얼굴)이 +z 쪽을 본다. 키는 약 1.2m.
import * as THREE from 'three';
import { mat } from './props.js';
import { candyStripe } from './textures.js';

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function makeElf({ tunic = 0x1f7a3a, hat = 0xc8242c, skin = 0xf2c6a0, hair = 0x7a4a22 } = {}) {
  const g = new THREE.Group();
  g.name = 'elf';
  const skinM = mat(skin, { roughness: 0.8 });
  const tunicM = mat(tunic, { roughness: 0.85 });
  const legM = mat(0xffffff, { map: candyStripe(), roughness: 0.7 });
  const shoeM = mat(0x5a2d14, { roughness: 0.6 });
  const black = mat(0x151515);

  // 다리 (엉덩이에서 흔들린다)
  const legs = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.07, 0.42, 0);
    pivot.add(mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.38, 10), legM, 0, -0.19, 0));
    const shoe = mesh(new THREE.SphereGeometry(0.06, 10, 8), shoeM, 0, -0.39, 0.03);
    shoe.scale.set(0.9, 0.55, 1.6);
    pivot.add(shoe);
    const toe = mesh(new THREE.ConeGeometry(0.025, 0.08, 8), shoeM, 0, -0.36, 0.13);
    toe.rotation.x = -1.1;
    pivot.add(toe);
    g.add(pivot);
    return pivot;
  });

  // 몸통 + 허리띠 + 칼라
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.21, 0.42, 16), tunicM, 0, 0.62, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.19, 0.195, 0.05, 16), black, 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.055, 0.02), mat(0xe2b14a, { metalness: 0.6, roughness: 0.3 }), 0, 0.5, 0.195));
  const collar = mesh(new THREE.ConeGeometry(0.2, 0.08, 8), mat(hat, { roughness: 0.8 }), 0, 0.84, 0);
  g.add(collar);
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.014, 8, 6), mat(0xe2b14a, { metalness: 0.5 }), 0, 0.74 - i * 0.07, 0.155 + i * 0.012));

  // 팔 (어깨에서 흔들린다)
  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.18, 0.8, 0);
    const arm = mesh(new THREE.CylinderGeometry(0.038, 0.034, 0.3, 10), tunicM, 0, -0.15, 0);
    pivot.add(arm);
    pivot.add(mesh(new THREE.SphereGeometry(0.042, 10, 8), skinM, 0, -0.32, 0));
    pivot.rotation.z = s * 0.12;
    g.add(pivot);
    return pivot;
  });

  // 머리
  const head = new THREE.Group();
  head.position.y = 0.99;
  head.add(mesh(new THREE.SphereGeometry(0.13, 18, 14), skinM));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.035, 0.13, 8), skinM, s * 0.14, 0.03, -0.01);
    ear.rotation.z = -s * (Math.PI / 2 - 0.5);
    head.add(ear);
    head.add(mesh(new THREE.SphereGeometry(0.016, 8, 6), black, s * 0.045, 0.025, 0.118));
    const cheek = mesh(new THREE.SphereGeometry(0.025, 8, 6), mat(0xf08a8a, { roughness: 1 }), s * 0.075, -0.025, 0.1);
    cheek.scale.set(1, 0.6, 0.4);
    head.add(cheek);
  }
  head.add(mesh(new THREE.SphereGeometry(0.026, 10, 8), mat(0xf0a888), 0, -0.005, 0.13));
  const smile = mesh(new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI), black, 0, -0.045, 0.115);
  smile.rotation.z = Math.PI;
  head.add(smile);
  const hairM = mat(hair, { roughness: 0.9 });
  const fringe = mesh(new THREE.SphereGeometry(0.135, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), hairM, 0, 0.012, -0.004);
  head.add(fringe);
  // 모자: 살짝 휘어진 원뿔 + 흰 테두리 + 방울
  const hatM = mat(hat, { roughness: 0.85 });
  const hatCone = mesh(new THREE.ConeGeometry(0.135, 0.34, 16), hatM, 0, 0.24, -0.02);
  hatCone.rotation.x = -0.35;
  head.add(hatCone);
  const trim = mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 20), mat(0xfaf6ee, { roughness: 1 }), 0, 0.09, 0);
  trim.rotation.x = Math.PI / 2 - 0.1;
  head.add(trim);
  head.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xfaf6ee, { roughness: 1 }), 0, 0.39, -0.08));
  g.add(head);

  return { group: g, legs, arms, head };
}

// mode: 'wrap'(책상에서 포장) | 'walk'(걷기) | 'carry'(들고 걷기) | 'idle'
export function animateElf(e, t, mode, phase = 0) {
  const [legL, legR] = e.legs, [armL, armR] = e.arms;
  if (mode === 'wrap') {
    armL.rotation.x = -1.15 + 0.35 * Math.sin(t * 5 + phase);
    armR.rotation.x = -1.15 + 0.35 * Math.sin(t * 5 + phase + Math.PI);
    armL.rotation.z = -0.25 + 0.15 * Math.sin(t * 2.5 + phase);
    armR.rotation.z = 0.25 - 0.15 * Math.sin(t * 2.5 + phase);
    e.head.rotation.x = 0.35 + 0.05 * Math.sin(t * 1.3 + phase);
    e.head.rotation.y = 0.15 * Math.sin(t * 0.7 + phase);
    legL.rotation.x = legR.rotation.x = 0;
    e.group.position.y = 0.01 * Math.abs(Math.sin(t * 2 + phase));
  } else if (mode === 'walk' || mode === 'carry') {
    const s = Math.sin(t * 8 + phase);
    legL.rotation.x = 0.5 * s;
    legR.rotation.x = -0.5 * s;
    if (mode === 'carry') { armL.rotation.x = armR.rotation.x = -1.2; armL.rotation.z = -0.35; armR.rotation.z = 0.35; } else { armL.rotation.x = -0.5 * s; armR.rotation.x = 0.5 * s; }
    e.group.position.y = 0.02 * Math.abs(s);
    e.head.rotation.set(0, 0, 0);
  } else {
    legL.rotation.x = legR.rotation.x = 0;
    armL.rotation.x = armR.rotation.x = 0.05 * Math.sin(t * 1.5 + phase);
    e.head.rotation.y = 0.3 * Math.sin(t * 0.5 + phase);
    e.group.position.y = 0;
  }
}

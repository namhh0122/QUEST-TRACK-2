// 산타 할아버지. 앞(얼굴)이 +z. 키는 약 1.85m.
import * as THREE from 'three';
import { mat } from './props.js';

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

export function makeSanta() {
  const g = new THREE.Group();
  g.name = 'santa';
  const red = mat(0xc41e2a, { roughness: 0.75 });
  const white = mat(0xfaf7f0, { roughness: 1 });
  const black = mat(0x161210, { roughness: 0.5 });
  const skin = mat(0xf3c6a5, { roughness: 0.8 });
  const gold = mat(0xe2b14a, { metalness: 0.6, roughness: 0.3 });

  const legs = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.13, 0.62, 0);
    pivot.add(mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.5, 12), red, 0, -0.25, 0));
    const boot = mesh(new THREE.BoxGeometry(0.17, 0.16, 0.28), black, 0, -0.55, 0.04);
    pivot.add(boot);
    g.add(pivot);
    return pivot;
  });
  // 배 · 외투
  const belly = mesh(new THREE.SphereGeometry(0.4, 24, 18), red, 0, 0.92, 0.04);
  belly.scale.set(1, 1.05, 0.95);
  g.add(belly);
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 24), black, 0, 0.88, 0.04));
  g.add(mesh(new THREE.BoxGeometry(0.15, 0.12, 0.04), gold, 0, 0.88, 0.45));
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.08, 24), white, 0, 0.58, 0.04));
  g.add(mesh(new THREE.BoxGeometry(0.08, 0.6, 0.04), white, 0, 1.0, 0.42));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.25, 20), red, 0, 1.33, 0));
  // 팔
  const arms = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.36, 1.36, 0);
    pivot.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.48, 12), red, 0, -0.24, 0));
    pivot.add(mesh(new THREE.TorusGeometry(0.075, 0.03, 8, 16), white, 0, -0.48, 0)).children.at(-1).rotation.x = Math.PI / 2;
    pivot.add(mesh(new THREE.SphereGeometry(0.075, 12, 10), black, 0, -0.55, 0));
    pivot.rotation.z = s * 0.25;
    g.add(pivot);
    return pivot;
  });
  // 머리 · 수염 · 모자
  const head = new THREE.Group();
  head.position.y = 1.6;
  head.add(mesh(new THREE.SphereGeometry(0.17, 20, 16), skin));
  const beard = mesh(new THREE.SphereGeometry(0.2, 18, 14), white, 0, -0.12, 0.07);
  beard.scale.set(1, 1.15, 0.8);
  head.add(beard);
  for (const s of [-1, 1]) {
    const mus = mesh(new THREE.SphereGeometry(0.06, 10, 8), white, s * 0.055, -0.035, 0.16);
    mus.scale.set(1.4, 0.6, 0.7);
    head.add(mus);
    head.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), black, s * 0.06, 0.04, 0.155));
    const brow = mesh(new THREE.SphereGeometry(0.03, 8, 6), white, s * 0.06, 0.085, 0.15);
    brow.scale.set(1.5, 0.6, 0.6);
    head.add(brow);
  }
  head.add(mesh(new THREE.SphereGeometry(0.035, 10, 8), mat(0xe9967a), 0, 0.0, 0.17));
  const hatCone = mesh(new THREE.ConeGeometry(0.17, 0.4, 18), red, 0.04, 0.3, -0.04);
  hatCone.rotation.z = -0.35;
  head.add(hatCone);
  const trim = mesh(new THREE.TorusGeometry(0.17, 0.045, 10, 24), white, 0, 0.12, 0);
  trim.rotation.x = Math.PI / 2;
  head.add(trim);
  head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), white, 0.17, 0.42, -0.06));
  g.add(head);
  return { group: g, legs, arms, head };
}

export function animateSanta(s, t, mode) {
  const [legL, legR] = s.legs, [armL, armR] = s.arms;
  if (mode === 'walk') {
    const k = Math.sin(t * 6);
    legL.rotation.x = 0.35 * k; legR.rotation.x = -0.35 * k;
    armL.rotation.x = -0.3 * k; armR.rotation.x = 0.3 * k;
    s.group.position.y = 0.02 * Math.abs(k);
  } else if (mode === 'wave') {
    legL.rotation.x = legR.rotation.x = 0;
    armR.rotation.x = 0; armR.rotation.z = 2.5 + 0.35 * Math.sin(t * 7);
    armL.rotation.x = -0.4; armL.rotation.z = -0.25;
    s.head.rotation.z = 0.08 * Math.sin(t * 3.5);
    s.group.position.y = 0.015 * Math.abs(Math.sin(t * 7));   // 호호호 웃으며 들썩
  } else {
    legL.rotation.x = legR.rotation.x = 0;
    armR.rotation.z = 0.25; armR.rotation.x = 0;
    armL.rotation.z = -0.25; armL.rotation.x = 0;
    s.head.rotation.z = 0;
    s.group.position.y = 0;
  }
}

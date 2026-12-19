// 빙빙 도는 선물 상자 레일 (운동장 트랙 모양).
// 위에서 보면: 긴 직선 두 개(z 방향) + 양 끝 반원. 상자를 집어 가면 잠시 뒤 그 자리에 새 상자가 나온다.
import * as THREE from 'three';
import { mat, makeOpenBox, makeCandyCane, makeTree, BOX_COLORS } from './props.js';
import { beltTexture, candyStripe } from './textures.js';

export function buildConveyor(ctx, game, {
  cx = 0, cz = 0, R = 0.55, L = 3.0, beltW = 0.5, height = 0.82, count = 9, speed = 0.38,
} = {}) {
  const P = 2 * L + 2 * Math.PI * R;   // 한 바퀴 길이

  // 레일 위 거리 s → 위치
  function pointAt(s) {
    s = ((s % P) + P) % P;
    if (s < L) return [cx - R, cz + L / 2 - s];                       // 서쪽 직선 (북쪽으로)
    s -= L;
    if (s < Math.PI * R) { const th = Math.PI - s / R; return [cx + R * Math.cos(th), cz - L / 2 - R * Math.sin(th)]; }
    s -= Math.PI * R;
    if (s < L) return [cx + R, cz - L / 2 + s];                       // 동쪽 직선 (남쪽으로)
    s -= L;
    const th = -s / R;
    return [cx + R * Math.cos(th), cz + L / 2 - R * Math.sin(th)];
  }
  function headingAt(s) {
    const [x0, z0] = pointAt(s - 0.01), [x1, z1] = pointAt(s + 0.01);
    return Math.atan2(x1 - x0, z1 - z0);
  }

  // ── 몸통 (운동장 모양 받침) ──
  const Rb = R + beltW / 2 + 0.06;
  const shape = new THREE.Shape();
  shape.moveTo(-Rb, -L / 2);
  shape.lineTo(-Rb, L / 2);
  shape.absarc(0, L / 2, Rb, Math.PI, 0, true);
  shape.lineTo(Rb, -L / 2);
  shape.absarc(0, -L / 2, Rb, 0, Math.PI, true);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 24 });
  bodyGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, [mat(0x2d6b45, { roughness: 0.8 }), mat(0x8e1c22, { roughness: 0.5, metalness: 0.2 })]);
  body.castShadow = body.receiveShadow = true;
  ctx.place(body, cx, 0, cz);
  ctx.blocksRay(body);
  ctx.colliderBox(cx - Rb, cz - L / 2 - Rb, cx + Rb, cz + L / 2 + Rb, 0, height + 0.3);
  // 아래쪽 금색 띠
  const band = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false, curveSegments: 24 }).rotateX(-Math.PI / 2), mat(0xe2b14a, { metalness: 0.5, roughness: 0.35 }));
  band.scale.set(1.01, 1, 1.01);
  ctx.place(band, cx, 0.12, cz);

  // ── 벨트 (레일 길을 따라 만든 띠) ──
  const tex = beltTexture().clone();
  tex.needsUpdate = true;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const samples = 160;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= samples; i++) {
    const s = (i / samples) * P;
    const [x, z] = pointAt(s);
    const h = headingAt(s);
    const nx = Math.cos(h), nz = -Math.sin(h);   // 진행 방향의 옆
    pos.push(x - nx * beltW / 2 - cx, 0, z - nz * beltW / 2 - cz, x + nx * beltW / 2 - cx, 0, z + nz * beltW / 2 - cz);
    uv.push(0, s / 0.5, 1, s / 0.5);
    if (i < samples) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const beltGeo = new THREE.BufferGeometry();
  beltGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  beltGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  beltGeo.setIndex(idx);
  beltGeo.computeVertexNormals();
  const belt = new THREE.Mesh(beltGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
  belt.receiveShadow = true;
  ctx.place(belt, cx, height + 0.004, cz);

  // ── 사탕 줄무늬 손잡이 (안쪽 · 바깥쪽) ──
  const stripe = candyStripe().clone();
  stripe.needsUpdate = true;
  stripe.wrapS = stripe.wrapT = THREE.RepeatWrapping;
  stripe.repeat.set(60, 1);
  const railM = new THREE.MeshStandardMaterial({ map: stripe, roughness: 0.35 });
  for (const off of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < 80; i++) {
      const s = (i / 80) * P;
      const [x, z] = pointAt(s);
      const h = headingAt(s);
      const k = off * (beltW / 2 + 0.03);
      pts.push(new THREE.Vector3(x + Math.cos(h) * k - cx, height + 0.06, z - Math.sin(h) * k - cz));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 240, 0.022, 8, true), railM);
    rail.castShadow = true;
    ctx.place(rail, cx, 0, cz);
  }

  // ── 가운데 장식: 작은 트리 + 사탕 지팡이 ──
  for (const dz of [-L / 2 + 0.2, L / 2 - 0.2]) {
    const mini = makeTree({ height: 1.0, seed: dz > 0 ? 8 : 6 });
    mini.group.scale.setScalar(0.24);
    ctx.place(mini.group, cx, height, cz + dz);
  }
  ctx.place(makeCandyCane(0.9), cx, height, cz, Math.PI / 2);

  // ── 상자들 ──
  const slots = [];
  const group = ctx.group;
  function spawnBox(slot, t) {
    const colorIndex = (Math.random() * BOX_COLORS.length) | 0;
    const obj = makeOpenBox(colorIndex);
    obj.userData.box = { colorIndex, itemId: null, stage: 'open' };
    group.add(obj);
    ctx.interactive(obj, {
      id: 'rail-box',
      label: () => game.labelRailBox(),
      onInteract: () => game.takeRailBox(slot),
    });
    slot.obj = obj;
    slot.bornAt = t;
  }
  for (let i = 0; i < count; i++) {
    const slot = { s0: (i / count) * P, obj: null, respawnAt: 0, bornAt: -10 };
    spawnBox(slot, -10);
    slots.push(slot);
  }

  const conveyor = {
    slots,
    // 레일에서 상자를 빼낸다 (게임이 손에 들게 함)
    take(slot, t) {
      const obj = slot.obj;
      if (!obj) return null;
      ctx.world.removeRayTarget(obj);
      delete obj.userData.interactable;
      group.remove(obj);
      slot.obj = null;
      slot.respawnAt = t + 3.5;
      return obj;
    },
  };

  let travelled = 0;
  ctx.onUpdate((dt, t) => {
    travelled += speed * dt;
    tex.offset.y = -travelled / 0.5;
    for (const slot of slots) {
      if (!slot.obj) {
        if (t >= slot.respawnAt) spawnBox(slot, t);
        else continue;
      }
      const s = slot.s0 + travelled;
      const [x, z] = pointAt(s);
      slot.obj.position.set(x, height + 0.005, z);
      slot.obj.rotation.y = headingAt(s);
      const grow = Math.max(0, Math.min(1, (t - slot.bornAt) / 0.4));
      slot.obj.scale.setScalar(0.01 + 0.99 * grow);
    }
  });

  return conveyor;
}

// 선물 창고: 편의점처럼 칸마다 한 가지 선물이 정리되어 있다. 작업실 북쪽 문 바로 너머.
//
//              북쪽
//     ┌──[곰][자동차][로봇][축구공]──┐
//     │                              │
//   [동화책]                      [블록]
//     │                              │
//   [기차]                        [토끼]
//     └─────────────[문]─────────────┘
//              남쪽 (작업실)
import * as THREE from 'three';
import { buildRoomShell } from '../roomShell.js';
import { ITEMS } from '../../game/items.js';
import { makeElf, animateElf } from '../elf.js';
import { mat, box, makeSign, makeStringLights, makeTwinkleMaterials, assignTwinkle, updateTwinkle, makeWreath, makeTree } from '../props.js';
import { signTexture } from '../textures.js';

const W = 8, D = 6, H = 3.2;

// 편의점 진열대 하나 (한 가지 선물만 담는다). 앞이 +z.
function makeStoreShelf(item, { w = 1.7, h = 1.7, d = 0.5 } = {}) {
  const g = new THREE.Group();
  g.name = `shelf-${item.id}`;
  const white = mat(0xf4f1ea, { roughness: 0.4, metalness: 0.2 });
  g.add(box(0.05, h, d, white, -w / 2 + 0.025, h / 2, 0));
  g.add(box(0.05, h, d, white, w / 2 - 0.025, h / 2, 0));
  g.add(box(w, h, 0.03, mat(0xdcebe2, { roughness: 0.6 }), 0, h / 2, -d / 2 + 0.015));
  g.add(box(w, 0.1, d, mat(0xb3262e, { roughness: 0.5 }), 0, 0.05, 0));   // 밑판
  const label = new THREE.MeshStandardMaterial({ map: signTexture(item.name, { bg: '#b3262e', fg: '#fff6e0', border: '#e2b14a', w: 512, h: 96 }) });
  const levels = [0.1, 0.62, 1.14];
  for (const y of levels) {
    g.add(box(w - 0.1, 0.03, d - 0.04, white, 0, y, 0.01));
    // 앞쪽 가격표 띠
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.075), label);
    strip.position.set(0, y - 0.04, d / 2 + 0.002);
    g.add(strip);
    // 선물 4개씩 가지런히
    for (let i = 0; i < 4; i++) {
      const it = item.make();
      it.scale.setScalar(1.15);
      it.position.set(-w / 2 + 0.24 + i * ((w - 0.48) / 3), y + 0.015, 0.02);
      it.rotation.y = (i % 2 ? -0.15 : 0.15);
      it.traverse((o) => { o.castShadow = false; });
      g.add(it);
    }
  }
  g.add(box(w, 0.04, d, white, 0, h, 0));
  // 위쪽 간판
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.3), new THREE.MeshStandardMaterial({
    map: signTexture(`${item.emoji} ${item.name}`, { bg: '#1f6b3a', fg: '#fff6e0', border: '#e2b14a', w: 768, h: 176 }),
    emissive: 0xffffff, emissiveIntensity: 0.15,
  }));
  sign.position.set(0, h + 0.28, -d / 2 + 0.05);
  g.add(sign);
  g.add(box(0.03, 0.3, 0.03, white, -0.5, h + 0.14, -d / 2 + 0.05));
  g.add(box(0.03, 0.3, 0.03, white, 0.5, h + 0.14, -d / 2 + 0.05));
  return g;
}

export const warehouseRoom = {
  id: 'warehouse',
  name: '선물 창고',
  size: { w: W, d: D, h: H },
  doors: [{ id: 'to-workshop', wall: 'south', x: 0, width: 1.3, height: 2.3, leadsTo: 'workshop' }],

  build(ctx) {
    const game = ctx.game;
    const { walls } = buildRoomShell(ctx, { w: W, d: D, h: H, doors: this.doors, floor: 'tile' });

    // ── 밝은 편의점 조명 (천장 등 판 + 빛) ──
    ctx.place(new THREE.HemisphereLight(0xfff4e0, 0x5a4030, 0.9));
    const panelM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 1.6 });
    for (const x of [-2.4, 0, 2.4]) {
      ctx.place(new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.45), panelM), x, H - 0.03, -0.3);
      ctx.place(new THREE.PointLight(0xfff0d8, 6, 8, 1.5), x, H - 0.3, -0.3);
    }

    // ── 진열대 8칸 ──
    const spots = [
      [-2.7, -D / 2 + 0.27, 0], [-0.9, -D / 2 + 0.27, 0], [0.9, -D / 2 + 0.27, 0], [2.7, -D / 2 + 0.27, 0],
      [-W / 2 + 0.27, -1.0, Math.PI / 2], [-W / 2 + 0.27, 0.9, Math.PI / 2],
      [W / 2 - 0.27, -1.0, -Math.PI / 2], [W / 2 - 0.27, 0.9, -Math.PI / 2],
    ];
    ITEMS.forEach((item, i) => {
      const [x, z, rot] = spots[i];
      const shelf = makeStoreShelf(item);
      ctx.place(shelf, x, 0, z, rot);
      ctx.solid(shelf);
      // 도토리가 이 선물을 가지러 올 때 서는 자리 (진열대 앞 0.8m)
      if (game.helper) game.helper.setShelf(item.id, shelf.localToWorld(new THREE.Vector3(0, 0, 0.8)).setY(0));
      ctx.interactive(shelf, { id: `shelf-${item.id}`, label: () => game.labelShelf(item.id), onInteract: () => game.useShelf(item.id) });
    });

    // ── 재고 정리하는 엘프 ──
    const clerk = makeElf({ tunic: 0x6b3fa0, hat: 0x1f7a3a, hair: 0xb5651d });
    clerk.name = '총총이';
    ctx.place(clerk.group, -2.3, 0, 2.3, Math.PI / 2 + 0.4);   // 남서쪽 트리 옆, 선반을 막지 않는 자리
    ctx.colliderBox(-2.55, 2.05, -2.05, 2.55, 0, 1.3);
    ctx.interactive(clerk.group, { id: 'elf-clerk', label: `🧝 ${clerk.name}에게 말 걸기`, onInteract: () => game.talkElf(clerk) });

    // ── 크리스마스 장식 ──
    ctx.place(makeSign('🎁 선물 창고', 1.6, 0.4), -2.3, 2.35, 0.02, 0, walls.south);
    ctx.place(makeWreath(0.3), 0, 2.72, 0.06, 0, walls.south);
    const mini = makeTree({ height: 2.9, seed: 12 });
    mini.group.scale.setScalar(0.45);
    ctx.place(mini.group, -3.4, 0, 2.5);
    ctx.colliderBox(-3.9, 2.0, -2.9, 3.0, 0, 1.5);
    const twinkle = makeTwinkleMaterials();
    for (const [name, len] of [['north', W], ['south', W], ['west', D], ['east', D]]) {
      const pts = [];
      const n = Math.max(2, Math.round(len / 2));
      for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(-len / 2 + 0.25 + (i * (len - 0.5)) / n, H - 0.28, 0.1));
      const lights = makeStringLights(pts, { sag: 0.15 });
      ctx.place(lights.group, 0, 0, 0, 0, walls[name]);
      assignTwinkle(lights.bulbs, twinkle);
    }
    assignTwinkle(mini.bulbs, twinkle);

    ctx.onUpdate((dt, t) => {
      updateTwinkle(twinkle, t);
      animateElf(clerk, t, 'idle', 0.5);
    });
  },
};

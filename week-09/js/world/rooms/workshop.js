// 선물 포장 작업실 (첫 번째 방)
// 방 가운데 바닥이 (0,0,0), 북쪽(-z) 벽에 선물 창고로 가는 문이 있다(이번 단계에서는 닫혀 있음).
//
//            북쪽 (선물 창고 문)
//    ┌───────────[문]───────────┐
//    │ 트리          창문     │
//    │                    선반│
//  벽│        포장대 A        │
//  난│        포장대 B    선반│
//  로│                        │
//    │  창문    ★시작   선물더미│
//    └────────────────────────┘
//            남쪽
import * as THREE from 'three';
import { buildRoomShell } from '../roomShell.js';
import {
  makeWrappingTable, makeShelf, makeTree, makeGiftPile, makeFireplace, updateFire, makeStocking,
  makeWreath, makePendantLamp, makeWindow, makeRug, makeDoor, makeSign, makeStringLights,
  makeTwinkleMaterials, assignTwinkle, updateTwinkle, COLORS,
} from '../props.js';

const W = 14, D = 12, H = 3.6;

export const workshopRoom = {
  id: 'workshop',
  name: '선물 포장 작업실',
  size: { w: W, d: D, h: H },
  // 다른 방과 이어지는 문. leadsTo 에 적힌 방을 다음 단계에서 붙인다.
  doors: [{ id: 'to-warehouse', wall: 'north', x: 0, width: 1.4, height: 2.4, leadsTo: 'warehouse' }],

  build(ctx) {
    const { walls, doorways } = buildRoomShell(ctx, { w: W, d: D, h: H, doors: this.doors });

    // ── 조명: 전체를 은은하게 + 매다는 등 + 벽난로 + 트리 ──
    ctx.place(new THREE.HemisphereLight(0xffd9a8, 0x3a2010, 0.55));
    ctx.place(new THREE.AmbientLight(0xffb070, 0.12));
    ctx.place(makePendantLamp({ drop: 1.05, intensity: 10, castShadow: true }), 0.6, H, -1.2);
    ctx.place(makePendantLamp({ drop: 1.05, intensity: 10 }), 0.6, H, 1.8);
    ctx.place(makePendantLamp({ drop: 0.8, intensity: 7 }), 4.8, H, -1.0);
    ctx.place(makePendantLamp({ drop: 0.8, intensity: 6 }), -3.6, H, 4.0);

    // ── 닫힌 창고 문 ──
    for (const dw of doorways) {
      const door = makeDoor({ w: dw.width, h: dw.height, label: '선물 창고' });
      ctx.place(door, dw.x, 0, 0, 0, dw.wallGroup);
      ctx.solid(door);
      ctx.interactive(door, {
        id: dw.id, label: '선물 창고 문',
        message: '🔒 선물 창고는 아직 준비 중이에요',
      });
    }
    ctx.place(makeWreath(), 0, 3.0, 0.08, 0, walls.north);

    // ── 창문 (밖은 눈 오는 밤) ──
    ctx.place(makeWindow(), 4, 1.75, 0, 0, walls.north);
    ctx.place(makeWindow(), 4, 1.75, 0, 0, walls.south);    // 남쪽 벽에서 x=4 는 방의 x=-4
    ctx.place(makeWindow(), -3, 1.75, 0, 0, walls.south);   // 방의 x=3

    // ── 포장대 두 개 ──
    [[0.6, -1.2, 1], [0.6, 1.8, 2]].forEach(([x, z, seed], i) => {
      const table = ctx.place(makeWrappingTable({ seed }), x, 0, z);
      ctx.solid(table);
      ctx.interactive(table, {
        id: `wrapping-table-${i + 1}`, label: '포장대',
        message: '🎁 포장대 — 선물 포장은 다음 단계에서 할 수 있어요',
      });
    });

    // ── 크리스마스 트리 + 아래 선물 ──
    const tree = makeTree({ height: 2.9 });
    ctx.place(tree.group, -5, 0, -4);
    ctx.blocksRay(tree.group);
    ctx.colliderBox(-5.75, -4.75, -4.25, -3.25, 0, 3);
    const treeLight = new THREE.PointLight(0xffb060, 2.5, 5, 1.8);
    ctx.place(treeLight, -4.3, 1.4, -3.3);
    const underTree = makeGiftPile({ count: 9, spread: 0.55, seed: 5, maxSize: 0.42 });
    ctx.place(underTree, -4.1, 0, -3.1, 0.3);
    ctx.solid(underTree, 0.05);

    // ── 벽난로 (서쪽 벽) + 양말 + 이름판 + 러그 ──
    // 서쪽 벽에서 x 는 방의 -z 쪽이다: 벽 기준 x=-1.5 → 방의 z=1.5
    const fire = makeFireplace();
    ctx.place(fire.group, -1.5, 0, 0.3, 0, walls.west);
    ctx.solid(fire.group);
    [[-2.1, COLORS.red], [-1.5, COLORS.green], [-0.9, COLORS.red]].forEach(([x, c]) => {
      ctx.place(makeStocking(c), x, 1.34, 0.68, 0, walls.west);
    });
    ctx.place(makeSign('선물 포장 작업실'), -1.5, 2.45, 0.02, 0, walls.west);
    ctx.place(makeRug(1.7, 2.6), -5.3, 0, 1.5);

    // ── 선물 선반 (동쪽 벽) ──
    // 동쪽 벽에서 x 는 방의 z 와 같다
    [[-3.2, 1], [0.4, 2]].forEach(([x, seed], i) => {
      const shelf = ctx.place(makeShelf({ seed }), x, 0, 0.26, 0, walls.east);
      ctx.solid(shelf);
      ctx.interactive(shelf, {
        id: `shelf-${i + 1}`, label: '선물 선반',
        message: '📦 선물 선반 — 정리는 다음 단계에서 할 수 있어요',
      });
    });

    // ── 다 싼 선물 더미 (남동쪽 구석) ──
    const pile = makeGiftPile({ count: 14, spread: 0.75, seed: 3, maxSize: 0.55 });
    ctx.place(pile, 5.5, 0, 4.5);
    ctx.solid(pile, 0.05);

    // ── 천장 가까이 벽을 따라 반짝이 전구 ──
    const twinkle = makeTwinkleMaterials();
    for (const [name, len] of [['north', W], ['south', W], ['west', D], ['east', D]]) {
      const pts = [];
      const n = Math.round(len / 2.3);
      for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(-len / 2 + 0.3 + (i * (len - 0.6)) / n, H - 0.3, 0.12));
      const lights = makeStringLights(pts);
      ctx.place(lights.group, 0, 0, 0, 0, walls[name]);
      assignTwinkle(lights.bulbs, twinkle);
    }
    assignTwinkle(tree.bulbs, twinkle);

    ctx.onUpdate((dt, t) => {
      updateTwinkle(twinkle, t);
      updateFire(fire, t);
    });

    // 시작 위치: 남쪽에서 포장대 쪽(북쪽)을 바라본다
    ctx.setSpawn(0.6, 4.6, 0);
  },
};

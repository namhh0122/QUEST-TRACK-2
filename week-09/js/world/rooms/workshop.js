// 선물 포장 공장 (작업실). 8m × 7m 로 작게 만들어서 몇 걸음이면 다 닿는다.
//
//              북쪽 (선물 창고 문)
//     ┌─────────────[문]──────────────┐
//     │트리                        ╭─╮│
//     │책상▸엘프     내 책상(편지) │레││
//     │                ★나        │일││
//     │책상▸엘프     산타 포대    ╰─╯│
//     │포대   ← 걷는 엘프 →          │
//     └───────────────────────────────┘
import * as THREE from 'three';
import { buildRoomShell } from '../roomShell.js';
import { buildConveyor } from '../conveyor.js';
import { makeElf, animateElf } from '../elf.js';
import { Helper } from '../../game/helper.js';
import {
  makeWorkDesk, makeWrappingTable, makeSantaSack, makeTree, makeGift, makeWreath, makePendantLamp,
  makeWindow, makeSign, makeStringLights, makeTwinkleMaterials, assignTwinkle, updateTwinkle, makeCandyCane,
} from '../props.js';

const W = 8, D = 7, H = 3.2;

export const workshopRoom = {
  id: 'workshop',
  name: '선물 포장 공장',
  size: { w: W, d: D, h: H },
  doors: [{ id: 'to-warehouse', wall: 'north', x: 0, width: 1.3, height: 2.3, leadsTo: 'warehouse' }],

  build(ctx) {
    const game = ctx.game;
    const { walls } = buildRoomShell(ctx, { w: W, d: D, h: H, doors: this.doors });

    // ── 조명 ──
    ctx.place(new THREE.HemisphereLight(0xffd9a8, 0x3a2010, 0.6));
    ctx.place(new THREE.AmbientLight(0xffb070, 0.12));
    ctx.place(makePendantLamp({ drop: 0.55, intensity: 9, castShadow: true }), 1.0, H, -0.25);
    ctx.place(makePendantLamp({ drop: 0.7, intensity: 7 }), 3.1, H, 0);
    ctx.place(makePendantLamp({ drop: 0.8, intensity: 7 }), -3.0, H, -0.05);

    // ── 빙빙 도는 상자 레일 (동쪽) ──
    game.setConveyor(buildConveyor(ctx, game, { cx: 3.09, cz: 0, R: 0.55, L: 3.0 }));

    // ── 내 책상 + 편지 ──
    const desk = makeWorkDesk();
    ctx.place(desk.group, 1.0, 0, -0.1);
    ctx.solid(desk.group);
    ctx.interactive(desk.group, { id: 'my-desk', label: () => game.labelDesk(), onInteract: () => game.useDesk() });
    ctx.interactive(desk.letter, { id: 'letter', label: () => game.labelLetter(), onInteract: () => game.readLetter() });
    game.setDesk(desk);

    // ── 등 뒤 산타 선물 포대 ──
    const sack = makeSantaSack({ filled: 3 });
    ctx.place(sack, 1.0, 0, 2.0, 0.4);
    ctx.interactive(sack, { id: 'santa-sack', label: () => game.labelSack(), onInteract: () => game.useSack() });
    ctx.colliderBox(0.5, 1.5, 1.5, 2.5, 0, 1.1);
    game.setSack(sack);
    ctx.place(makeCandyCane(1.3), 1.75, 0, 2.15, -0.6);

    // ── 옆에서 일하는 엘프들 (서쪽 책상) ──
    const elves = [];
    const elfLooks = [
      { name: '반짝이', tunic: 0x1f7a3a, hat: 0xc8242c, hair: 0x7a4a22 },
      { name: '콩콩이', tunic: 0xb3262e, hat: 0x1f7a3a, hair: 0xd9a441 },
      { name: '방울이', tunic: 0x2e6b9e, hat: 0xc8242c, hair: 0x3a2516 },
    ];
    [[-1.2, 0, 1], [1.1, 1, 2]].forEach(([z, li, seed], i) => {
      const table = makeWrappingTable({ w: 1.3, d: 0.7, h: 0.85, seed });
      ctx.place(table, -3.5, 0, z, Math.PI / 2);
      ctx.solid(table);
      const look = elfLooks[li];
      const elf = makeElf(look);
      elf.name = look.name;
      ctx.place(elf.group, -2.72, 0, z, -Math.PI / 2);
      ctx.colliderBox(-2.98, z - 0.25, -2.46, z + 0.25, 0, 1.3);
      ctx.interactive(elf.group, { id: `elf-${i}`, label: `🧝 ${look.name}에게 말 걸기`, onInteract: () => game.talkElf(elf) });
      elves.push({ elf, mode: 'wrap', phase: i * 2.1 });
    });

    // 엘프들이 쓰는 포대 (남서쪽 구석)
    const elfSack = makeSantaSack({ scale: 0.75, filled: 4, seed: 7 });
    ctx.place(elfSack, -3.3, 0, 2.85, -0.5);
    ctx.colliderBox(-3.7, 2.45, -2.9, 3.25, 0, 1);

    // 레일 ↔ 포대 사이를 오가며 선물을 나르는 엘프
    const walker = makeElf(elfLooks[2]);
    walker.name = elfLooks[2].name;
    const carried = makeGift({ w: 0.26, h: 0.18, d: 0.22, paper: 3, ribbon: 1 });
    carried.position.set(0, 0.5, 0.26);
    walker.group.add(carried);
    ctx.place(walker.group, 2.0, 0, 3.0, -Math.PI / 2);
    ctx.interactive(walker.group, { id: 'elf-walker', label: `🧝 ${walker.name}에게 말 걸기`, onInteract: () => game.talkElf(walker) });
    ctx.world.movers.push({ position: walker.group.position, radius: 0.3 });
    const route = [new THREE.Vector3(2.0, 0, 3.0), new THREE.Vector3(-2.45, 0, 3.0)];
    const walk = { target: 1, wait: 0 };

    // ── 협력 엘프 도토리 (창고 문 옆에서 쉰다. 10개부터 F 키로 부른다) ──
    const dotori = makeElf({ tunic: 0xd97a1e, hat: 0x1f7a3a, hair: 0x6b3b1c });
    dotori.name = '도토리';
    const home = new THREE.Vector3(-1.15, 0, -2.85);
    ctx.place(dotori.group, home.x, 0, home.z, Math.PI / 2);
    ctx.interactive(dotori.group, {
      id: 'elf-helper',
      label: () => (game.has('helper') ? '🤝 도토리 (F 키로 부르기)' : '🧝 도토리에게 말 걸기'),
      onInteract: () => (game.has('helper') ? game.callHelper() : game.ui.toast('🧝 도토리: "선물 10개를 포장하면 내가 창고에서 가져다줄게!"', 3200)),
    });
    game.setHelper(new Helper({
      elf: dotori, world: ctx.world, home,
      doorIn: new THREE.Vector3(0, 0, -3.0),
      doorOut: new THREE.Vector3(0, 0, -4.1),
      deskSide: new THREE.Vector3(-0.22, 0, -0.1),
    }));

    // ── 트리 (북서쪽 구석) ──
    const tree = makeTree({ height: 2.9, seed: 4 });
    tree.group.scale.setScalar(0.65);
    ctx.place(tree.group, -3.25, 0, -2.75);
    ctx.blocksRay(tree.group);
    ctx.colliderBox(-3.75, -3.3, -2.75, -2.2, 0, 2.2);
    const treeLight = new THREE.PointLight(0xffb060, 1.6, 4, 1.8);
    ctx.place(treeLight, -2.8, 1.2, -2.3);

    // ── 벽 장식 ──
    ctx.place(makeWreath(0.3), 0, 2.72, 0.06, 0, walls.north);
    ctx.place(makeSign('산타 선물 공장', 1.8, 0.45), -2.1, 2.3, 0.02, 0, walls.north);
    ctx.place(makeSign('🎀 8자로 두 바퀴!', 1.5, 0.38), 2.1, 2.3, 0.02, 0, walls.north);
    ctx.place(makeWindow({ w: 1.0, h: 1.2 }), 1.0, 1.75, 0, 0, walls.south);    // 남쪽 벽 x=1 → 방의 x=-1
    ctx.place(makeWreath(0.26), -1.6, 2.2, 0.06, 0, walls.south);

    // ── 천장 가까이 반짝이 전구 ──
    const twinkle = makeTwinkleMaterials();
    for (const [name, len] of [['north', W], ['south', W], ['west', D], ['east', D]]) {
      const pts = [];
      const n = Math.max(2, Math.round(len / 2));
      for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(-len / 2 + 0.25 + (i * (len - 0.5)) / n, H - 0.28, 0.1));
      const lights = makeStringLights(pts, { sag: 0.15 });
      ctx.place(lights.group, 0, 0, 0, 0, walls[name]);
      assignTwinkle(lights.bulbs, twinkle);
    }
    assignTwinkle(tree.bulbs, twinkle);

    ctx.onUpdate((dt, t) => {
      updateTwinkle(twinkle, t);
      for (const e of elves) animateElf(e.elf, t, e.mode, e.phase);
      // 걷는 엘프
      const p = walker.group.position;
      if (walk.wait > 0) {
        walk.wait -= dt;
        animateElf(walker, t, 'idle', 1);
      } else {
        const goal = route[walk.target];
        const dx = goal.x - p.x, dz = goal.z - p.z, dist = Math.hypot(dx, dz);
        if (dist < 0.05) { walk.target = 1 - walk.target; walk.wait = 1.4; }
        else {
          const step = Math.min(dist, 1.1 * dt);
          p.x += (dx / dist) * step;
          p.z += (dz / dist) * step;
          walker.group.rotation.y = Math.atan2(dx, dz);
        }
        animateElf(walker, t, 'carry', 0);
      }
    });

    // 시작: 내 책상 앞에서 북쪽(책상 · 창고 문)을 본다. 오른쪽에 레일, 등 뒤에 포대.
    ctx.setSpawn(1.0, 0.85, 0);
  },
};

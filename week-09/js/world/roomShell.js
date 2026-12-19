// 방의 껍데기(바닥 · 벽 · 천장 · 문 구멍)를 만든다.
// 어떤 방이든 크기와 문 위치만 주면 똑같이 만들 수 있어서, 창고 같은 새 방도 이걸로 만든다.
import * as THREE from 'three';
import { woodFloor, woodWall, woodCeiling, tileFloor } from './textures.js';

// 부딪히는 상자의 두께 (보이는 벽은 얇은 판). 붙어 있는 두 방이 벽을 나눠 쓰므로 얇게 둔다.
const WALL_THICKNESS = 0.1;

// 벽 이름 → 위치와 방향. 각 벽의 "앞(+z)"은 방 안쪽을 본다.
function wallLayout(w, d) {
  return {
    north: { x: 0, z: -d / 2, rotY: 0, len: w },
    south: { x: 0, z: d / 2, rotY: Math.PI, len: w },
    west: { x: -w / 2, z: 0, rotY: Math.PI / 2, len: d },
    east: { x: w / 2, z: 0, rotY: -Math.PI / 2, len: d },
  };
}

// 텍스처가 벽마다 끊기지 않게, 크기(m)에 맞춰 무늬 좌표를 매긴 판
function plane(x0, x1, y0, y1, material, tileW, tileH) {
  const geo = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / tileW, pos.getY(i) / tileH);
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * @param ctx   RoomContext
 * @param opts  { w, d, h, floor:'wood'|'tile', doors: [{ wall:'north', x:0, width:1.4, height:2.4 }] }
 * @returns     { walls: {north,...: Group}, doorways: [{...door, wallGroup}] }
 */
export function buildRoomShell(ctx, { w, d, h, doors = [], floor: floorKind = 'wood' }) {
  const floorMat = floorKind === 'tile'
    ? new THREE.MeshStandardMaterial({ map: tileFloor(), roughness: 0.35 })
    : new THREE.MeshStandardMaterial({ map: woodFloor(), roughness: 0.75 });
  const wallMat = new THREE.MeshStandardMaterial({ map: woodWall(), roughness: 0.85 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: woodCeiling(), roughness: 0.9 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5b3219, roughness: 0.7 });

  // 바닥
  const floor = plane(-w / 2, w / 2, -d / 2, d / 2, floorMat, floorKind === 'tile' ? 1.2 : 2, floorKind === 'tile' ? 1.2 : 2);
  floor.rotation.x = -Math.PI / 2;
  ctx.place(floor);
  ctx.blocksRay(floor);

  // 천장 + 들보
  const ceil = plane(-w / 2, w / 2, -d / 2, d / 2, ceilMat, 2, 2);
  ceil.rotation.x = Math.PI / 2;
  ctx.place(ceil, 0, h, 0);
  const beamGeo = new THREE.BoxGeometry(w, 0.22, 0.24);
  for (let z = -d / 2 + 1.5; z < d / 2 - 0.5; z += 2.5) {
    const beam = new THREE.Mesh(beamGeo, trimMat);
    beam.castShadow = true;
    ctx.place(beam, 0, h - 0.11, z);
  }

  const walls = {};
  const doorways = [];
  const layout = wallLayout(w, d);
  for (const [name, L] of Object.entries(layout)) {
    const g = new THREE.Group();
    g.name = `wall-${name}`;
    ctx.place(g, L.x, 0, L.z, L.rotY);
    walls[name] = g;

    // 이 벽에 있는 문 구멍들을 왼쪽부터 정렬
    const gaps = doors.filter((dr) => dr.wall === name)
      .map((dr) => ({ ...dr, x0: dr.x - dr.width / 2, x1: dr.x + dr.width / 2 }))
      .sort((a, b) => a.x0 - b.x0);

    // 벽을 문 구멍을 피해 조각내기: [x0, x1, y0, y1]
    const pieces = [];
    let cursor = -L.len / 2;
    for (const gap of gaps) {
      if (gap.x0 > cursor) pieces.push([cursor, gap.x0, 0, h]);
      pieces.push([gap.x0, gap.x1, gap.height, h]);   // 문 위쪽
      cursor = gap.x1;
      doorways.push({ ...gap, wallGroup: g });
    }
    if (cursor < L.len / 2) pieces.push([cursor, L.len / 2, 0, h]);

    for (const [x0, x1, y0, y1] of pieces) {
      const p = plane(x0, x1, y0, y1, wallMat, 1.2, 2.4);
      g.add(p);
      ctx.blocksRay(p);
      // 벽 뒤쪽으로 두꺼운 상자를 만들어 부딪히게 한다 (방 모서리 쪽 끝만 조금 더 길게)
      const ex0 = x0 <= -L.len / 2 ? WALL_THICKNESS : 0;
      const ex1 = x1 >= L.len / 2 ? WALL_THICKNESS : 0;
      ctx.colliderLocal(g, new THREE.Box3(
        new THREE.Vector3(x0 - ex0, y0, -WALL_THICKNESS),
        new THREE.Vector3(x1 + ex1, y1, 0),
      ));
      // 걸레받이 (바닥에 닿는 조각만)
      if (y0 === 0) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.16, 0.04), trimMat);
        base.position.set((x0 + x1) / 2, 0.08, 0.02);
        g.add(base);
      }
    }
    // 천장 몰딩
    const crown = new THREE.Mesh(new THREE.BoxGeometry(L.len, 0.12, 0.08), trimMat);
    crown.position.set(0, h - 0.06, 0.04);
    g.add(crown);

    // 문틀
    for (const gap of gaps) {
      const side = new THREE.BoxGeometry(0.12, gap.height + 0.12, 0.1);
      for (const sx of [gap.x0 - 0.06, gap.x1 + 0.06]) {
        const post = new THREE.Mesh(side, trimMat);
        post.position.set(sx, (gap.height + 0.12) / 2, 0.03);
        g.add(post);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(gap.width + 0.24, 0.12, 0.1), trimMat);
      top.position.set(gap.x, gap.height + 0.06, 0.03);
      g.add(top);
    }
    g.updateMatrixWorld(true);
  }

  return { walls, doorways };
}

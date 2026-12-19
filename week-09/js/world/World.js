// 세상 = 여러 방의 모음. 방마다 부딪히는 상자(collider), 조준해서 고를 수 있는 물건(interactable),
// 매 프레임 움직이는 것(updater)을 여기에 등록한다.
// 방은 rooms/ 폴더에 { id, name, build(ctx) } 모양으로 만들고 addRoom 으로 붙인다.
import * as THREE from 'three';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.rooms = new Map();
    this.colliders = [];      // { box: Box3, room }
    this.movers = [];         // 움직이는 것(걷는 엘프)과 부딪히기: { position: Vector3, radius }
    this.rayTargets = [];     // 조준선이 닿는 물체 (벽 · 가구 · 상호작용 물건)
    this.updaters = [];
    this.events = new EventTarget();
    this.spawn = { position: new THREE.Vector3(), yaw: 0 };
    this.game = null;         // 방의 물건들이 게임 규칙(game)에 신호를 보낸다
  }

  removeRayTarget(obj) {
    const i = this.rayTargets.indexOf(obj);
    if (i >= 0) this.rayTargets.splice(i, 1);
  }

  addRoom(def, origin = new THREE.Vector3()) {
    if (this.rooms.has(def.id)) throw new Error(`방 id 가 겹쳐요: ${def.id}`);
    const group = new THREE.Group();
    group.name = def.id;
    group.position.copy(origin);
    this.scene.add(group);
    group.updateMatrixWorld(true);
    const room = { id: def.id, name: def.name, def, group, origin: origin.clone() };
    this.rooms.set(def.id, room);
    def.build(new RoomContext(this, room));
    return room;
  }

  update(dt, t) {
    for (const fn of this.updaters) fn(dt, t);
  }
}

// 방을 만들 때 쓰는 도구 모음. 좌표는 모두 그 방 기준(방 가운데 바닥이 0,0,0)이다.
class RoomContext {
  constructor(world, room) {
    this.world = world;
    this.room = room;
    this.group = room.group;
    this.game = world.game;
  }

  // 물건을 방에 놓는다
  place(obj, x = 0, y = 0, z = 0, rotY = 0, parent = this.group) {
    obj.position.set(x, y, z);
    obj.rotation.y = rotY;
    parent.add(obj);
    obj.updateMatrixWorld(true);
    return obj;
  }

  // 물건 모양 그대로 부딪히게 한다 (shrink 만큼 안쪽으로 줄여서)
  solid(obj, shrink = 0) {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    box.min.x += shrink; box.min.z += shrink;
    box.max.x -= shrink; box.max.z -= shrink;
    this.world.colliders.push({ box, room: this.room.id });
    this.blocksRay(obj);
    return obj;
  }

  // 방 기준 좌표로 부딪히는 상자를 직접 만든다 (나무처럼 모양이 복잡한 것)
  colliderBox(minX, minZ, maxX, maxZ, minY = 0, maxY = 3) {
    const o = this.room.origin;
    const box = new THREE.Box3(
      new THREE.Vector3(minX + o.x, minY + o.y, minZ + o.z),
      new THREE.Vector3(maxX + o.x, maxY + o.y, maxZ + o.z),
    );
    this.world.colliders.push({ box, room: this.room.id });
    return box;
  }

  // 어떤 물체 기준(회전 포함)의 상자를 세상 좌표로 바꿔 등록한다 (벽처럼)
  colliderLocal(parent, box) {
    parent.updateMatrixWorld(true);
    const b = box.clone().applyMatrix4(parent.matrixWorld);
    this.world.colliders.push({ box: b, room: this.room.id });
    return b;
  }

  blocksRay(obj) {
    if (!this.world.rayTargets.includes(obj)) this.world.rayTargets.push(obj);
    return obj;
  }

  // 조준하고 E 키를 누를 수 있는 물건으로 만든다.
  // info: { id, label(조준했을 때 안내. 함수면 그때그때 바뀜), message(눌렀을 때 알림), onInteract(선택) }
  interactive(obj, info) {
    obj.userData.interactable = { room: this.room.id, object: obj, ...info };
    this.blocksRay(obj);
    return obj;
  }

  onUpdate(fn) { this.world.updaters.push(fn); }

  setSpawn(x, z, yaw = 0) {
    this.world.spawn = {
      position: new THREE.Vector3(x, 0, z).add(this.room.origin),
      yaw,
    };
  }
}

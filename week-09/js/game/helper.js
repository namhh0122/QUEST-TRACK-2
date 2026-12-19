// 협력 엘프 "도토리": 창고에 달려가 편지 속 선물을 가져와 내 책상 상자에 넣어 준다.
import * as THREE from 'three';
import { animateElf } from '../world/elf.js';

export class Helper {
  constructor({ elf, home, doorIn, doorOut, deskSide, world }) {
    this.elf = elf;
    this.name = elf.name;
    this.home = home;           // 쉬는 자리 (세상 좌표)
    this.doorIn = doorIn;       // 작업실 쪽 문 앞
    this.doorOut = doorOut;     // 창고 쪽 문 앞
    this.deskSide = deskSide;   // 내 책상 옆
    this.shelfFront = {};       // itemId → 선반 앞 자리
    this.path = null;
    this.state = 'idle';        // idle | going | waiting(책상 옆에서 상자 기다림) | returning
    this.carried = null;
    this.mover = { position: elf.group.position, radius: 0.28 };
    world.movers.push(this.mover);
  }

  get busy() { return this.state !== 'idle'; }

  setShelf(itemId, pos) { this.shelfFront[itemId] = pos; }

  // 선물을 가지러 간다. duration 을 주면 그 시간 안에 책상까지 오도록 빠르기를 맞춘다.
  fetch(item, { duration = null, onArrive }) {
    const p = this.elf.group.position;
    const shelf = this.shelfFront[item.id];
    const toShelf = [this.doorIn, this.doorOut, shelf];
    const back = [this.doorOut, this.doorIn, this.deskSide];
    const start = p.clone();
    const all = [start, ...toShelf, ...back];
    let len = 0;
    for (let i = 1; i < all.length; i++) len += all[i].distanceTo(all[i - 1]);
    const pause = 0.5;
    this.speed = duration ? len / Math.max(0.5, duration - pause) : 2.2;
    this.path = [...toShelf.map((v) => ({ v, onReach: null })), ...back.map((v) => ({ v, onReach: null }))];
    // 선반에 닿으면 선물을 든다
    this.path[2].onReach = () => {
      this.pauseLeft = pause;
      this.carried = item.make();
      this.carried.scale.setScalar(1.6);
      this.carried.position.set(0, 0.5, 0.26);
      this.elf.group.add(this.carried);
    };
    this.path[this.path.length - 1].onReach = () => { this.state = 'waiting'; };
    this.item = item;
    this.onArrive = onArrive;
    this.state = 'going';
    this.pauseLeft = 0;
  }

  // 들고 있던 선물을 건넨다 (게임이 상자에 넣음)
  handOver() {
    const obj = this.carried;
    if (obj) this.elf.group.remove(obj);
    this.carried = null;
    this.goHome();
    return obj;
  }

  goHome() {
    if (this.carried) { this.elf.group.remove(this.carried); this.carried = null; }
    this.speed = 2.2;
    this.path = [{ v: this.doorIn }, { v: this.home, onReach: () => { this.state = 'idle'; } }];
    this.state = 'returning';
  }

  update(dt, t) {
    const g = this.elf.group, p = g.position;
    if (this.state === 'idle') {
      g.rotation.y = Math.PI / 2;
      animateElf(this.elf, t, 'idle', 2);
      return;
    }
    if (this.state === 'waiting') {
      animateElf(this.elf, t, 'carry', 0);
      this.elf.legs.forEach((l) => { l.rotation.x = 0; });
      g.rotation.y = Math.PI / 2;
      if (this.onArrive) this.onArrive(this);
      return;
    }
    if (this.pauseLeft > 0) { this.pauseLeft -= dt; animateElf(this.elf, t, 'idle', 0); return; }
    let move = this.speed * dt;
    while (move > 0 && this.path.length) {
      const target = this.path[0].v;
      const dx = target.x - p.x, dz = target.z - p.z, dist = Math.hypot(dx, dz);
      if (dist > 1e-4) g.rotation.y = Math.atan2(dx, dz);
      if (dist <= move) {
        p.x = target.x; p.z = target.z;
        move -= dist;
        const step = this.path.shift();
        if (step.onReach) step.onReach();
        if (this.pauseLeft > 0 || this.state === 'waiting' || this.state === 'idle') break;
      } else {
        p.x += (dx / dist) * move;
        p.z += (dz / dist) * move;
        move = 0;
      }
    }
    animateElf(this.elf, t, this.carried ? 'carry' : 'walk', 0);
  }
}

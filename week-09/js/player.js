// 1인칭 엘프: 마우스로 둘러보고 WASD 로 걷는다. 벽과 가구에 부딪히면 미끄러지듯 비켜 간다.
import * as THREE from 'three';
import { PLAYER } from './config.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export class Player {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.position = new THREE.Vector3();   // 발 위치
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.bobPhase = 0;
    this.bobOffset = 0;
    camera.rotation.order = 'YXZ';
  }

  spawn({ position, yaw = 0 }) {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.resolveCollisions();
    this.applyCamera();
  }

  update(dt, input) {
    // 1) 마우스로 고개 돌리기
    const { dx, dy } = input.consumeMouse();
    this.yaw -= dx * PLAYER.mouseSensitivity;
    this.pitch = clamp(this.pitch - dy * PLAYER.mouseSensitivity, -PLAYER.maxPitch, PLAYER.maxPitch);

    // 2) 가고 싶은 방향 (바라보는 쪽 기준, 위아래로 보는 것과 상관없이 바닥을 따라)
    let f = 0, r = 0;
    if (input.locked) {
      if (input.isDown('KeyW', 'ArrowUp')) f += 1;
      if (input.isDown('KeyS', 'ArrowDown')) f -= 1;
      if (input.isDown('KeyD', 'ArrowRight')) r += 1;
      if (input.isDown('KeyA', 'ArrowLeft')) r -= 1;
    }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let tx = -sin * f + cos * r;
    let tz = -cos * f - sin * r;
    const len = Math.hypot(tx, tz);
    if (len > 0) { tx = (tx / len) * PLAYER.walkSpeed; tz = (tz / len) * PLAYER.walkSpeed; }

    // 3) 속도를 부드럽게 붙이고 줄인다 (갑자기 출발 · 정지하지 않게)
    const rate = len > 0 ? PLAYER.accel : PLAYER.decel;
    const k = 1 - Math.exp(-rate * dt);
    this.velocity.x += (tx - this.velocity.x) * k;
    this.velocity.z += (tz - this.velocity.z) * k;
    if (len === 0 && Math.hypot(this.velocity.x, this.velocity.z) < 0.01) this.velocity.set(0, 0, 0);

    // 4) 조금씩 나눠 움직이며 충돌 처리 (빠르게 움직여도 벽을 뚫지 않게)
    const dist = Math.hypot(this.velocity.x, this.velocity.z) * dt;
    const steps = Math.max(1, Math.ceil(dist / (PLAYER.radius * 0.5)));
    for (let i = 0; i < steps; i++) {
      this.position.x += (this.velocity.x * dt) / steps;
      this.position.z += (this.velocity.z * dt) / steps;
      this.resolveCollisions();
    }

    // 5) 걸을 때 살짝 흔들리는 머리
    const speedRatio = Math.min(1, Math.hypot(this.velocity.x, this.velocity.z) / PLAYER.walkSpeed);
    if (speedRatio > 0.05) this.bobPhase += dt * PLAYER.bobSpeed * speedRatio;
    const targetBob = Math.sin(this.bobPhase) * PLAYER.bobAmount * speedRatio;
    this.bobOffset += (targetBob - this.bobOffset) * Math.min(1, dt * 12);

    this.applyCamera();
  }

  applyCamera() {
    this.camera.position.set(this.position.x, this.position.y + PLAYER.eyeHeight + this.bobOffset, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  // 몸(원)이 상자(벽 · 가구)와 겹치면 바깥으로 밀어낸다.
  // 부딪힌 방향의 속도만 없애서 벽을 따라 미끄러지듯 걷게 된다.
  resolveCollisions() {
    const p = this.position, r = PLAYER.radius;
    const top = p.y + PLAYER.eyeHeight + 0.1;
    for (let iter = 0; iter < 4; iter++) {
      let pushed = false;
      // 걸어 다니는 엘프 (원과 원)
      for (const m of this.world.movers) {
        const dx = p.x - m.position.x, dz = p.z - m.position.z;
        const rr = r + m.radius, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr || d2 < 1e-10) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        p.x += nx * (rr - d); p.z += nz * (rr - d);
        pushed = true;
      }
      for (const { box: b } of this.world.colliders) {
        if (b.max.y <= p.y + PLAYER.stepHeight || b.min.y >= top) continue;
        const cx = clamp(p.x, b.min.x, b.max.x);
        const cz = clamp(p.z, b.min.z, b.max.z);
        const dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;

        let nx, nz, pen;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          nx = dx / d; nz = dz / d; pen = r - d;
        } else {
          // 몸 중심이 상자 안에 들어간 경우: 가장 가까운 면으로 꺼낸다
          const out = [
            [p.x - b.min.x, -1, 0], [b.max.x - p.x, 1, 0],
            [p.z - b.min.z, 0, -1], [b.max.z - p.z, 0, 1],
          ].sort((a, c) => a[0] - c[0])[0];
          pen = out[0] + r; nx = out[1]; nz = out[2];
        }
        p.x += nx * pen;
        p.z += nz * pen;
        const vn = this.velocity.x * nx + this.velocity.z * nz;
        if (vn < 0) { this.velocity.x -= vn * nx; this.velocity.z -= vn * nz; }
        pushed = true;
      }
      if (!pushed) break;
    }
  }
}

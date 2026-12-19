// 리본 포장 놀이: 카메라가 책상 위에서 상자를 내려다보고,
// 마우스로 가로 8자(∞)를 따라 리본을 두른다. 두 바퀴를 돌면 끝.
import * as THREE from 'three';
import { WRAP } from '../config.js';

const ease = (k) => k * k * (3 - 2 * k);

export class Wrapping {
  constructor({ camera, ui }) {
    this.camera = camera;
    this.ui = ui;
    this.canvas = document.getElementById('wrap-canvas');
    this.g = this.canvas.getContext('2d');
    this.active = false;
    addEventListener('resize', () => this.active && this.resize());
  }

  resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    this.canvas.width = innerWidth * dpr;
    this.canvas.height = innerHeight * dpr;
    this.dpr = dpr;
    this.a = Math.min(innerWidth * 0.3, innerHeight * 0.55);   // 8자 크기
    this.cx = innerWidth / 2;
    this.cy = innerHeight / 2;
    this.points = [];
    const N = WRAP.checkpoints;
    for (let i = 0; i < N; i++) this.points.push(this.lemniscate(Math.PI / 2 + (i * 2 * Math.PI) / N));
  }

  // 가로로 누운 8자(∞) 위의 점. t=π/2 가 가운데(교차점)
  lemniscate(t) {
    const s = Math.sin(t), c = Math.cos(t), q = 1 + s * s;
    return { x: this.cx + (this.a * c) / q, y: this.cy + (this.a * s * c) / q };
  }

  // targetPos: 상자 위치(세상 좌표). onRibbon: 다 둘렀을 때, onDone: 카메라가 돌아온 뒤
  start(targetPos, { onRibbon, onDone, color = '#e2b14a' }) {
    this.active = true;
    this.phase = 'in';
    this.k = 0;
    this.onRibbon = onRibbon;
    this.onDone = onDone;
    this.color = color;
    this.fromPos = this.camera.position.clone();
    this.fromQuat = this.camera.quaternion.clone();
    this.toPos = targetPos.clone().add(new THREE.Vector3(0, WRAP.cameraHeight, 0));
    this.toQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, 'YXZ'));
    this.resize();
    this.cursor = { x: this.cx, y: this.cy };
    this.trail = [{ ...this.cursor }];
    this.dir = 0;          // +1 / -1: 어느 쪽으로 돌기 시작했는지
    this.idx = 0;          // 마지막으로 지난 점
    this.steps = 0;        // 지난 점 개수 (한 바퀴 = 점 개수)
    this.ui.showWrap(true);
    this.ui.setWrapProgress(0, WRAP.loops);
  }

  update(dt, mouse) {
    if (!this.active) return;
    const cam = this.camera;
    if (this.phase === 'in' || this.phase === 'out') {
      this.k = Math.min(1, this.k + dt / 0.55);
      const e = ease(this.k);
      const [p0, p1, q0, q1] = this.phase === 'in'
        ? [this.fromPos, this.toPos, this.fromQuat, this.toQuat]
        : [this.toPos, this.fromPos, this.toQuat, this.fromQuat];
      cam.position.lerpVectors(p0, p1, e);
      cam.quaternion.slerpQuaternions(q0, q1, e);
      if (this.k >= 1) {
        if (this.phase === 'in') { this.phase = 'trace'; }
        else { this.active = false; this.ui.showWrap(false); this.onDone && this.onDone(); return; }
      }
    } else if (this.phase === 'trace') {
      this.moveCursor(mouse.dx * WRAP.mouseScale, mouse.dy * WRAP.mouseScale);
      const N = WRAP.checkpoints;
      if (this.steps >= N * WRAP.loops) {
        this.phase = 'tied';
        this.tiedAt = 0;
        this.onRibbon && this.onRibbon();
        this.ui.setWrapProgress(WRAP.loops, WRAP.loops, true);
      }
    } else if (this.phase === 'tied') {
      this.tiedAt += dt;
      if (this.tiedAt > 1.0) { this.phase = 'out'; this.k = 0; }
    }
    this.draw();
  }

  // 마우스를 조금씩 나눠 움직이며 점을 지났는지 본다 (빨리 움직여도 놓치지 않게)
  moveCursor(dx, dy) {
    const dist = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(dist / 8));
    for (let i = 0; i < n; i++) {
      this.cursor.x = Math.max(0, Math.min(innerWidth, this.cursor.x + dx / n));
      this.cursor.y = Math.max(0, Math.min(innerHeight, this.cursor.y + dy / n));
      this.checkProgress();
    }
    if (dist > 0) {
      this.trail.push({ ...this.cursor });
      if (this.trail.length > 900) this.trail.shift();
    }
  }

  checkProgress() {
    const N = WRAP.checkpoints, pts = this.points;
    const r = this.a * WRAP.hitRadius;
    const near = (i) => { const p = pts[((i % N) + N) % N]; return Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y) < r; };
    if (this.dir === 0) {
      // 아직 방향을 안 정함: 가운데에서 오른쪽 위로 가든 오른쪽 아래로 가든 된다
      if (near(1)) { this.dir = 1; this.idx = 1; this.steps = 1; }
      else if (near(N - 1)) { this.dir = -1; this.idx = N - 1; this.steps = 1; }
    } else {
      // 다음 점(또는 하나 건너뛴 점)에 닿으면 앞으로
      for (const jump of [1, 2]) {
        if (near(this.idx + this.dir * jump)) {
          this.idx = (((this.idx + this.dir * jump) % N) + N) % N;
          this.steps += jump;
          break;
        }
      }
    }
    this.ui.setWrapProgress(Math.min(WRAP.loops, this.steps / N), WRAP.loops);
  }

  draw() {
    const g = this.g, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    if (this.phase === 'in' || this.phase === 'out') return;
    const N = WRAP.checkpoints, pts = this.points;

    // 따라 그릴 길 (점선)
    g.setLineDash([10, 12]);
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(255, 250, 235, .55)';
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const p = this.lemniscate(Math.PI / 2 + (i / 120) * Math.PI * 2);
      i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y);
    }
    g.stroke();
    g.setLineDash([]);

    // 리본 (지나온 길)
    const stroke = (w, color) => {
      g.lineWidth = w; g.strokeStyle = color; g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      this.trail.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    };
    stroke(20, 'rgba(60, 20, 10, .45)');
    stroke(15, this.color);
    stroke(4, 'rgba(255, 255, 255, .45)');

    // 다음에 지나갈 점 (반짝)
    if (this.phase === 'trace') {
      const t = performance.now() / 1000;
      const nextIdx = this.dir === 0 ? [1, N - 1] : [this.idx + this.dir];
      for (const ni of nextIdx) {
        const p = pts[((ni % N) + N) % N];
        g.fillStyle = `rgba(255, 220, 120, ${0.55 + 0.35 * Math.sin(t * 8)})`;
        g.beginPath(); g.arc(p.x, p.y, 12 + 3 * Math.sin(t * 8), 0, Math.PI * 2); g.fill();
      }
    }

    // 리본 실패 (커서)
    g.font = '34px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('🎀', this.cursor.x, this.cursor.y);
  }
}

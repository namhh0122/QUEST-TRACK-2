// 키보드 · 마우스 입력. 마우스를 잡는 것(포인터 락)과 ESC 로 푸는 것도 여기서 맡는다.

export class Input {
  constructor(target) {
    this.target = target;
    this.keys = new Set();
    this.locked = false;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.handlers = {};

    addEventListener('keydown', (e) => {
      if (e.code === 'Escape') { this.unlock(); return; }
      if (!this.locked) return;
      this.keys.add(e.code);
      if (e.code === 'KeyE' && !e.repeat) this.emit('interact');
      else if (!e.repeat) this.emit('press', e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // 일부 브라우저에서 가끔 튀는 큰 값이 들어와 화면이 홱 도는 것을 막는다
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.target;
      if (!this.locked) { this.keys.clear(); this.mouseDX = this.mouseDY = 0; }
      this.emit('lockchange', this.locked);
    });
    document.addEventListener('pointerlockerror', () => this.emit('lockerror'));
  }

  on(name, fn) { (this.handlers[name] ||= []).push(fn); }
  emit(name, ...args) { (this.handlers[name] || []).forEach((fn) => fn(...args)); }

  lock() {
    const result = this.target.requestPointerLock();
    // ESC 로 풀고 곧바로 다시 누르면 브라우저가 잠깐 거절한다
    if (result && result.catch) result.catch(() => this.emit('lockerror'));
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isDown(...codes) { return codes.some((c) => this.keys.has(c)); }

  // 지난 프레임 이후 마우스가 움직인 양을 꺼내고 0 으로 되돌린다
  consumeMouse() {
    const d = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = this.mouseDY = 0;
    return d;
  }
}

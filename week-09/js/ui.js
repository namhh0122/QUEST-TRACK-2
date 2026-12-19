// 화면 위 글자들: 시작/일시정지 화면, 조준점, E 키 안내, 알림.

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.overlay = $('overlay');
    this.overlaySub = $('overlay-sub');
    this.overlayButton = $('overlay-button');
    this.crosshair = $('crosshair');
    this.hint = $('hint');
    this.hintText = this.hint.querySelector('span');
    this.toastEl = $('toast');
    this.lockError = $('lock-error');
    this.started = false;
    this.toastTimer = 0;
  }

  onStart(fn) {
    this.overlay.addEventListener('click', () => { this.lockError.hidden = true; fn(); });
  }

  setPlaying(playing) {
    if (playing) this.started = true;
    this.overlay.hidden = playing;
    this.crosshair.hidden = !playing || !$('wrap').hidden;
    if (!playing) {
      this.setHint(null);
      if (this.started) {
        this.overlaySub.textContent = '잠깐 쉬는 중';
        this.overlayButton.textContent = '클릭해서 계속';
      }
    }
  }

  showLockError() { this.lockError.hidden = false; }

  setHint(label) {
    this.hint.hidden = !label;
    this.crosshair.classList.toggle('hot', !!label);
    if (label) this.hintText.textContent = label;
  }

  setHud({ delivered, goal, wish }) {
    $('hud-count').textContent = delivered;
    $('hud-goal').textContent = goal;
    const w = $('hud-wish');
    w.hidden = !wish;
    if (wish) w.textContent = `📜 ${wish}`;
  }

  showLetter(letter, item) {
    const body = $('letter-body');
    body.replaceChildren(...letter.lines.map((line) => {
      const div = document.createElement('div');
      div.textContent = line;
      return div;
    }));
    const wish = document.createElement('div');
    wish.className = 'wish';
    wish.textContent = `${item.emoji} ${item.name}`;
    body.append(wish);
    $('letter-sign').textContent = `— ${letter.name} 올림`;
    $('letter').hidden = false;
    this.setHint(null);
  }

  hideLetter() { $('letter').hidden = true; }

  showWrap(on) {
    $('wrap').hidden = !on;
    this.crosshair.hidden = on || !this.started || !this.overlay.hidden;
    $('hud').style.visibility = on ? 'hidden' : '';
    if (on) this.setHint(null);
  }

  setWrapProgress(loopsDone, loops, finished = false) {
    $('wrap-bar').style.width = `${Math.min(100, (loopsDone / loops) * 100)}%`;
    $('wrap-text').textContent = finished
      ? '🎀 리본 매듭 완성!'
      : `반짝이는 점을 따라 마우스로 가로 8자(∞)를 그려요 · ${Math.floor(loopsDone)} / ${loops} 바퀴`;
  }

  toast(text, ms = 2200) {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastEl.hidden = true; }, ms);
  }
}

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
    this.crosshair.hidden = !playing;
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

  toast(text, ms = 2200) {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { this.toastEl.hidden = true; }, ms);
  }
}

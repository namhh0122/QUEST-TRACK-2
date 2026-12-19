// 게임 규칙: 편지 읽기 → 레일에서 빈 상자 → 책상에 놓기 → 창고에서 선물 → 상자에 넣기
//            → 리본 8자 두 바퀴 → 산타 선물 포대에 넣기 → 다음 편지
import * as THREE from 'three';
import { itemById, josa } from './items.js';
import { makeLetter } from './letters.js';
import { Wrapping } from './wrapping.js';
import { makeGift, BOX_SIZE } from '../world/props.js';

// 상자 색 → 포장지 번호 · 리본 번호 (props.js 의 PAPERS · RIBBONS 순서)
const PAPER_FOR_BOX = [0, 1, 5, 3, 2, 4];
const RIBBON_FOR_BOX = [0, 1, 1, 0, 1, 0];
const RIBBON_CSS = ['#e2b14a', '#c0262e', '#1f6b3a', '#f7f3ea', '#e2b14a'];

const ELF_LINES = [
  '리본은 가로 8자로 두 바퀴! 잊지 마.',
  '편지를 꼭 먼저 읽어. 아이들마다 갖고 싶은 게 달라.',
  '창고는 저 문 너머야. 편의점처럼 칸마다 정리돼 있어.',
  '포장 다 했으면 네 등 뒤 산타 할아버지 포대에 쏙!',
  '오늘 선물이 산더미야… 그래도 즐거워!',
  '레일에서 상자 하나만 가져가. 욕심내면 안 돼~',
];

export class Game {
  constructor({ ui, hand, camera, scene }) {
    this.ui = ui;
    this.hand = hand;
    this.camera = camera;
    this.scene = scene;
    this.mode = 'play';           // 'play' | 'letter' | 'wrap'
    this.holding = null;          // { kind: 'box'|'item'|'gift', obj, itemId? }
    this.desk = { slot: null, letterMesh: null, obj: null };   // obj.userData.box = { colorIndex, itemId, stage }
    this.sack = null;
    this.delivered = 0;
    this.letter = null;
    this.time = 0;
    this.tweens = [];
    this.wrapping = new Wrapping({ camera, ui });
    this.newLetter();
  }

  // ───── 방에서 등록 ─────
  setDesk({ slot, letter }) { this.desk.slot = slot; this.desk.letterMesh = letter; }
  setSack(sack) { this.sack = sack; }
  setConveyor(conveyor) { this.conveyor = conveyor; }

  get deskBox() { return this.desk.obj ? this.desk.obj.userData.box : null; }
  get wantItem() { return itemById(this.letter.itemId); }

  newLetter() {
    this.letter = makeLetter(this.letter && this.letter.itemId);
    this.refreshHud();
  }

  // ───── 편지 ─────
  labelLetter() { return this.letter.read ? `편지 다시 읽기 (${this.letter.name})` : '📜 새 편지 읽기'; }
  readLetter() {
    this.mode = 'letter';
    this.letter.read = true;
    this.ui.showLetter(this.letter, this.wantItem);
    this.refreshHud();
  }
  closeLetter() {
    if (this.mode !== 'letter') return;
    this.mode = 'play';
    this.ui.hideLetter();
  }

  // ───── 레일 상자 ─────
  labelRailBox() { return '빈 상자 집기'; }
  takeRailBox(slot) {
    if (this.holding) return this.ui.toast('손에 든 걸 먼저 내려놓아요');
    if (this.desk.obj) return this.ui.toast('책상에 이미 상자가 있어요');
    const obj = this.conveyor.take(slot, this.time);
    if (!obj) return;
    this.hand.hold(obj, { scale: 0.75 });
    this.holding = { kind: 'box', obj };
    this.refreshHud();
  }

  // ───── 내 책상 ─────
  labelDesk() {
    const h = this.holding, box = this.deskBox;
    if (h && h.kind === 'box') return box ? '책상에 이미 상자가 있어요' : '상자 내려놓기';
    if (h && h.kind === 'item') return box && !box.itemId ? `${josa(itemById(h.itemId).name, '을', '를')} 상자에 넣기` : '내 포장 책상';
    if (h && h.kind === 'gift') return '내 포장 책상';
    if (box && box.stage === 'done') return '포장한 선물 들기';
    if (box && box.itemId) return '🎀 리본 포장하기';
    return '내 포장 책상';
  }
  useDesk() {
    const h = this.holding, box = this.deskBox;
    if (h && h.kind === 'box') {
      if (box) return this.ui.toast('책상에 이미 상자가 있어요');
      const obj = this.hand.drop();
      this.desk.slot.add(obj);
      obj.position.set(0, 0, 0);
      this.desk.obj = obj;
      this.holding = null;
    } else if (h && h.kind === 'item') {
      if (!box) return this.ui.toast('먼저 레일에서 빈 상자를 가져와 책상에 놓아요');
      if (box.itemId) return this.ui.toast('상자에 이미 선물이 들어 있어요');
      if (!this.letter.read) return this.ui.toast('📜 먼저 편지를 읽어 봐요');
      if (h.itemId !== this.letter.itemId) {
        return this.ui.toast(`❌ ${josa(this.letter.name, '이는', '는')} ${josa(this.wantItem.name, '을', '를')} 갖고 싶대요!`);
      }
      const obj = this.hand.drop();
      this.desk.obj.add(obj);
      obj.position.set(0, 0.03, 0);
      obj.rotation.y = 0.3;
      obj.scale.setScalar(0.9);
      box.itemId = h.itemId;
      this.holding = null;
    } else if (h && h.kind === 'gift') {
      return this.ui.toast('🎅 뒤쪽 산타 선물 포대에 넣어요');
    } else if (box && box.stage === 'done') {
      const obj = this.desk.obj;
      this.desk.obj = null;
      this.hand.hold(obj, { scale: 0.75 });
      this.holding = { kind: 'gift', obj };
    } else if (box && box.itemId) {
      this.startWrap();
      return;
    } else if (box) {
      return this.ui.toast(this.letter.read ? `🏪 창고에서 ${josa(this.wantItem.name, '을', '를')} 가져와요` : '📜 먼저 편지를 읽어 봐요');
    } else {
      return this.ui.toast('📦 레일에서 빈 상자를 가져와요');
    }
    this.refreshHud();
  }

  // ───── 포장 ─────
  startWrap() {
    const old = this.desk.obj, data = old.userData.box;
    const { w, h, d } = BOX_SIZE;
    const paper = PAPER_FOR_BOX[data.colorIndex], ribbon = RIBBON_FOR_BOX[data.colorIndex];
    // 뚜껑을 덮고 포장지를 싼 상자로 바꾼다 (리본은 아직)
    const wrapped = makeGift({ w, h, d, paper, ribbon, ribbonOn: false });
    wrapped.userData.box = { ...data, stage: 'paper' };
    this.desk.slot.remove(old);
    this.desk.slot.add(wrapped);
    this.desk.obj = wrapped;
    this.mode = 'wrap';
    this.ui.setHint(null);
    const target = new THREE.Vector3();
    wrapped.getWorldPosition(target);
    target.y += h;
    this.wrapping.start(target, {
      color: RIBBON_CSS[ribbon],
      onRibbon: () => {
        // 리본을 다 두르면 리본 · 나비매듭이 있는 상자로 바꾼다
        const done = makeGift({ w, h, d, paper, ribbon });
        done.userData.box = { ...data, stage: 'done' };
        this.desk.slot.remove(this.desk.obj);
        this.desk.slot.add(done);
        this.desk.obj = done;
        this.ui.toast('🎀 포장 완료!');
      },
      onDone: () => {
        this.mode = 'play';
        this.onWrapFinished && this.onWrapFinished();
        this.refreshHud();
      },
    });
    this.refreshHud();
  }

  // ───── 창고 선반 ─────
  labelShelf(itemId) {
    const it = itemById(itemId), h = this.holding;
    if (!h) return `${it.emoji} ${it.name} 꺼내기`;
    if (h.kind === 'item') return h.itemId === itemId ? `${it.name} 다시 놓기` : `${itemById(h.itemId).name} 놓고 ${it.name} 꺼내기`;
    return `${it.emoji} ${it.name}`;
  }
  useShelf(itemId) {
    const h = this.holding, it = itemById(itemId);
    if (h && h.kind !== 'item') return this.ui.toast('손에 든 걸 먼저 내려놓아요');
    if (h) this.hand.drop();   // 들고 있던 선물은 제자리에 놓는다
    if (h && h.itemId === itemId) { this.holding = null; this.refreshHud(); return; }
    const obj = it.make();
    this.hand.hold(obj, { scale: 1.3, rotY: -0.3 });
    this.holding = { kind: 'item', obj, itemId };
    if (this.letter.read && itemId !== this.letter.itemId) this.ui.toast(`편지에는 ${josa(this.wantItem.name, '이', '가')} 적혀 있었어요`);
    this.refreshHud();
  }

  // ───── 산타 선물 포대 ─────
  labelSack() {
    if (this.holding && this.holding.kind === 'gift') return '🎅 산타 선물 포대에 넣기';
    return `산타 선물 포대 (${this.delivered}개)`;
  }
  useSack() {
    if (!this.holding || this.holding.kind !== 'gift') {
      return this.ui.toast(this.holding ? '포장한 선물만 넣을 수 있어요' : '선물을 포장해서 넣어요');
    }
    const obj = this.hand.drop();
    // 포대 위에서 쏙 들어가는 모습
    const top = new THREE.Vector3();
    this.sack.getWorldPosition(top);
    top.y += 1.35 * this.sack.scale.y;
    this.scene.add(obj);
    obj.position.copy(top);
    obj.scale.setScalar(0.7);
    this.tween(0.6, (k) => {
      obj.position.y = top.y - k * 0.55;
      obj.rotation.y = k * 3;
      obj.scale.setScalar(0.7 * (1 - k * 0.9));
    }, () => this.scene.remove(obj));
    const name = this.letter.name;
    this.delivered++;
    this.holding = null;
    const base = 1 + Math.min(this.delivered, 12) * 0.025;
    this.tween(0.35, (k) => this.sack.scale.setScalar(base + Math.sin(k * Math.PI) * 0.08));
    this.ui.toast(`🎅 ${name}의 선물 완성! 오늘 ${this.delivered}개째`, 2600);
    this.newLetter();
  }

  // ───── 다른 엘프 ─────
  talkElf(elf) {
    elf.line = (elf.line ?? Math.floor(Math.random() * ELF_LINES.length)) + 1;
    this.ui.toast(`🧝 ${elf.name}: "${ELF_LINES[elf.line % ELF_LINES.length]}"`, 3200);
  }

  // ───── 화면 위 안내 ─────
  goal() {
    const h = this.holding, box = this.deskBox, L = this.letter, want = this.wantItem;
    if (this.mode === 'wrap') return '🎀 마우스로 가로 8자(∞)를 따라 리본을 두 바퀴 둘러요';
    if (h && h.kind === 'gift') return '🎅 등 뒤 산타 선물 포대에 넣어요';
    if (box && box.stage === 'done') return '🎁 포장한 선물을 들어요';
    if (box && box.itemId) return '🎀 책상에서 E — 리본으로 포장해요';
    if (h && h.kind === 'box') return '📦 상자를 내 책상에 놓아요';
    if (!L.read) return '📜 책상 위 편지를 읽어요';
    if (!box) return '📦 레일에서 빈 상자를 하나 가져와요';
    if (h && h.kind === 'item') {
      return h.itemId === L.itemId ? `🎁 ${josa(want.name, '을', '를')} 책상 위 상자에 넣어요` : `❌ 편지와 달라요 — 창고에서 ${josa(want.name, '을', '를')} 찾아요`;
    }
    return `🏪 선물 창고에서 ${josa(want.name, '을', '를')} 가져와요`;
  }

  refreshHud() {
    const L = this.letter;
    this.ui.setHud({
      delivered: this.delivered,
      goal: this.goal(),
      wish: L.read ? `${L.name}: ${this.wantItem.emoji} ${this.wantItem.name}` : null,
    });
  }

  tween(dur, fn, done) { this.tweens.push({ t: 0, dur, fn, done }); }

  update(dt, t) {
    this.time = t;
    for (const tw of [...this.tweens]) {
      tw.t += dt;
      const k = Math.min(1, tw.t / tw.dur);
      tw.fn(k);
      if (k >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.done && tw.done(); }
    }
    // 새 편지는 살짝 반짝인다
    const lm = this.desk.letterMesh;
    if (lm) lm.material.emissiveIntensity = this.letter.read ? 0 : 0.25 + 0.25 * Math.sin(t * 5);
  }
}

// 게임 규칙: 편지 읽기 → 레일에서 빈 상자 → 책상에 놓기 → 창고에서 선물 → 상자에 넣기
//            → 리본 8자 두 바퀴 → 산타 선물 포대에 넣기 → 다음 편지
// 많이 포장할수록 보상이 열린다 (PERKS):
//   10개 엘프 협력(F) · 20개 자동 리본 · 50개 자동 공장(G, 10초에 1개) · 100개 산타 할아버지의 상
import * as THREE from 'three';
import { itemById, josa } from './items.js';
import { makeLetter } from './letters.js';
import { Wrapping } from './wrapping.js';
import { makeGift, BOX_SIZE } from '../world/props.js';
import { makeSanta, animateSanta } from '../world/santa.js';

// 상자 색 → 포장지 번호 · 리본 번호 (props.js 의 PAPERS · RIBBONS 순서)
const PAPER_FOR_BOX = [0, 1, 5, 3, 2, 4];
const RIBBON_FOR_BOX = [0, 1, 1, 0, 1, 0];
const RIBBON_CSS = ['#e2b14a', '#c0262e', '#1f6b3a', '#f7f3ea', '#e2b14a'];

export const PERKS = { helper: 10, autoRibbon: 20, autoFactory: 50, santa: 100 };
const AUTO_CYCLE = 10;   // 자동 공장: 선물 하나에 걸리는 시간(초)

const ELF_LINES = [
  '리본은 가로 8자로 두 바퀴! 잊지 마.',
  '편지를 꼭 먼저 읽어. 아이들마다 갖고 싶은 게 달라.',
  '창고는 저 문 너머야. 편의점처럼 칸마다 정리돼 있어.',
  '포장 다 했으면 네 등 뒤 산타 할아버지 포대에 쏙!',
  '오늘 선물이 산더미야… 그래도 즐거워!',
  '10개를 포장하면 도토리가 도와준대. F 키를 눌러 봐!',
  '100개를 포장하면 산타 할아버지가 직접 오신다는 소문이 있어…',
];
const SANTA_LINES = [
  '호호호! 올해 최고의 엘프는 바로 너란다!',
  '덕분에 아이들이 모두 웃게 될 거야. 고맙구나!',
  '루돌프도 네 포장 솜씨를 칭찬하더구나. 호호호!',
];

export class Game {
  constructor({ ui, hand, camera, scene }) {
    this.ui = ui;
    this.hand = hand;
    this.camera = camera;
    this.scene = scene;
    this.world = null;
    this.mode = 'play';           // 'play' | 'letter' | 'wrap' | 'award'
    this.holding = null;          // { kind: 'box'|'item'|'gift', obj, itemId? }
    this.desk = { slot: null, letterMesh: null, obj: null };   // obj.userData.box = { colorIndex, itemId, stage }
    this.sack = null;
    this.helper = null;
    this.delivered = 0;
    this.letter = null;
    this.time = 0;
    this.tweens = [];
    this.ribbonBusy = false;
    this.auto = { on: false, stopAsked: false, t: 0, stage: 0 };
    this.santa = null;
    this.wrapping = new Wrapping({ camera, ui });
    this.newLetter();
  }

  // ───── 방에서 등록 ─────
  setDesk({ slot, letter }) { this.desk.slot = slot; this.desk.letterMesh = letter; }
  setSack(sack) { this.sack = sack; }
  setConveyor(conveyor) { this.conveyor = conveyor; }
  setHelper(helper) { this.helper = helper; }

  get deskBox() { return this.desk.obj ? this.desk.obj.userData.box : null; }
  get wantItem() { return itemById(this.letter.itemId); }
  has(perk) { return this.delivered >= PERKS[perk]; }

  newLetter() {
    this.letter = makeLetter(this.letter && this.letter.itemId);
    this.refreshHud();
  }

  // 자동 공장이 돌고 있으면 손으로 하는 일은 막는다
  blockedByAuto() {
    if (!this.auto.on) return false;
    this.ui.toast('⚙️ 자동 공장이 돌아가는 중이에요 (G 키로 끄기)');
    return true;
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
    if (this.blockedByAuto()) return;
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
    if (this.auto.on) return '⚙️ 자동 공장 작동 중';
    if (h && h.kind === 'box') return box ? '책상에 이미 상자가 있어요' : '상자 내려놓기';
    if (h && h.kind === 'item') return box && !box.itemId ? `${josa(itemById(h.itemId).name, '을', '를')} 상자에 넣기` : '내 포장 책상';
    if (h && h.kind === 'gift') return '내 포장 책상';
    if (box && box.stage === 'done') return '포장한 선물 들기';
    if (box && box.itemId) return this.has('autoRibbon') ? '🎀 리본 자동으로 묶기' : '🎀 리본 포장하기';
    return '내 포장 책상';
  }
  useDesk() {
    if (this.blockedByAuto() || this.ribbonBusy) return;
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
      this.putItemInBox(this.hand.drop(), h.itemId);
      this.holding = null;
    } else if (h && h.kind === 'gift') {
      return this.ui.toast('🎅 뒤쪽 산타 선물 포대에 넣어요');
    } else if (box && box.stage === 'done') {
      const obj = this.desk.obj;
      this.desk.obj = null;
      this.hand.hold(obj, { scale: 0.75 });
      this.holding = { kind: 'gift', obj };
    } else if (box && box.itemId) {
      if (this.has('autoRibbon')) this.autoRibbon();
      else this.startWrap();
      return;
    } else if (box) {
      return this.ui.toast(this.letter.read ? `🏪 창고에서 ${josa(this.wantItem.name, '을', '를')} 가져와요` : '📜 먼저 편지를 읽어 봐요');
    } else {
      return this.ui.toast('📦 레일에서 빈 상자를 가져와요');
    }
    this.refreshHud();
  }

  putItemInBox(obj, itemId) {
    this.desk.obj.add(obj);
    obj.position.set(0, 0.03, 0);
    obj.rotation.set(0, 0.3, 0);
    obj.scale.setScalar(0.9);
    this.deskBox.itemId = itemId;
    this.refreshHud();
  }

  // 책상 위 상자를 포장된 모양으로 바꾼다 (ribbonOn: 리본까지)
  swapDeskBox(ribbonOn) {
    const data = this.deskBox;
    const { w, h, d } = BOX_SIZE;
    const gift = makeGift({ w, h, d, paper: PAPER_FOR_BOX[data.colorIndex], ribbon: RIBBON_FOR_BOX[data.colorIndex], ribbonOn });
    gift.userData.box = { ...data, stage: ribbonOn ? 'done' : 'paper' };
    this.desk.slot.remove(this.desk.obj);
    this.desk.slot.add(gift);
    this.desk.obj = gift;
    return gift;
  }

  // ───── 포장: 8자 그리기 ─────
  startWrap() {
    const paperBox = this.swapDeskBox(false);
    this.mode = 'wrap';
    this.ui.setHint(null);
    const target = new THREE.Vector3();
    paperBox.getWorldPosition(target);
    target.y += BOX_SIZE.h;
    this.wrapping.start(target, {
      color: RIBBON_CSS[RIBBON_FOR_BOX[this.deskBox.colorIndex]],
      onRibbon: () => { this.swapDeskBox(true); this.ui.toast('🎀 포장 완료!'); },
      onDone: () => {
        this.mode = 'play';
        this.onWrapFinished && this.onWrapFinished();
        this.refreshHud();
      },
    });
    this.refreshHud();
  }

  // ───── 포장: 자동 리본 (20개부터) ─────
  autoRibbon(done) {
    this.ribbonBusy = true;
    const paperBox = this.swapDeskBox(false);
    this.tween(0.45, (k) => paperBox.scale.setScalar(1 + 0.1 * Math.sin(k * Math.PI)), () => {
      const gift = this.swapDeskBox(true);
      this.tween(0.35, (k) => gift.scale.setScalar(1 + 0.15 * Math.sin(k * Math.PI)), () => {
        this.ribbonBusy = false;
        this.refreshHud();
        done && done();
      });
      if (!this.auto.on) this.ui.toast('🎀 리본이 저절로 묶였어요!');
    });
  }

  // ───── 창고 선반 ─────
  labelShelf(itemId) {
    const it = itemById(itemId), h = this.holding;
    if (!h) return `${it.emoji} ${it.name} 꺼내기`;
    if (h.kind === 'item') return h.itemId === itemId ? `${it.name} 다시 놓기` : `${itemById(h.itemId).name} 놓고 ${it.name} 꺼내기`;
    return `${it.emoji} ${it.name}`;
  }
  useShelf(itemId) {
    if (this.blockedByAuto()) return;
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
    if (this.blockedByAuto()) return;
    if (!this.holding || this.holding.kind !== 'gift') {
      return this.ui.toast(this.holding ? '포장한 선물만 넣을 수 있어요' : '선물을 포장해서 넣어요');
    }
    const obj = this.hand.drop();
    this.holding = null;
    const top = this.sackTop();
    this.scene.add(obj);
    obj.position.copy(top);
    obj.scale.setScalar(0.7);
    this.dropIntoSack(obj, top);
    this.delivered1();
  }

  sackTop() {
    const top = new THREE.Vector3();
    this.sack.getWorldPosition(top);
    top.y += 1.35 * this.sack.scale.y;
    return top;
  }

  // 포대 위에서 쏙 들어가는 모습
  dropIntoSack(obj, top) {
    const s0 = obj.scale.x;
    this.tween(0.6, (k) => {
      obj.position.set(top.x, top.y - k * 0.55, top.z);
      obj.rotation.y = k * 3;
      obj.scale.setScalar(s0 * (1 - k * 0.9));
    }, () => obj.parent && obj.parent.remove(obj));
  }

  // 선물 하나 완성: 숫자 올리고, 포대 부풀리고, 보상 확인, 다음 편지
  delivered1() {
    const name = this.letter.name;
    this.delivered++;
    const base = 1 + Math.min(this.delivered, 12) * 0.025;
    this.tween(0.35, (k) => this.sack.scale.setScalar(base + Math.sin(k * Math.PI) * 0.08));
    if (!this.checkPerks()) this.ui.toast(`🎅 ${name}의 선물 완성! 오늘 ${this.delivered}개째`, 2600);
    this.newLetter();
  }

  checkPerks() {
    const n = this.delivered;
    if (n === PERKS.helper) {
      this.ui.banner('🤝 엘프 협력 열림!', `이제 F 키를 누르면 ${this.helper ? this.helper.name : '엘프'}가 창고에서 선물을 가져다줘요`);
    } else if (n === PERKS.autoRibbon) {
      this.ui.banner('🎀 자동 리본 열림!', '이제 책상에서 E 만 누르면 리본이 저절로 묶여요');
    } else if (n === PERKS.autoFactory) {
      this.ui.banner('⚙️ 자동 공장 열림!', 'G 키를 누르면 10초마다 선물 하나가 저절로 포장돼요');
    } else if (n === PERKS.santa) {
      this.ui.banner('🎅 산타 할아버지가 오셨어요!', '선물 100개 달성!');
      this.santaArrives();
    } else return false;
    return true;
  }

  // ───── 엘프 협력 (10개부터, F 키) ─────
  callHelper() {
    const hp = this.helper;
    if (!this.has('helper')) return this.ui.toast(`🔒 선물 ${PERKS.helper}개를 포장하면 엘프 협력이 열려요 (지금 ${this.delivered}개)`);
    if (this.blockedByAuto()) return;
    if (hp.busy) return this.ui.toast(`🤝 ${hp.name}가 벌써 움직이고 있어요`);
    const box = this.deskBox;
    if (box && box.itemId) return this.ui.toast('상자에 이미 선물이 들어 있어요');
    const item = this.wantItem;
    hp.fetch(item, { onArrive: (h) => this.helperArrived(h) });
    this.ui.toast(`🤝 ${hp.name}: "${josa(item.name, '을', '를')} 가져올게!"`);
    this.refreshHud();
  }

  // 도토리가 책상 옆에 도착해서 기다리는 동안 매 프레임 불린다
  helperArrived(h) {
    if (h.item.id !== this.letter.itemId) { h.goHome(); return; }   // 그새 편지가 바뀜
    const box = this.deskBox;
    if (box && box.itemId) { h.goHome(); return; }                   // 이미 누가 넣음
    if (!box || box.stage !== 'open') return;                          // 상자가 올 때까지 기다림
    this.putItemInBox(h.handOver(), h.item.id);
    if (!this.auto.on) this.ui.toast(`🤝 ${josa(h.name, '이가', '가')} ${josa(h.item.name, '을', '를')} 상자에 넣어 줬어요`);
  }

  // ───── 자동 공장 (50개부터, G 키) ─────
  toggleAuto() {
    if (!this.has('autoFactory')) return this.ui.toast(`🔒 선물 ${PERKS.autoFactory}개를 포장하면 자동 공장이 열려요 (지금 ${this.delivered}개)`);
    const a = this.auto;
    if (a.on) {
      a.stopAsked = !a.stopAsked;
      this.ui.toast(a.stopAsked ? '⚙️ 지금 선물까지만 만들고 멈출게요' : '⚙️ 계속 돌릴게요');
      this.refreshHud();
      return;
    }
    if (this.holding || this.desk.obj || this.ribbonBusy || (this.helper && this.helper.busy)) {
      return this.ui.toast('손과 책상을 비우면 자동 공장을 켤 수 있어요');
    }
    Object.assign(a, { on: true, stopAsked: false, t: 0, stage: 0 });
    this.ui.toast('⚙️ 자동 공장 켜짐! 10초마다 선물 하나');
    this.refreshHud();
  }

  // 날아가는 모습: 세상 좌표 from → parent 안의 to 자리
  fly(obj, from, parent, to, dur, done) {
    this.scene.add(obj);
    const end = parent.localToWorld(to.clone());
    this.tween(dur, (k) => {
      obj.position.lerpVectors(from, end, k);
      obj.position.y += Math.sin(k * Math.PI) * 0.5;
      obj.rotation.y = k * Math.PI * 2;
    }, () => {
      parent.add(obj);
      obj.position.copy(to);
      obj.rotation.set(0, 0, 0);
      done && done();
    });
  }

  updateAuto(dt) {
    const a = this.auto;
    if (!a.on) return;
    a.t += dt;
    const L = this.letter, item = this.wantItem;
    if (a.stage === 0) {
      L.read = true;
      this.ui.toast(`⚙️ ${L.name}의 ${item.emoji} ${item.name} 포장 시작`, 1800);
      a.stage = 1; a.t = 0;
      this.refreshHud();
    } else if (a.stage === 1 && a.t >= 0.4) {
      // 레일에서 상자가 책상으로 날아온다
      const slot = this.conveyor.slots.find((s) => s.obj);
      if (!slot) return;
      const from = slot.obj.getWorldPosition(new THREE.Vector3());
      const obj = this.conveyor.take(slot, this.time);
      this.fly(obj, from, this.desk.slot, new THREE.Vector3(), 0.9, () => { this.desk.obj = obj; this.refreshHud(); });
      a.stage = 2;
    } else if (a.stage === 2 && a.t >= 1.4) {
      // 도토리가 창고에서 선물을 가져온다 (5초 안에)
      this.helper.fetch(item, { duration: 5, onArrive: (h) => this.helperArrived(h) });
      a.stage = 3;
    } else if (a.stage === 3 && this.deskBox && this.deskBox.itemId) {
      a.stage = 4;
      this.autoRibbon(() => { a.stage = 5; });
    } else if (a.stage === 5 && a.t >= AUTO_CYCLE - 1.4) {
      // 포장한 선물이 포대로 날아간다
      const obj = this.desk.obj;
      this.desk.obj = null;
      const from = obj.getWorldPosition(new THREE.Vector3());
      const top = this.sackTop();
      a.stage = 6;
      this.fly(obj, from, this.scene, top, 0.7, () => { this.dropIntoSack(obj, top); this.delivered1(); });
    } else if (a.stage === 6 && a.t >= AUTO_CYCLE) {
      a.stage = 0;
      if (a.stopAsked) { a.on = false; this.ui.toast('⚙️ 자동 공장 꺼짐'); }
      this.refreshHud();
    }
  }

  // ───── 산타 할아버지 (100개) ─────
  santaArrives() {
    if (this.santa) return;
    const s = makeSanta();
    s.group.position.set(0, 0, -5.2);
    this.scene.add(s.group);
    this.santa = s;
    s.path = [new THREE.Vector3(0, 0, -3.0), new THREE.Vector3(-0.9, 0, -1.6)];
    s.state = 'walk';
    s.group.userData.interactable = {
      id: 'santa', label: '🎅 산타 할아버지와 이야기하기',
      onInteract: () => { s.line = ((s.line ?? -1) + 1) % SANTA_LINES.length; this.ui.toast(`🎅 "${SANTA_LINES[s.line]}"`, 3000); },
    };
    this.world.rayTargets.push(s.group);
    this.world.movers.push({ position: s.group.position, radius: 0.45 });
  }

  updateSanta(dt, t) {
    const s = this.santa;
    if (!s) return;
    const p = s.group.position;
    if (s.state === 'walk') {
      const goal = s.path[0];
      const dx = goal.x - p.x, dz = goal.z - p.z, dist = Math.hypot(dx, dz);
      const step = 1.2 * dt;
      s.group.rotation.y = Math.atan2(dx, dz);
      if (dist <= step) {
        p.x = goal.x; p.z = goal.z;
        s.path.shift();
        if (!s.path.length) { s.state = 'arrived'; s.waveUntil = t + 4; }
      } else { p.x += (dx / dist) * step; p.z += (dz / dist) * step; }
      animateSanta(s, t, 'walk');
    } else {
      // 나를 바라본다
      const cam = this.camera.position;
      const want = Math.atan2(cam.x - p.x, cam.z - p.z);
      let diff = want - s.group.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      s.group.rotation.y += diff * Math.min(1, dt * 4);
      animateSanta(s, t, t < s.waveUntil ? 'wave' : 'idle');
      if (s.state === 'arrived' && this.mode === 'play') {
        s.state = 'awarded';
        this.mode = 'award';
        this.ui.setHint(null);
        this.ui.showAward(this.delivered);
        this.ui.toast('🎅 "호호호! 정말 수고했구나!"', 3000);
      }
    }
  }

  closeAward() {
    if (this.mode !== 'award') return;
    this.mode = 'play';
    this.ui.hideAward();
    this.refreshHud();
  }

  // ───── 다른 엘프 ─────
  talkElf(elf) {
    elf.line = (elf.line ?? Math.floor(Math.random() * ELF_LINES.length)) + 1;
    this.ui.toast(`🧝 ${elf.name}: "${ELF_LINES[elf.line % ELF_LINES.length]}"`, 3200);
  }

  // ───── 키 ─────
  onKey(code) {
    if (this.mode !== 'play') return;
    if (code === 'KeyF') this.callHelper();
    if (code === 'KeyG') this.toggleAuto();
  }

  // ───── 화면 위 안내 ─────
  goal() {
    const h = this.holding, box = this.deskBox, L = this.letter, want = this.wantItem;
    if (this.auto.on) return this.auto.stopAsked ? '⚙️ 자동 공장: 이번 선물까지만 만들어요' : '⚙️ 자동 공장이 10초마다 선물을 만들어요 (G 끄기)';
    if (this.mode === 'wrap') return '🎀 마우스로 가로 8자(∞)를 따라 리본을 두 바퀴 둘러요';
    if (h && h.kind === 'gift') return '🎅 등 뒤 산타 선물 포대에 넣어요';
    if (box && box.stage === 'done') return '🎁 포장한 선물을 들어요';
    if (box && box.itemId) return this.has('autoRibbon') ? '🎀 책상에서 E — 리본이 저절로 묶여요' : '🎀 책상에서 E — 리본으로 포장해요';
    if (h && h.kind === 'box') return '📦 상자를 내 책상에 놓아요';
    if (this.helper && this.helper.state === 'waiting' && !box) return `📦 ${josa(this.helper.name, '이가', '가')} 기다려요 — 상자를 책상에 놓아요`;
    if (this.helper && this.helper.busy && this.helper.state !== 'returning') return `🤝 ${josa(this.helper.name, '이가', '가')} ${josa(want.name, '을', '를')} 가지러 갔어요`;
    if (!L.read) return '📜 책상 위 편지를 읽어요';
    if (!box) return '📦 레일에서 빈 상자를 하나 가져와요';
    if (h && h.kind === 'item') {
      return h.itemId === L.itemId ? `🎁 ${josa(want.name, '을', '를')} 책상 위 상자에 넣어요` : `❌ 편지와 달라요 — 창고에서 ${josa(want.name, '을', '를')} 찾아요`;
    }
    return `🏪 선물 창고에서 ${josa(want.name, '을', '를')} 가져와요${this.has('helper') ? ' (F: 도움 받기)' : ''}`;
  }

  refreshHud() {
    const L = this.letter;
    this.ui.setHud({
      delivered: this.delivered,
      goal: this.goal(),
      wish: L.read ? `${L.name}: ${this.wantItem.emoji} ${this.wantItem.name}` : null,
    });
    this.ui.setPerks({
      delivered: this.delivered,
      perks: PERKS,
      helperName: this.helper ? this.helper.name : '엘프',
      autoOn: this.auto.on,
      santaMet: !!this.santa,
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
    const helperWas = this.helper && this.helper.state;
    if (this.helper) this.helper.update(dt, t);
    if (this.helper && this.helper.state !== helperWas) this.refreshHud();
    this.updateAuto(dt);
    this.updateSanta(dt, t);
    // 새 편지는 살짝 반짝인다
    const lm = this.desk.letterMesh;
    if (lm) lm.material.emissiveIntensity = this.letter.read ? 0 : 0.25 + 0.25 * Math.sin(t * 5);
  }
}

// 주고받는 코드는 모두 이 파일에 모아 둔다.
// 값은 Realtime Database 의 apps/namhh0122/rooms/(방 코드) 아래에 둔다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, get, set, push, remove, update, query, limitToLast, runTransaction,
  onValue, onChildAdded, onChildChanged, onChildRemoved, onDisconnect, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// 선생님이 우리 반에 만들어 준 프로젝트 (공개해도 되는 이름표)
const firebaseConfig = {
  apiKey: "AIzaSyBHAxOD0IbfXH7YK6uY4gI8bxf7dS3gszE",
  authDomain: "quest08-realtime-test.firebaseapp.com",
  databaseURL: "https://quest08-realtime-test-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quest08-realtime-test",
  storageBucket: "quest08-realtime-test.firebasestorage.app",
  messagingSenderId: "318241573036",
  appId: "1:318241573036:web:ef37549ffaf0fe5adb7709"
};

// 내 GitHub 아이디(소문자). 내 방은 모두 이 아래에 만든다.
const APP_ID = "namhh0122";
const ROOMS = `apps/${APP_ID}/rooms`;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

let myUid = null;

// 익명 로그인: 페이지를 열면 저절로 된다. 같은 브라우저면 지난번과 같은 사람(uid)으로 돌아온다.
export function login() {
  return new Promise((resolve, reject) => {
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) { stop(); myUid = user.uid; resolve(user.uid); return; }
      signInAnonymously(auth).catch((e) => { stop(); reject(e); });
    }, reject);
  });
}

export function uid() { return myUid; }

// 헷갈리는 글자(0, O, 1, I)는 빼고 만든다.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode() {
  let s = "";
  for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return s;
}

// ① 방 만들기: 아무도 안 쓰는 코드를 찾아 owner 를 나로 적는다. 서버가 받아 준 뒤에 코드를 돌려준다.
export async function createRoom() {
  for (let tries = 0; tries < 10; tries++) {
    const code = randomCode();
    const ownerRef = ref(db, `${ROOMS}/${code}/owner`);
    if ((await get(ownerRef)).exists()) continue;
    try {
      await set(ownerRef, myUid);
      return code;
    } catch (e) {
      // 그 사이에 누가 먼저 만들었으면 다른 코드로 다시
      if ((await get(ownerRef)).exists()) continue;
      throw e;
    }
  }
  throw new Error("빈 방 코드를 찾지 못했어요. 다시 눌러 주세요.");
}

// ── 지금 들어가 있는 방 ──
let room = null; // { code, name, stops: [], connRef, pending: Set, raw: Map, game, strokes, pendingChunks: Set, frozen }

// ② 방에 들어가기. handlers = { members(obj), online(obj), messages(list), state({game, strokes}), error(e) }
export async function joinRoom(code, name, handlers) {
  leaveRoom();
  const base = `${ROOMS}/${code}`;
  const owner = await get(ref(db, `${base}/owner`));
  if (!owner.exists()) throw new Error(`"${code}" 방이 없어요. 방 코드를 다시 확인해 주세요.`);

  // 나를 방 사람으로 적는다 (같은 사람이 다시 오면 별명만 바뀐다)
  await set(ref(db, `${base}/members/${myUid}`), { name });

  const r = { code, name, base, stops: [], connRef: null, pending: new Set(), raw: new Map(),
    game: null, strokes: null, pendingChunks: new Set(), frozen: null };
  room = r;
  const fail = (e) => handlers.error(e);
  r.fail = fail;

  // ⑤ 그림 맞히기: 문제·점수(state/game)와 그림(state/strokes)
  r.emitState = () => handlers.state({ game: r.game, strokes: currentStrokes(r) });
  r.stops.push(onValue(ref(db, `${base}/state/game`), (s) => { r.game = s.val(); r.emitState(); }, fail));
  r.stops.push(onValue(ref(db, `${base}/state/strokes`), (s) => { r.strokes = s.val(); r.emitState(); }, fail));

  // ③ 방 사람들과 지금 들어와 있는지
  r.stops.push(onValue(ref(db, `${base}/members`), (s) => handlers.members(s.val() || {}), fail));
  r.stops.push(onValue(ref(db, `${base}/online`), (s) => handlers.online(s.val() || {}), fail));

  // 들어와 있음 표시: 탭마다 online/(나)/(연결 하나) 를 하나씩 만든다.
  // 연결이 끊기면(탭 닫기, 뒤로 가기, 다른 주소) 서버가 그 연결 하나만 지운다.
  // 그래서 탭 두 개 중 하나만 닫으면 남은 탭 덕분에 계속 들어와 있는 것으로 보인다.
  r.stops.push(onValue(ref(db, ".info/connected"), (s) => {
    if (s.val() === true && room === r) addConnection(r, fail);
  }));

  // ④ 대화: 서버가 받아 준 말만 화면에 보낸다
  const emit = () => {
    const list = [];
    for (const [key, m] of r.raw) if (!r.pending.has(key)) list.push({ key, ...m });
    list.sort((a, b) => (a.at - b.at) || (a.key < b.key ? -1 : 1));
    handlers.messages(list);
  };
  r.emit = emit;
  const msgs = query(ref(db, `${base}/messages`), limitToLast(100));
  r.stops.push(onChildAdded(msgs, (s) => { r.raw.set(s.key, s.val()); emit(); }, fail));
  r.stops.push(onChildChanged(msgs, (s) => { r.raw.set(s.key, s.val()); emit(); }, fail));
  r.stops.push(onChildRemoved(msgs, (s) => { r.raw.delete(s.key); emit(); }, fail));
}

// 말 보내기. 보낸 시각은 서버 시각.
export async function sendMessage(text) {
  const r = room;
  if (!r) throw new Error("먼저 방에 들어가 주세요.");
  const msgRef = push(ref(db, `${r.base}/messages`));
  r.pending.add(msgRef.key); // 서버가 받아 주기 전까지는 안 보이게
  try {
    await set(msgRef, { uid: myUid, name: r.name, text, at: serverTimestamp() });
  } finally {
    r.pending.delete(msgRef.key);
    if (room === r) r.emit();
  }
}

// ── ⑤ 그림 맞히기 ──
// state/game    = { round: { id, drawer, drawerName, hash, solved: { uid, name, answer } }, scores: { (uid): 점수 } }
// state/strokes = { (문제 id): { (선 id): { c: 색, w: 굵기, s: { "0000": "x,y,x,y,…", "0001": … } } } }
// 정답은 글자 그대로 두지 않고 암호처럼 바꾼 값(hash)만 둔다. 그래야 다른 사람 화면 어디에도 정답이 안 보인다.

export function normalize(text) { return String(text).replace(/\s+/g, "").toLowerCase(); }

async function hashOf(roundId, answer) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(roundId + ":" + normalize(answer)));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// 지금 문제의 그림 중에서 서버가 받아 준 조각만 돌려준다
function currentStrokes(r) {
  const all = r.frozen || r.strokes || {};
  const rid = r.game && r.game.round && r.game.round.id;
  const out = {};
  if (!rid || !all[rid]) return out;
  for (const [k, st] of Object.entries(all[rid])) {
    const s = {};
    for (const [n, pts] of Object.entries((st && st.s) || {})) {
      if (!r.pendingChunks.has(`${rid}/${k}/${n}`)) s[n] = pts;
    }
    out[k] = { c: st.c, w: st.w, s };
  }
  return out;
}

const answerKey = (id) => `week10-answer-${id}`;

// 내가 낸 문제의 정답 (내 브라우저에만 적어 둔다)
export function myAnswer() {
  const rd = room && room.game && room.game.round;
  if (!rd || rd.drawer !== myUid) return null;
  return localStorage.getItem(answerKey(rd.id));
}

// 문제 내기. 다른 사람이 아직 그리는 중(맞힌 사람 없음 + 그 사람이 들어와 있음)이면 못 낸다.
export async function startRound(answer, isOnline) {
  const r = room;
  if (!r) throw new Error("먼저 방에 들어가 주세요.");
  const id = push(ref(db)).key; // 새 문제 번호 (서버에 쓰지는 않고 이름만 만든다)
  const hash = await hashOf(id, answer);
  localStorage.setItem(answerKey(id), answer);
  let busy = null;
  const res = await runTransaction(ref(db, `${r.base}/state/game`), (cur) => {
    cur = cur || {};
    const rd = cur.round;
    if (rd && !rd.solved && rd.drawer !== myUid && isOnline(rd.drawer)) { busy = rd.drawerName; return; }
    busy = null;
    return { ...cur, round: { id, drawer: myUid, drawerName: r.name, hash } };
  }, { applyLocally: false });
  if (!res.committed) {
    localStorage.removeItem(answerKey(id));
    throw new Error(`지금 ${busy} 님이 문제를 내는 중이에요. 누가 맞히거나 그 사람이 나가면 낼 수 있어요.`);
  }
  // 지난 문제 그림은 지운다
  const old = Object.keys(r.strokes || {}).filter((k) => k !== id);
  if (old.length) await update(ref(db, `${r.base}/state/strokes`), Object.fromEntries(old.map((k) => [k, null])));
}

// 답 맞히기. 맞으면 맞힌 사람과 점수를 한 번에 적는다. 맞혔으면 true.
export async function guess(text) {
  const r = room;
  const rd = r && r.game && r.game.round;
  if (!rd || rd.solved || rd.drawer === myUid) return false;
  if ((await hashOf(rd.id, text)) !== rd.hash) return false;
  const res = await runTransaction(ref(db, `${r.base}/state/game`), (cur) => {
    const c = cur && cur.round;
    if (!c || c.id !== rd.id || c.solved || c.drawer === myUid) return; // 이미 누가 맞혔거나 문제가 바뀜
    const scores = { ...(cur.scores || {}) };
    scores[myUid] = (scores[myUid] || 0) + 1;
    return { ...cur, scores, round: { ...c, solved: { uid: myUid, name: r.name, answer: text.trim().slice(0, 20) } } };
  }, { applyLocally: false });
  return res.committed;
}

// 그림 조각 보내기: 선 하나를 0.06초마다 조각으로 나눠 보낸다
export function newStrokeKey() { return push(ref(db)).key; }

export function sendChunk(key, n, pts, color, width) {
  const r = room;
  const rid = r && r.game && r.game.round && r.game.round.id;
  if (!rid) return;
  const nn = String(n).padStart(4, "0");
  const upd = { [`${rid}/${key}/s/${nn}`]: pts };
  if (n === 0) { upd[`${rid}/${key}/c`] = color; upd[`${rid}/${key}/w`] = width; }
  const tag = `${rid}/${key}/${nn}`;
  r.pendingChunks.add(tag); // 서버가 받아 주기 전에는 내 화면에도 안 그린다
  update(ref(db, `${r.base}/state/strokes`), upd)
    .catch(r.fail)
    .finally(() => { r.pendingChunks.delete(tag); if (room === r) r.emitState(); });
}

// 그림 전부 지우기 (서버가 지워 줄 때까지는 그대로 보인다)
export async function clearDrawing() {
  const r = room;
  const rid = r && r.game && r.game.round && r.game.round.id;
  if (!rid) return;
  r.frozen = structuredClone(r.strokes || {});
  try { await remove(ref(db, `${r.base}/state/strokes/${rid}`)); }
  finally { r.frozen = null; if (room === r) r.emitState(); }
}

// 방에서 나가기 (들어와 있음 표시를 지우고 듣기를 멈춘다)
export function leaveRoom() {
  const r = room;
  if (!r) return;
  room = null;
  r.stops.forEach((stop) => stop());
  if (r.connRef) {
    onDisconnect(r.connRef).cancel().catch(() => {});
    remove(r.connRef).catch(() => {});
  }
}

// 이 탭의 연결 하나를 online/(나)/ 아래에 적는다. 끊기면 서버가 지우도록 먼저 부탁해 둔다.
async function addConnection(r, fail) {
  try {
    const conn = push(ref(db, `${r.base}/online/${myUid}`));
    await onDisconnect(conn).remove();
    if (room !== r) return;
    await set(conn, true);
    if (room !== r) { remove(conn).catch(() => {}); return; }
    r.connRef = conn;
  } catch (e) { fail(e); }
}

// 탭을 닫거나 뒤로 가거나 다른 주소로 갈 때 바로 지운다. (못 지우고 끊겨도 서버가 onDisconnect 로 지운다)
window.addEventListener("pagehide", () => {
  if (room && room.connRef) { remove(room.connRef).catch(() => {}); room.connRef = null; }
});
// 뒤로 갔다가 돌아와서 페이지가 그대로 되살아나면, 새 연결로 다시 들어온 것으로 적는다.
window.addEventListener("pageshow", (e) => {
  if (e.persisted && room && !room.connRef) addConnection(room, () => {});
});

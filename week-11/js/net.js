// 주고받는 코드는 모두 이 파일에 모아 둔다.
// 값은 Realtime Database 의 apps/namhh0122/rooms/(방 코드) 아래에 둔다.
// 두 사람이 함께 쓰는 게임 값은 방의 state 칸에만 둔다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, get, set, push, remove, runTransaction, onValue, onDisconnect,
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

// 서버 시계: 내 컴퓨터 시계가 틀려도 두 화면의 남은 시간이 같게, 서버와의 차이를 알아 둔다.
let timeOffset = 0;
onValue(ref(db, ".info/serverTimeOffset"), (s) => { timeOffset = Number(s.val()) || 0; });
export function serverNow() { return Date.now() + timeOffset; }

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
let room = null; // { code, name, base, stops: [], connRef, game }

// ② 방에 들어가기. handlers = { members(obj), online(obj), game(obj), error(e) }
export async function joinRoom(code, name, handlers) {
  leaveRoom();
  const base = `${ROOMS}/${code}`;
  const owner = await get(ref(db, `${base}/owner`));
  if (!owner.exists()) throw new Error(`"${code}" 방이 없어요. 방 코드를 다시 확인해 주세요.`);

  // 나를 방 사람으로 적는다 (같은 사람이 다시 오면 별명만 바뀐다)
  await set(ref(db, `${base}/members/${myUid}`), { name });

  const r = { code, name, base, stops: [], connRef: null, game: null };
  r.connected = new Promise((res) => { r.onConn = res; });
  room = r;
  const fail = (e) => handlers.error(e);

  // ④ 네 개 잇기 (state/four). 서버 값이 바뀔 때마다 화면에 보낸다.
  r.stops.push(onValue(gameRef(r), (s) => { r.game = s.val(); handlers.game(r.game); }, fail));

  // ③ 방 사람들과 지금 들어와 있는지
  r.stops.push(onValue(ref(db, `${base}/members`), (s) => handlers.members(s.val() || {}), fail));
  r.stops.push(onValue(ref(db, `${base}/online`), (s) => handlers.online(s.val() || {}), fail));

  // 들어와 있음 표시: 탭마다 online/(나)/(연결 하나) 를 하나씩 만든다.
  // 연결이 끊기면(탭 닫기, 뒤로 가기, 다른 주소) 서버가 그 연결 하나만 지운다.
  r.stops.push(onValue(ref(db, ".info/connected"), (s) => {
    if (s.val() === true && room === r) addConnection(r, fail);
  }));

  // 빈자리가 있으면 앉는다. 두 자리가 다 차 있으면 구경꾼이 된다.
  // '들어와 있음'이 먼저 적힌 뒤에 앉아야, 친구 화면이 나를 '나간 사람'으로 잘못 보지 않는다.
  await Promise.race([r.connected, new Promise((res) => setTimeout(res, 5000))]);
  if (room !== r) return;
  await takeSeat(r);
}

// ── ④ 네 개 잇기 ──
// state/four = {
//   players: { p1: { uid, name }, p2: { uid, name } },  ← 빨강(p1), 노랑(p2)
//   board: "......" (42글자, 한 줄에 7칸씩 위에서부터 6줄. . 빈칸 / 1 빨강 / 2 노랑),
//   turn: "p1" | "p2", starter: 이번 판을 먼저 시작한 쪽, round: 몇 번째 판,
//   last: 마지막 돌 자리(0~41), winner: "p1" | "p2" | "draw", line: "이긴 네 칸 자리",
//   scores: { p1: 이긴 횟수, p2: 이긴 횟수 }, again: { p1: true, p2: true }  ← 한 판 더
//   pause: { seat: 나간 쪽, until: 기다림이 끝나는 서버 시각 }  ← 게임 중에 친구가 나갔을 때만
//   left: 돌아오지 않아서 진 쪽  ← 그렇게 끝났을 때만
// }
// 모든 수는 runTransaction 으로 서버에서 차례로 처리한다. (applyLocally: false → 서버가 받아 준 값만 화면에)
export const ROWS = 6, COLS = 7;
export const WAIT_MS = 20000; // 나간 친구를 기다리는 시간 (20초)
const SEATS = ["p1", "p2"];
const gameRef = (r) => ref(db, `${r.base}/state/four`);
const emptyBoard = () => ".".repeat(ROWS * COLS);

export function seatOf(g, uid) {
  const ps = (g && g.players) || {};
  return SEATS.find((s) => ps[s] && ps[s].uid === uid) || null;
}
export function ready(g) { return !!(g && g.players && g.players.p1 && g.players.p2); }

async function takeSeat(r) {
  await runTransaction(gameRef(r), (g) => {
    if (!g || typeof g.board !== "string") {
      g = { board: emptyBoard(), turn: "p1", starter: "p1", round: 1, scores: { p1: 0, p2: 0 } };
    }
    const players = { ...(g.players || {}) };
    const mine = seatOf(g, myUid);
    if (mine) {
      if (players[mine].name === r.name) return; // 이미 앉아 있음: 바꿀 것 없음
      players[mine] = { uid: myUid, name: r.name };
      return { ...g, players };
    }
    const free = SEATS.find((s) => !players[s]);
    if (!free) return; // 자리가 다 찼으면 구경
    players[free] = { uid: myUid, name: r.name };
    return { ...g, players };
  }, { applyLocally: false });
}

// 돌을 놓은 자리(i)를 지나는 네 개짜리 줄이 있으면 그 네 칸을 돌려준다.
export function winLine(board, i) {
  const me = board[i];
  if (me === ".") return null;
  const r0 = Math.floor(i / COLS), c0 = i % COLS;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [i];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign, c = c0 + dc * sign;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === me) {
        cells.push(r * COLS + c);
        r += dr * sign; c += dc * sign;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}

// 돌 떨어뜨리기: 지금 차례인 사람만, 꽉 차지 않은 줄에만.
export async function drop(col) {
  const r = room;
  if (!r) throw new Error("먼저 방에 들어가 주세요.");
  let why = "";
  const res = await runTransaction(gameRef(r), (g) => {
    why = "";
    if (!ready(g)) { why = "두 사람이 모이면 시작해요."; return; }
    const seat = seatOf(g, myUid);
    if (!seat) { why = "구경하는 사람은 돌을 놓을 수 없어요."; return; }
    if (g.winner) { why = "이번 판은 끝났어요. ‘한 판 더’를 눌러 주세요."; return; }
    if (g.pause) { why = "친구가 돌아오기를 기다리는 중이에요."; return; }
    if (g.turn !== seat) { why = "아직 내 차례가 아니에요."; return; }
    const b = g.board.split("");
    let row = -1;
    for (let rr = ROWS - 1; rr >= 0; rr--) if (b[rr * COLS + col] === ".") { row = rr; break; }
    if (row < 0) { why = "그 줄은 꽉 찼어요."; return; }
    const i = row * COLS + col;
    b[i] = seat === "p1" ? "1" : "2";
    const board = b.join("");
    const next = { ...g, board, last: i };
    const line = winLine(board, i);
    if (line) {
      next.winner = seat;
      next.line = line.join(",");
      next.scores = { ...(g.scores || {}), [seat]: ((g.scores && g.scores[seat]) || 0) + 1 };
    } else if (!board.includes(".")) {
      next.winner = "draw";
    } else {
      next.turn = seat === "p1" ? "p2" : "p1";
    }
    return next;
  }, { applyLocally: false });
  if (!res.committed) throw new Error(why || "돌을 놓지 못했어요.");
}

// ── 친구가 나갔을 때 ──
// 게임 중에 상대가 나가면 남은 사람이 멈춤을 적는다. 끝나는 시각은 서버 시계로 20초 뒤.
export async function pauseFor(seat) {
  const r = room;
  if (!r) return;
  await runTransaction(gameRef(r), (g) => {
    if (!ready(g) || g.winner || g.pause) return;
    const me = seatOf(g, myUid);
    if (!me || me === seat) return;
    return { ...g, pause: { seat, until: serverNow() + WAIT_MS } };
  }, { applyLocally: false });
}

// 나간 사람이 돌아오면 멈춤을 지우고 하던 데서 이어 한다.
export async function resume(seat) {
  const r = room;
  if (!r) return;
  await runTransaction(gameRef(r), (g) => {
    if (!g || !g.pause || g.pause.seat !== seat || g.winner) return;
    return { ...g, pause: null };
  }, { applyLocally: false });
}

// 20초가 지나도 안 돌아오면 남은 사람이 이긴 것으로 끝낸다.
export async function timeOut(seat) {
  const r = room;
  if (!r) return;
  await runTransaction(gameRef(r), (g) => {
    if (!g || !g.pause || g.pause.seat !== seat || g.winner) return;
    if (serverNow() < g.pause.until) return;
    const win = seat === "p1" ? "p2" : "p1";
    const scores = { ...(g.scores || {}), [win]: ((g.scores && g.scores[win]) || 0) + 1 };
    return { ...g, pause: null, winner: win, left: seat, scores };
  }, { applyLocally: false });
}

// 한 판 더: 두 사람이 모두 누르면 새 판. 먼저 두는 쪽은 번갈아 바뀐다.
export async function playAgain() {
  const r = room;
  if (!r) throw new Error("먼저 방에 들어가 주세요.");
  let why = "";
  const res = await runTransaction(gameRef(r), (g) => {
    why = "";
    const seat = seatOf(g, myUid);
    if (!seat) { why = "구경하는 사람은 누를 수 없어요."; return; }
    if (!g.winner) { why = "아직 판이 끝나지 않았어요."; return; }
    const again = { ...(g.again || {}), [seat]: true };
    if (!(again.p1 && again.p2)) return { ...g, again };
    const starter = g.starter === "p1" ? "p2" : "p1";
    return {
      players: g.players, scores: g.scores || { p1: 0, p2: 0 },
      round: (g.round || 1) + 1, starter, turn: starter, board: emptyBoard(),
    };
  }, { applyLocally: false });
  if (!res.committed) throw new Error(why || "‘한 판 더’를 못 눌렀어요.");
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
    r.onConn();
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

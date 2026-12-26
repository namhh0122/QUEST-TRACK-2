// 주고받는 코드는 모두 이 파일에 모아 둔다.
// 값은 Realtime Database 의 apps/namhh0122/rooms/(방 코드) 아래에 둔다.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase, ref, get, set, push, remove, query, limitToLast,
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
let room = null; // { code, name, stops: [], connRef, pending: Set, raw: Map }

// ② 방에 들어가기. handlers = { members(obj), online(obj), messages(list), error(e) }
export async function joinRoom(code, name, handlers) {
  leaveRoom();
  const base = `${ROOMS}/${code}`;
  const owner = await get(ref(db, `${base}/owner`));
  if (!owner.exists()) throw new Error(`"${code}" 방이 없어요. 방 코드를 다시 확인해 주세요.`);

  // 나를 방 사람으로 적는다 (같은 사람이 다시 오면 별명만 바뀐다)
  await set(ref(db, `${base}/members/${myUid}`), { name });

  const r = { code, name, base, stops: [], connRef: null, pending: new Set(), raw: new Map() };
  room = r;
  const fail = (e) => handlers.error(e);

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

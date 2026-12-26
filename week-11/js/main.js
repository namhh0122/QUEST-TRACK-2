// 화면 쪽 코드. 서버와 주고받는 일은 net.js 에 맡긴다.
import * as net from "./net.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "week11-game-room"; // 돌아오면 같은 방으로 다시 들어가려고 기억해 둔다

// ── 오류 글 ──
let errTimer = 0;
function showError(e) {
  console.error(e);
  const code = (e && e.code) || "";
  let msg = (e && e.message) || String(e);
  if (/permission.denied/i.test(code + msg)) msg = "서버가 허락하지 않았어요 (권한 없음). " + msg;
  else if (code === "auth/operation-not-allowed") msg = "익명 로그인이 꺼져 있어요. 선생님께 알려 주세요. (" + code + ")";
  else if (code === "auth/network-request-failed") msg = "인터넷 연결을 확인해 주세요. (" + code + ")";
  $("error").textContent = "⚠ " + msg;
  $("error").hidden = false;
  clearTimeout(errTimer);
  errTimer = setTimeout(() => { $("error").hidden = true; }, 8000);
}
function clearError() { $("error").hidden = true; }

function showLobby() { $("room").hidden = true; $("lobby").hidden = false; $("status").hidden = false; }
function showRoom() { $("lobby").hidden = true; $("room").hidden = false; $("status").hidden = true; }

// ── ① 방 만들기 ──
$("createBtn").addEventListener("click", async () => {
  clearError();
  $("createBtn").disabled = true;
  try {
    const code = await net.createRoom();
    $("newCode").querySelector("b").textContent = code;
    $("newCode").hidden = false;
    $("codeInput").value = code;
    $("nameInput").focus();
  } catch (e) { showError(e); }
  $("createBtn").disabled = false;
});

// ── ② 방 들어가기 ──
$("joinForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const code = $("codeInput").value.trim().toUpperCase();
  const name = $("nameInput").value.trim();
  if (!/^[A-Z0-9]{4}$/.test(code)) return showError(new Error("방 코드는 영어 대문자와 숫자 네 글자예요."));
  if (name.length < 1 || name.length > 10) return showError(new Error("별명은 1~10자로 적어 주세요."));
  $("joinBtn").disabled = true;
  await enter(code, name);
  $("joinBtn").disabled = false;
});

let members = {}, online = {};
const isOnline = (uid) => !!online[uid] && Object.keys(online[uid]).length > 0;

async function enter(code, name) {
  clearError();
  members = {}; online = {};
  $("roomCode").textContent = code;
  $("roomMe").textContent = `나: ${name}`;
  $("peopleList").textContent = "";
  $("count").textContent = "…";
  try {
    await net.joinRoom(code, name, {
      members: (m) => { members = m; drawPeople(); },
      online: (o) => { online = o; drawPeople(); },
      count: drawCount,
      error: showError,
    });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ code, name }));
    showRoom();
    $("plusBtn").focus();
    return true;
  } catch (e) {
    showError(e);
    showLobby();
    return false;
  }
}

$("leaveBtn").addEventListener("click", () => {
  net.leaveRoom();
  localStorage.removeItem(SAVE_KEY);
  $("newCode").hidden = true;
  showLobby();
});

// ── ③ 방 사람들 ──
function drawPeople() {
  const me = net.uid();
  const list = Object.entries(members).map(([uid, m]) => ({ uid, name: (m && m.name) || "?", on: isOnline(uid) }));
  list.sort((a, b) => (b.on - a.on) || a.name.localeCompare(b.name, "ko"));
  const ul = $("peopleList");
  ul.textContent = "";
  for (const p of list) {
    const li = document.createElement("li");
    if (p.on) li.className = "on";
    const dot = document.createElement("span"); dot.className = "dot";
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name;
    const tag = document.createElement("span"); tag.className = "tag";
    tag.textContent = (p.uid === me ? "(나) " : "") + (p.on ? "들어와 있음" : "나가 있음");
    li.append(dot, nm, tag);
    ul.append(li);
  }
}

// ── ④ 함께 올리는 숫자 (서버가 받아 준 값만 보인다) ──
function drawCount(n) {
  const el = $("count");
  el.textContent = n;
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}

$("plusBtn").addEventListener("click", async () => {
  try { await net.addOne(); } catch (e) { showError(e); }
});

// ── 시작: 페이지를 열면 저절로 익명 로그인 ──
(async () => {
  try {
    await net.login();
    $("status").textContent = "접속됨";
  } catch (e) {
    $("status").textContent = "로그인 실패";
    showError(e);
    return;
  }
  // 같은 브라우저로 돌아오면 지난번 방에 다시 들어간다
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch {}
  if (saved && saved.code && saved.name) {
    $("codeInput").value = saved.code;
    $("nameInput").value = saved.name;
    if (await enter(saved.code, saved.name)) return;
    localStorage.removeItem(SAVE_KEY);
  }
  showLobby();
})();

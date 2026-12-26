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

let members = {}, online = {}, game = null;
const isOnline = (uid) => !!online[uid] && Object.keys(online[uid]).length > 0;

async function enter(code, name) {
  clearError();
  members = {}; online = {}; game = null; seenLast = null; seenWin = null;
  $("roomCode").textContent = code;
  $("roomMe").textContent = `나: ${name}`;
  $("peopleList").textContent = "";
  drawGame();
  try {
    await net.joinRoom(code, name, {
      members: (m) => { members = m; drawPeople(); },
      online: (o) => { online = o; drawPeople(); drawGame(); },
      game: (g) => { game = g; drawPeople(); drawGame(); },
      error: showError,
    });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ code, name }));
    showRoom();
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
  const order = { p1: 0, p2: 1 };
  const list = Object.entries(members).map(([uid, m]) => ({ uid, name: (m && m.name) || "?", on: isOnline(uid), seat: net.seatOf(game, uid) }));
  list.sort((a, b) => ((order[a.seat] ?? 2) - (order[b.seat] ?? 2)) || (b.on - a.on) || a.name.localeCompare(b.name, "ko"));
  const ul = $("peopleList");
  ul.textContent = "";
  for (const p of list) {
    const li = document.createElement("li");
    if (p.on) li.className = "on";
    const dot = document.createElement("span"); dot.className = "dot";
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name;
    const tag = document.createElement("span"); tag.className = "tag";
    tag.textContent = (p.uid === me ? "(나) " : "") + (p.on ? "들어와 있음" : "나가 있음");
    const role = document.createElement("span"); role.className = "role " + (p.seat || "watch");
    role.textContent = p.seat === "p1" ? "빨강" : p.seat === "p2" ? "노랑" : "구경";
    li.append(dot, nm, tag, role);
    ul.append(li);
  }
}

// ── ④ 네 개 잇기 (서버가 받아 준 값만 보인다) ──
const { ROWS, COLS } = net;
let seenLast = null, seenWin = null;

// 판 칸 42개를 한 번만 만든다. 칸을 누르면 그 줄(세로줄)에 돌을 떨어뜨린다.
const cells = [];
for (let i = 0; i < ROWS * COLS; i++) {
  const c = document.createElement("div");
  c.className = "cell";
  c.dataset.col = i % COLS;
  c.append(document.createElement("span"));
  $("board").append(c);
  cells.push(c);
}
let busy = false;
$("board").addEventListener("click", async (ev) => {
  const cell = ev.target.closest(".cell");
  if (!cell || busy || !myTurn()) return;
  busy = true;
  try { await net.drop(Number(cell.dataset.col)); } catch (e) { showError(e); }
  busy = false;
});
// 내 차례일 때 마우스를 올린 줄을 밝게
$("board").addEventListener("mouseover", (ev) => {
  const cell = ev.target.closest(".cell");
  $("board").dataset.hover = cell ? cell.dataset.col : "";
  markHover();
});
$("board").addEventListener("mouseleave", () => { $("board").dataset.hover = ""; markHover(); });
function markHover() {
  const h = myTurn() ? $("board").dataset.hover : "";
  cells.forEach((c) => c.classList.toggle("hover", h !== "" && c.dataset.col === h));
}

const nameOf = (seat) => (game && game.players && game.players[seat] && game.players[seat].name) || "?";
function myTurn() {
  const me = net.seatOf(game, net.uid());
  return !!me && net.ready(game) && !game.winner && game.turn === me;
}

function drawGame() {
  const g = game;
  const me = net.seatOf(g, net.uid());
  const board = (g && typeof g.board === "string") ? g.board : ".".repeat(ROWS * COLS);
  const line = g && g.line ? g.line.split(",").map(Number) : [];
  const ready = net.ready(g);

  // 점수판
  for (const seat of ["p1", "p2"]) {
    const box = $(seat + "Box");
    const has = g && g.players && g.players[seat];
    box.querySelector(".nm").textContent = has ? nameOf(seat) + (seat === me ? " (나)" : "") : "기다리는 중…";
    box.querySelector(".sc").textContent = (g && g.scores && g.scores[seat]) || 0;
    box.classList.toggle("now", ready && !g.winner && g.turn === seat);
  }

  // 판
  for (let i = 0; i < cells.length; i++) {
    const ch = board[i];
    const c = cells[i];
    c.classList.toggle("p1", ch === "1");
    c.classList.toggle("p2", ch === "2");
    c.classList.toggle("win", line.includes(i));
    c.classList.remove("drop");
  }
  // 방금 놓인 돌은 위에서 떨어지는 모양으로
  if (g && g.last != null && seenLast !== `${g.round}-${g.last}`) {
    const fresh = seenLast !== null;
    seenLast = `${g.round}-${g.last}`;
    if (fresh) {
      const c = cells[g.last];
      c.style.setProperty("--fall", Math.floor(g.last / COLS) + 1);
      void c.offsetWidth; c.classList.add("drop");
    }
  } else if (!g || g.last == null) seenLast = g ? `${g.round}-none` : null;
  $("board").classList.toggle("mine", myTurn());
  markHover();

  // 안내 글과 한 판 더
  const t = $("turnText");
  const again = $("againBox");
  again.hidden = true;
  t.className = "";
  if (!g || !ready) {
    t.textContent = me ? "친구를 기다리는 중이에요. 방 코드를 알려 주세요!" : "두 사람이 모이면 시작해요.";
  } else if (g.winner) {
    if (g.winner === "draw") t.textContent = "판이 꽉 찼어요. 비겼어요!";
    else {
      t.textContent = g.winner === me ? "🎉 내가 이겼어요!" : `🎉 ${nameOf(g.winner)} 님이 이겼어요!`;
      t.className = "win " + g.winner;
    }
    const a = g.again || {};
    const btn = $("againBtn");
    again.hidden = false;
    btn.hidden = !me;
    btn.disabled = !!(me && a[me]);
    btn.textContent = me && a[me] ? "기다리는 중…" : "한 판 더";
    const who = ["p1", "p2"].filter((s) => a[s]).map(nameOf);
    $("againText").textContent = who.length ? `${who.join(", ")} 님이 ‘한 판 더’를 눌렀어요. 두 사람이 다 누르면 새로 시작해요.`
      : "두 사람이 다 ‘한 판 더’를 누르면 새로 시작해요.";
    if (seenWin !== g.round) { seenWin = g.round; t.classList.add("pop"); }
  } else {
    const who = g.turn;
    if (!me) t.textContent = `구경 중 · ${nameOf(who)} 님 차례`;
    else if (who === me) t.textContent = "내 차례! 돌을 놓을 줄을 눌러 주세요.";
    else t.textContent = `${nameOf(who)} 님 차례예요. 기다려 주세요.` + (isOnlineSeat(who) ? "" : " (지금 나가 있어요)");
    t.className = "turn " + who;
  }
  $("roundNo").textContent = g && g.round ? `${g.round}번째 판` : "";
}
function isOnlineSeat(seat) {
  const p = game && game.players && game.players[seat];
  return !!p && isOnline(p.uid);
}

$("againBtn").addEventListener("click", async () => {
  $("againBtn").disabled = true;
  try { await net.playAgain(); } catch (e) { showError(e); $("againBtn").disabled = false; }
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

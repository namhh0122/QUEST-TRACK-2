// 화면 쪽 코드. 서버와 주고받는 일은 net.js 에 맡긴다.
import * as net from "./net.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "week10-chat-room"; // 돌아오면 같은 방으로 다시 들어가려고 기억해 둔다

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

let members = {}, online = {}, game = null, strokes = {};
const isOnline = (uid) => !!online[uid] && Object.keys(online[uid]).length > 0;

async function enter(code, name) {
  clearError();
  members = {}; online = {}; game = null; strokes = {}; seenSolved = null;
  $("roomCode").textContent = code;
  $("roomMe").textContent = `나: ${name}`;
  $("peopleList").textContent = "";
  $("messages").textContent = "";
  try {
    await net.joinRoom(code, name, {
      members: (m) => { members = m; drawPeople(); },
      online: (o) => { online = o; drawPeople(); },
      messages: drawMessages,
      state: (st) => { game = st.game; strokes = st.strokes; drawPeople(); drawGame(); },
      error: showError,
    });
    localStorage.setItem(SAVE_KEY, JSON.stringify({ code, name }));
    showRoom();
    $("textInput").focus();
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
  const scores = (game && game.scores) || {};
  const list = Object.entries(members).map(([uid, m]) => ({
    uid, name: (m && m.name) || "?", on: isOnline(uid), score: scores[uid] || 0,
  }));
  list.sort((a, b) => (b.on - a.on) || (b.score - a.score) || a.name.localeCompare(b.name, "ko"));
  const ul = $("peopleList");
  ul.textContent = "";
  for (const p of list) {
    const li = document.createElement("li");
    if (p.on) li.className = "on";
    const dot = document.createElement("span"); dot.className = "dot";
    const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p.name;
    const tag = document.createElement("span"); tag.className = "tag";
    tag.textContent = (p.uid === me ? "(나) " : "") + (p.on ? "들어와 있음" : "나감");
    const sc = document.createElement("span"); sc.className = "score"; sc.textContent = p.score + "점";
    li.append(dot, nm, tag, sc);
    ul.append(li);
  }
}

// ── ④ 대화 ──
function timeText(at) {
  const d = new Date(at);
  const t = d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  const today = new Date().toDateString() === d.toDateString();
  return today ? t : `${d.getMonth() + 1}/${d.getDate()} ${t}`;
}

function drawMessages(list) {
  const box = $("messages");
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.textContent = "";
  if (list.length === 0) {
    const p = document.createElement("div"); p.className = "empty"; p.textContent = "아직 대화가 없어요. 첫 말을 보내 보세요!";
    box.append(p);
    return;
  }
  const me = net.uid();
  for (const m of list) {
    const div = document.createElement("div");
    div.className = "msg" + (m.uid === me ? " mine" : "");
    const who = document.createElement("div"); who.className = "who";
    who.textContent = `${m.name} · ${timeText(m.at)}`;
    const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = m.text;
    div.append(who, bubble);
    box.append(div);
  }
  if (atBottom || list[list.length - 1].uid === me) box.scrollTop = box.scrollHeight;
}

$("sendForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const input = $("textInput");
  const text = input.value.trim();
  if (!text) return;
  // 문제를 낸 사람은 정답을 말할 수 없다
  const mine = net.myAnswer();
  if (mine && net.normalize(text).includes(net.normalize(mine))) {
    return showError(new Error("문제를 낸 사람은 정답을 말하면 안 돼요! 그림으로 설명해 주세요."));
  }
  input.value = "";
  try {
    await net.guess(text);            // 답이 맞으면 맞힌 사람과 점수를 먼저 적는다
    await net.sendMessage(text.slice(0, 200));
  } catch (e) {
    showError(e);
    if (!input.value) input.value = text; // 못 보낸 말은 되돌려 놓는다
  }
});

// ── ⑤ 그림 맞히기 ──
const canvas = $("canvas");
const ctx = canvas.getContext("2d");
const COLORS = ["#1d2633", "#e03131", "#f08c00", "#2f9e44", "#1c7ed6", "#ae3ec9", "#ffffff"];
const SIZES = [[4, "가늘게"], [10, "굵게"], [24, "아주 굵게"]];
let penColor = COLORS[0], penSize = SIZES[0][0];
let seenSolved = null;

const round = () => game && game.round;
const canDraw = () => { const r = round(); return !!r && !r.solved && r.drawer === net.uid(); };

// 도구 단추
(function makeTools() {
  const box = $("tools");
  for (const c of COLORS) {
    const b = document.createElement("button");
    b.className = "color" + (c === penColor ? " sel" : "");
    b.style.background = c; b.title = c === "#ffffff" ? "지우개(흰색)" : "색";
    if (c === "#ffffff") b.style.boxShadow = "inset 0 0 0 1px #c7d0dc";
    b.onclick = () => { penColor = c; box.querySelectorAll(".color").forEach((x) => x.classList.toggle("sel", x === b)); };
    box.append(b);
  }
  for (const [w, label] of SIZES) {
    const b = document.createElement("button");
    b.className = "size" + (w === penSize ? " sel" : ""); b.textContent = label;
    b.onclick = () => { penSize = w; box.querySelectorAll(".size").forEach((x) => x.classList.toggle("sel", x === b)); };
    box.append(b);
  }
  const clr = document.createElement("button");
  clr.className = "ghost"; clr.textContent = "전부 지우기";
  clr.onclick = () => net.clearDrawing().catch(showError);
  box.append(clr);
})();

function drawGame() {
  const r = round();
  const me = net.uid();
  // 위쪽 안내
  const t = $("roundText");
  if (!r) t.textContent = "아직 문제가 없어요. ‘문제 내기’를 눌러 첫 문제를 내 보세요.";
  else if (r.solved) t.textContent = "다음 문제는 누구나 낼 수 있어요.";
  else if (r.drawer === me) { t.innerHTML = "내 문제: <b></b> — 그림으로 설명해 보세요 (글자 쓰기 금지!)"; t.querySelector("b").textContent = net.myAnswer() || "?"; }
  else t.textContent = `${r.drawerName} 님이 그리는 중 — 대화창에 답을 써 보세요!` + (isOnline(r.drawer) ? "" : " (그린 사람이 나갔어요. 새 문제를 내도 돼요)");
  $("tools").hidden = !canDraw();
  canvas.classList.toggle("can", canDraw());

  // 맞혔습니다
  const sv = $("solved");
  if (r && r.solved) {
    sv.querySelector(".big").textContent = `${r.solved.name} 님이 맞혔습니다!`;
    sv.querySelector(".ans").textContent = `정답: ${r.solved.answer}`;
    sv.hidden = false;
    if (seenSolved !== r.id) { seenSolved = r.id; sv.classList.remove("pop"); void sv.offsetWidth; sv.classList.add("pop"); }
  } else sv.hidden = true;

  // 그림 (서버가 받아 준 조각만)
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const k of Object.keys(strokes).sort()) {
    const st = strokes[k];
    const nums = Object.keys(st.s).sort().map((n) => st.s[n]).join(",").split(",").map(Number);
    if (nums.length < 2 || nums.some(isNaN)) continue;
    ctx.strokeStyle = ctx.fillStyle = st.c || "#000";
    ctx.lineWidth = st.w || 4;
    if (nums.length === 2) { ctx.beginPath(); ctx.arc(nums[0], nums[1], (st.w || 4) / 2, 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.beginPath(); ctx.moveTo(nums[0], nums[1]);
    for (let i = 2; i < nums.length; i += 2) ctx.lineTo(nums[i], nums[i + 1]);
    ctx.stroke();
  }
}

// 그리기: 점을 모았다가 0.06초마다 한 조각씩 보낸다
let pen = null; // { key, n, buf: [], last }
function toPoint(e) {
  const b = canvas.getBoundingClientRect();
  return [Math.round((e.clientX - b.left) / b.width * canvas.width), Math.round((e.clientY - b.top) / b.height * canvas.height)];
}
function addPoint(e) {
  const p = toPoint(e);
  const prev = pen.buf[pen.buf.length - 1] || pen.last;
  if (prev && prev[0] === p[0] && prev[1] === p[1]) return;
  pen.buf.push(p);
}
function flush() {
  if (!pen || pen.buf.length === 0) return;
  if (!canDraw()) { pen = null; return; }
  const pts = (pen.last ? [pen.last] : []).concat(pen.buf);
  net.sendChunk(pen.key, pen.n++, pts.flat().join(","), pen.color, pen.size);
  pen.last = pen.buf[pen.buf.length - 1];
  pen.buf = [];
}
canvas.addEventListener("pointerdown", (e) => {
  if (!canDraw()) return;
  canvas.setPointerCapture(e.pointerId);
  pen = { key: net.newStrokeKey(), n: 0, buf: [], last: null, color: penColor, size: penSize };
  addPoint(e); flush();
});
canvas.addEventListener("pointermove", (e) => { if (pen) addPoint(e); });
const penUp = () => { flush(); pen = null; };
canvas.addEventListener("pointerup", penUp);
canvas.addEventListener("pointercancel", penUp);
setInterval(flush, 60);

// 문제 내기
$("askBtn").addEventListener("click", () => {
  $("askBtn").hidden = true; $("askForm").hidden = false; $("answerInput").value = ""; $("answerInput").focus();
});
$("askCancel").addEventListener("click", () => { $("askForm").hidden = true; $("askBtn").hidden = false; });
$("askForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const answer = $("answerInput").value.trim();
  if (net.normalize(answer).length < 1 || answer.length > 20) return showError(new Error("정답을 1~20자로 적어 주세요."));
  clearError();
  $("askGo").disabled = true;
  try {
    await net.startRound(answer, isOnline);
    $("askForm").hidden = true; $("askBtn").hidden = false;
    drawGame();
  } catch (e) { showError(e); }
  $("askGo").disabled = false;
});

// ── 시작: 페이지를 열면 저절로 익명 로그인 ──
drawGame();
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

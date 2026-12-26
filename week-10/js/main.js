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

let members = {}, online = {}, game = null, lastMessages = [];
const isOnline = (uid) => !!online[uid] && Object.keys(online[uid]).length > 0;

async function enter(code, name) {
  clearError();
  members = {}; online = {}; game = null; lastMessages = []; seenSolved = null;
  $("roomCode").textContent = code;
  $("roomMe").textContent = `나: ${name}`;
  $("peopleList").textContent = "";
  $("messages").textContent = "";
  try {
    await net.joinRoom(code, name, {
      members: (m) => { members = m; drawPeople(); },
      online: (o) => { online = o; drawPeople(); },
      messages: (list) => { lastMessages = list; drawMessages(); },
      game: (g) => { game = g; drawPeople(); drawGame(); drawMessages(); },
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
    tag.textContent = (p.uid === me ? "(나) " : "") + (p.on ? "들어와 있음" : "나가 있음");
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

function drawMessages() {
  const list = lastMessages;
  const box = $("messages");
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.textContent = "";
  if (list.length === 0) {
    const p = document.createElement("div"); p.className = "empty"; p.textContent = "아직 대화가 없어요. 첫 말을 보내 보세요!";
    box.append(p);
    return;
  }
  const me = net.uid();
  const rd = game && game.round;
  // 문제 낸 사람 화면에서만, 문제를 낸 뒤 다른 사람이 쓴 말풍선 옆에 '정답' 단추가 생긴다
  const judge = rd && !rd.solved && rd.drawer === me;
  for (const m of list) {
    const div = document.createElement("div");
    div.className = "msg" + (m.uid === me ? " mine" : "");
    const who = document.createElement("div"); who.className = "who";
    who.textContent = `${m.name} · ${timeText(m.at)}`;
    const line = document.createElement("div"); line.className = "line";
    const bubble = document.createElement("div"); bubble.className = "bubble"; bubble.textContent = m.text;
    line.append(bubble);
    if (rd && rd.solved && rd.solved.msg === m.key) {
      bubble.classList.add("right");
      const mark = document.createElement("span"); mark.className = "mark"; mark.textContent = "⭕ 정답";
      line.append(mark);
    } else if (judge && m.uid !== me && m.key > rd.id) {
      const btn = document.createElement("button"); btn.className = "ok"; btn.textContent = "정답";
      btn.title = "이 말이 정답이면 눌러요";
      btn.onclick = async () => {
        btn.disabled = true;
        try { await net.markCorrect(m); } catch (e) { showError(e); btn.disabled = false; }
      };
      line.append(btn);
    }
    div.append(who, line);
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
    return showError(new Error("문제를 낸 사람은 정답을 말하면 안 돼요! 초성 힌트만으로 맞히게 해 주세요."));
  }
  input.value = "";
  try {
    await net.sendMessage(text.slice(0, 200));
  } catch (e) {
    showError(e);
    if (!input.value) input.value = text; // 못 보낸 말은 되돌려 놓는다
  }
});

// ── ⑤ 초성퀴즈 ──
let seenSolved = null;

function drawGame() {
  const rd = game && game.round;
  const me = net.uid();
  const t = $("roundText");
  const big = $("chosung");
  const sv = $("solved");
  if (!rd) {
    t.textContent = "아직 문제가 없어요. ‘문제 내기’를 눌러 첫 문제를 내 보세요.";
    big.textContent = "?";
  } else {
    big.textContent = rd.chosung;
    if (rd.solved) t.textContent = `${rd.drawerName} 님의 문제 — 다음 문제는 누구나 낼 수 있어요.`;
    else if (rd.drawer === me) { t.innerHTML = "내 문제: <b></b> — 친구가 맞히면 말풍선 옆 ‘정답’ 단추를 눌러 주세요."; t.querySelector("b").textContent = net.myAnswer() || "?"; }
    else t.textContent = `${rd.drawerName} 님의 문제 — 초성을 보고 대화창에 답을 써 보세요!` + (isOnline(rd.drawer) ? "" : " (문제 낸 사람이 나갔어요. 새 문제를 내도 돼요)");
  }
  // 초성이 길면 글자를 줄여서 한 줄에 다 보이게
  const w = Math.min($("board").clientWidth || 800, 800) - 40;
  big.style.fontSize = Math.max(28, Math.min(110, w / (big.textContent.length * 1.15))) + "px";
  if (rd && rd.solved) {
    sv.querySelector(".big").textContent = `${rd.solved.name} 님이 맞혔습니다!`;
    sv.querySelector(".ans").textContent = `정답: ${rd.solved.answer}`;
    sv.hidden = false;
    if (seenSolved !== rd.id) { seenSolved = rd.id; sv.classList.remove("pop"); void sv.offsetWidth; sv.classList.add("pop"); }
  } else sv.hidden = true;
}

// 문제 내기
$("askBtn").addEventListener("click", () => {
  $("askBtn").hidden = true; $("askForm").hidden = false; $("answerInput").value = ""; $("answerInput").focus();
});
$("askCancel").addEventListener("click", () => { $("askForm").hidden = true; $("askBtn").hidden = false; });
$("askForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const answer = $("answerInput").value.trim();
  if (net.normalize(answer).length < 1 || answer.length > 20) return showError(new Error("정답을 1~20자로 적어 주세요."));
  if (!/[가-힣]/.test(answer)) return showError(new Error("초성퀴즈라서 정답에 한글이 들어가야 해요."));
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
window.addEventListener("resize", drawGame);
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

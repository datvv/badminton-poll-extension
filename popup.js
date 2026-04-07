const EXT_VERSION = chrome.runtime.getManifest().version;

// popup.js – tất cả event listener đặt trong DOMContentLoaded (không dùng inline onclick)

document.addEventListener("DOMContentLoaded", async () => {
  await init();
  bindEvents();
});

// ── Bind tất cả sự kiện ──────────────────────────────────────
function bindEvents() {
  // Vote buttons
  document.getElementById("btn-yes").addEventListener("click",   () => adjustVote("yes",   1));
  document.getElementById("btn-no").addEventListener("click",    () => adjustVote("no",    1));
  document.getElementById("btn-reset").addEventListener("click", resetVotes);

  // Send now buttons
  document.getElementById("btn-send-poll").addEventListener("click",     () => sendNow("poll"));
  document.getElementById("btn-send-reminder").addEventListener("click", () => sendNow("reminder"));
  document.getElementById("btn-send-close").addEventListener("click",    () => sendNow("close"));

  // Footer
  document.getElementById("btn-options").addEventListener("click", () => chrome.runtime.openOptionsPage());
  document.getElementById("btn-zalo").addEventListener("click", openZalo);
}

// ── Khởi tạo ─────────────────────────────────────────────────
async function init() {
  const cfg = await getSettings();

  document.getElementById("groupNameBadge").textContent = "📌 " + (cfg.groupName || "<nhập tên group của bạn>");
  document.getElementById("time-poll").textContent      = cfg.pollTime     || "–";
  document.getElementById("time-reminder").textContent  = cfg.reminderTime || "–";
  document.getElementById("time-close").textContent     = cfg.closeTime    || "–";

  document.getElementById("card-poll").classList.toggle("active",     cfg.pollEnabled !== false);
  document.getElementById("card-reminder").classList.toggle("active", cfg.reminderEnabled !== false);
  document.getElementById("card-close").classList.toggle("active",    cfg.closeEnabled !== false);

  const anyOn = cfg.pollEnabled || cfg.reminderEnabled || cfg.closeEnabled;
  document.getElementById("statusDot").className  = "dot " + (anyOn ? "dot-on" : "dot-off");
  document.getElementById("statusText").textContent = anyOn ? "Đang hoạt động" : "Đã tắt";

  // Next alarm
  chrome.runtime.sendMessage({ action: "GET_ALARMS" }, (res) => {
    if (chrome.runtime.lastError || !res?.alarms?.length) {
      document.getElementById("nextAlarmText").textContent = "Không có lịch";
      return;
    }
    const next = res.alarms.reduce((a, b) => a.scheduledTime < b.scheduledTime ? a : b);
    const t = new Date(next.scheduledTime);
    document.getElementById("nextAlarmText").textContent =
      "Tiếp: " + t.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

    const map = { badminton_poll: "card-poll", badminton_reminder: "card-reminder", badminton_close: "card-close" };
    const card = document.getElementById(map[next.name]);
    if (card) {
      card.classList.add("next");
      const badge = document.createElement("div");
      badge.className = "sched-badge"; badge.textContent = "TIẾP";
      card.appendChild(badge);
    }
  });

  await refreshVotes();
  await refreshLog();
}

// ── Lấy settings ─────────────────────────────────────────────
async function getSettings() {
  return new Promise(resolve => {
    chrome.storage.sync.get("settings", ({ settings }) => {
      resolve(settings || {
        groupName: "Nhóm Cầu Lông",
        // groupName: "Hội Đập Cầu Tự Do",
        pollTime: "12:00", reminderTime: "17:10", closeTime: "16:45",
        pollEnabled: true, reminderEnabled: true, closeEnabled: true,
        zaloUrl: "https://chat.zalo.me"
      });
    });
  });
}

// ── Vote ──────────────────────────────────────────────────────
async function refreshVotes() {
  chrome.storage.local.get(["dailyVotes", "voteDate"], ({ dailyVotes, voteDate }) => {
    const v = dailyVotes || { yes: 0, no: 0, maybe: 0, other: 0 };
    document.getElementById("cnt-yes").textContent   = v.yes;
    document.getElementById("cnt-no").textContent    = v.no;
    document.getElementById("cnt-other").textContent = (v.other || 0) + (v.maybe || 0);
    document.getElementById("voteDate").textContent  = voteDate ? `(${voteDate})` : "";
  });
}

async function adjustVote(type, delta) {
  chrome.storage.local.get("dailyVotes", ({ dailyVotes }) => {
    const v = dailyVotes || { yes: 0, no: 0, maybe: 0, other: 0 };
    v[type] = Math.max(0, (v[type] || 0) + delta);
    chrome.storage.local.set({ dailyVotes: v, voteDate: formatDate(new Date()) }, refreshVotes);
  });
}

async function resetVotes() {
  chrome.storage.local.set(
    { dailyVotes: { yes: 0, no: 0, maybe: 0, other: 0 }, voteDate: formatDate(new Date()) },
    () => { refreshVotes(); showToast("🔄 Đã reset vote!"); }
  );
}

// ── Gửi ngay ─────────────────────────────────────────────────
async function sendNow(type) {
  const allBtns = document.querySelectorAll(".action-btn");
  allBtns.forEach(b => b.disabled = true);
  showToast(`⏳ [v${EXT_VERSION}] Đang gửi…`);

  chrome.runtime.sendMessage({ action: "SEND_NOW", type }, (res) => {
    allBtns.forEach(b => b.disabled = false);
    if (chrome.runtime.lastError) {
      showToast(`❌ [v${EXT_VERSION}] Lỗi kết nối extension`);
      return;
    }
    if (res?.ok) {
      showToast(`✅ [v${res?.version || EXT_VERSION}] Đã gửi lệnh đến Zalo!`);
    } else {
      showToast(`❌ ${(res?.reason || "Gửi thất bại")} | popup v${EXT_VERSION}`);
    }
    setTimeout(refreshLog, 1200);
  });
}

// ── Log ───────────────────────────────────────────────────────
async function refreshLog() {
  chrome.storage.local.get("activityLog", ({ activityLog }) => {
    const log = activityLog || [];
    const list = document.getElementById("logList");
    if (!log.length) {
      list.innerHTML = '<div class="log-empty">Chưa có hoạt động</div>';
      return;
    }
    const labels = { poll: "📊 Gửi vote", reminder: "⏰ Nhắc nhở", close: "🔔 Đóng vote" };
    list.innerHTML = log.slice(0, 6).map(e => {
      const t = new Date(e.time);
      return `<div class="log-item">
        <span class="log-time">${t.toLocaleDateString("vi-VN",{day:"2-digit",month:"2-digit"})}<br>
        ${t.toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"})}</span>
        <span class="log-msg">${labels[e.type] || e.type}</span>
      </div>`;
    }).join("");
  });
}

// ── Mở Zalo ──────────────────────────────────────────────────
async function openZalo() {
  const cfg = await getSettings();
  chrome.tabs.create({ url: cfg.zaloUrl || "https://chat.zalo.me" });
}

// ── Helpers ───────────────────────────────────────────────────
function formatDate(d) {
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove("show"), 2500);
}

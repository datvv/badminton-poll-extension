const EXT_VERSION = chrome.runtime.getManifest().version;

// options.js – tất cả event listener trong DOMContentLoaded

const DEFAULT_SETTINGS = {
  groupName: "Nhóm Cầu Lông",
  // groupName: "Hội Đập Cầu Tự Do",
  zaloUrl: "https://chat.zalo.me",
  pollTime: "12:00", reminderTime: "17:10", closeTime: "16:45",
  pollEnabled: true, reminderEnabled: true, closeEnabled: true,
  pollOptions: ["Có chơi", "Không chơi"],
  pollMessage: `🏸 VOTE CẦU LÔNG HÔM NAY - {date}\n━━━━━━━━━━━━━━━━━━━\nReply với số tương ứng nhé mọi người:\n\n1️⃣ Có chơi\n2️⃣ Không chơi\n\n⏰ Vote đóng lúc 21:00\n━━━━━━━━━━━━━━━━━━━`,
  reminderMessage: ``,
  closedMessage: `🔔 KẾT QUẢ VOTE CHƠI SÁNG MAI {date}\n━━━━━━━━━━━━━━━━━━━\n✅ Có chơi: {yes} người\n❌ Không chơi: {no} người\n📊 Phương án khác: {other} người\n━━━━━━━━━━━━━━━━━━━\n{summary}`,
  summaryMessage: "Hẹn gặp mọi người trên sân! 🏸"
};

let currentOptions = ["Có chơi", "Không chơi"];

// ── DOMContentLoaded: bind tất cả event ──────────────────────
document.addEventListener("DOMContentLoaded", () => {
  loadSettings();

  // Nút lưu & reset
  document.getElementById("btnSave").addEventListener("click", saveSettings);
  document.getElementById("btnReset").addEventListener("click", resetDefaults);

  // Thêm option
  document.getElementById("btnAddOption").addEventListener("click", addOption);

  // Var tags (insert vào textarea)
  document.querySelectorAll(".var-tag").forEach(tag => {
    tag.addEventListener("click", () => {
      insertVar(tag.dataset.target, tag.dataset.var);
    });
  });

  // Preview buttons
  document.querySelectorAll(".preview-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      togglePreview(btn.dataset.src, btn.dataset.preview);
    });
  });

  // Danger zone
  document.getElementById("btnClearLog").addEventListener("click", clearLog);
  document.getElementById("btnResetVotes").addEventListener("click", resetVotesLocal);
});

// ── Load settings ─────────────────────────────────────────────
function loadSettings() {
  chrome.storage.sync.get("settings", ({ settings }) => {
    applySettings(settings || DEFAULT_SETTINGS);
  });
}

function applySettings(cfg) {
  document.getElementById("groupName").value         = sanitizeGroupName(cfg) || DEFAULT_SETTINGS.groupName;
  document.getElementById("zaloUrl").value           = cfg.zaloUrl         || DEFAULT_SETTINGS.zaloUrl;
  document.getElementById("pollTime").value          = cfg.pollTime        || DEFAULT_SETTINGS.pollTime;
  document.getElementById("reminderTime").value      = cfg.reminderTime    || DEFAULT_SETTINGS.reminderTime;
  document.getElementById("closeTime").value         = cfg.closeTime       || DEFAULT_SETTINGS.closeTime;
  document.getElementById("pollEnabled").checked     = cfg.pollEnabled     !== false;
  document.getElementById("reminderEnabled").checked = cfg.reminderEnabled !== false;
  document.getElementById("closeEnabled").checked    = cfg.closeEnabled    !== false;
  document.getElementById("pollMessage").value       = cfg.pollMessage     || DEFAULT_SETTINGS.pollMessage;
  document.getElementById("reminderMessage").value   = cfg.reminderMessage || DEFAULT_SETTINGS.reminderMessage;
  document.getElementById("closedMessage").value     = cfg.closedMessage   || DEFAULT_SETTINGS.closedMessage;
  document.getElementById("summaryMessage").value    = cfg.summaryMessage  || DEFAULT_SETTINGS.summaryMessage;

  currentOptions = Array.isArray(cfg.pollOptions) && cfg.pollOptions.length
    ? [...cfg.pollOptions]
    : [...DEFAULT_SETTINGS.pollOptions];
  renderOptions();
}


function sanitizeGroupName(cfg) {
  const groupName = String(cfg?.groupName || '').trim();
  const pollQuestion = String(cfg?.pollQuestion || '').trim();
  const pollMessage = String(cfg?.pollMessage || '').trim();
  const normalized = groupName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if (!groupName || groupName === '<nhập tên group của bạn>' || groupName === pollQuestion || groupName === pollMessage || normalized.includes('hom nay ai choi cau long') || normalized.includes('vote cau long') || normalized.includes('co choi') || normalized.includes('khong choi')) {
    return DEFAULT_SETTINGS.groupName;
  }
  return groupName;
}

// ── Save settings ─────────────────────────────────────────────
function saveSettings() {
  const rawGroupName = document.getElementById("groupName").value.trim();
  const groupName = sanitizeGroupName({ groupName: rawGroupName });
  if (!groupName) { showStatus("❌ Vui lòng nhập tên nhóm Zalo!", "error"); return; }

  const settings = {
    groupName,
    zaloUrl:         document.getElementById("zaloUrl").value.trim() || DEFAULT_SETTINGS.zaloUrl,
    pollTime:        document.getElementById("pollTime").value,
    reminderTime:    document.getElementById("reminderTime").value,
    closeTime:       document.getElementById("closeTime").value,
    pollEnabled:     document.getElementById("pollEnabled").checked,
    reminderEnabled: document.getElementById("reminderEnabled").checked,
    closeEnabled:    document.getElementById("closeEnabled").checked,
    pollOptions:     currentOptions.filter(o => o.trim()),
    pollQuestion:    '🏸 Hôm nay ai chơi cầu lông?',
    pollMessage:     document.getElementById("pollMessage").value,
    reminderMessage: document.getElementById("reminderMessage").value,
    closedMessage:   document.getElementById("closedMessage").value,
    summaryMessage:  document.getElementById("summaryMessage").value,
  };

  chrome.storage.sync.set({ settings }, () => {
    if (chrome.runtime.lastError) {
      showStatus("❌ Lỗi lưu: " + chrome.runtime.lastError.message, "error");
      return;
    }
    // Báo background reschedule alarms
    chrome.runtime.sendMessage({ action: "RESCHEDULE" }, () => {
      showStatus("✅ Đã lưu & cập nhật lịch!", "success");
    });
  });
}

// ── Reset defaults ────────────────────────────────────────────
function resetDefaults() {
  if (!confirm("Khôi phục tất cả về mặc định? Mọi thay đổi sẽ mất.")) return;
  chrome.storage.sync.set({ settings: DEFAULT_SETTINGS }, () => {
    applySettings(DEFAULT_SETTINGS);
    showStatus("✅ Đã khôi phục mặc định!", "success");
  });
}

// ── Poll options list ─────────────────────────────────────────
function renderOptions() {
  const emojis = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣"];
  const list = document.getElementById("optionsList");
  list.innerHTML = "";

  currentOptions.forEach((opt, i) => {
    const row = document.createElement("div");
    row.className = "option-item";

    const num = document.createElement("div");
    num.className = "option-num";
    num.textContent = emojis[i] || (i + 1);

    const inp = document.createElement("input");
    inp.type = "text";
    inp.value = opt;
    inp.placeholder = "Tùy chọn " + (i + 1);
    inp.addEventListener("input", () => { currentOptions[i] = inp.value; });

    row.appendChild(num);
    row.appendChild(inp);

    // Chỉ option từ index 3 trở đi mới có nút xóa
    if (i >= 3) {
      const rm = document.createElement("button");
      rm.className = "btn-remove";
      rm.textContent = "×";
      rm.addEventListener("click", () => { currentOptions.splice(i, 1); renderOptions(); });
      row.appendChild(rm);
    }

    list.appendChild(row);
  });
}

function addOption() {
  if (currentOptions.length >= 6) { alert("Tối đa 6 tùy chọn!"); return; }
  currentOptions.push("");
  renderOptions();
  // Focus vào input mới nhất
  const inputs = document.querySelectorAll("#optionsList input");
  inputs[inputs.length - 1]?.focus();
}

// ── Preview ───────────────────────────────────────────────────
function togglePreview(srcId, previewId) {
  const box = document.getElementById(previewId);
  const isHidden = box.style.display === "none";
  box.style.display = isHidden ? "block" : "none";
  if (isHidden) {
    const raw = document.getElementById(srcId).value;
    const filled = raw
      .replace("{date}", new Date().toLocaleDateString("vi-VN", { weekday:"long", day:"2-digit", month:"2-digit", year:"numeric" }))
      .replace("{yes}", "5").replace("{no}", "2").replace("{maybe}", "1").replace("{other}", "0")
      .replace("{summary}", document.getElementById("summaryMessage").value || "");
    document.getElementById(previewId + "Content").textContent = filled;
  }
}

// ── Insert variable vào textarea ──────────────────────────────
function insertVar(fieldId, varStr) {
  const el = document.getElementById(fieldId);
  const s = el.selectionStart, e = el.selectionEnd;
  el.value = el.value.substring(0, s) + varStr + el.value.substring(e);
  el.selectionStart = el.selectionEnd = s + varStr.length;
  el.focus();
}

// ── Danger zone ───────────────────────────────────────────────
function clearLog() {
  if (!confirm("Xóa toàn bộ lịch sử hoạt động?")) return;
  chrome.storage.local.remove(["activityLog", "errorLog"], () => {
    showStatus("🗑️ Đã xóa lịch sử!", "success");
  });
}

function resetVotesLocal() {
  if (!confirm("Reset vote hôm nay về 0?")) return;
  chrome.storage.local.set(
    { dailyVotes: { yes:0, no:0, maybe:0, other:0 }, voteDate: new Date().toLocaleDateString("vi-VN") },
    () => showStatus("🔄 Đã reset vote!", "success")
  );
}

// ── Status toast ──────────────────────────────────────────────
function showStatus(msg, type) {
  if (!String(msg || "").includes(`[v${EXT_VERSION}]`)) msg = `[v${EXT_VERSION}] ` + msg;
  const el = document.getElementById("saveStatus");
  el.textContent = msg;
  el.className = `show ${type}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 3000);
}

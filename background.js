// ============================================================
// BACKGROUND SERVICE WORKER - Cầu Lông Poll Bot
// ============================================================

const EXT_VERSION = chrome.runtime.getManifest().version;
const LOG_PREFIX = `[CL Poll v${EXT_VERSION}]`;

const DEFAULT_SETTINGS = {
  // groupName: "Nhóm Cầu Lông",
  groupName: "Hội Đập Cầu Tự Do",
  pollTime: "13:30",
  reminderTime: "16:30",
  reminderTime2: "19:30",
  reminderTime3: "22:00",
  closeTime: "22:46",
  pollEnabled: true,
  reminderEnabled: true,
  closeEnabled: true,
  pollOptions: ["Lên sân 🏸", "Ở nhà ngủ 🏠😴"],
  pollQuestion: "🏸 Hôm nay ai chơi cầu lông?",
  reminderMessage: `🚨 NHẮC MỌI NGƯỜI 🚨\n
👉 Mở poll ghim trong nhóm và vote chơi SÁNG MAI nhé 🏸 🏸 🏸 \n
⏰ Vote sẽ đóng lúc 21:45 để chốt đặt sân.`,
  closedMessage: `🔔 KẾT QUẢ VOTE CHƠI SÁNG MAI {next_date}\n━━━━━━━━━━━━━━━━━━━\n✅ Có chơi: {yes} người\n❌ Không chơi: {no} người\n📊{summary}`,
  summaryMessage: "Hẹn gặp mọi người trên sân! 🏸",
  zaloUrl: "https://chat.zalo.me"
};

const ALARM_POLL     = "badminton_poll";
const ALARM_REMINDER = "badminton_reminder";
const ALARM_REMINDER_2 = "badminton_reminder_2";
const ALARM_REMINDER_3 = "badminton_reminder_3";
const ALARM_CLOSE    = "badminton_close";

function looksLikePollText(value) {
  const normalized = String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  if (!normalized) return false;
  return normalized.includes('hom nay ai choi cau long') || normalized.includes('vote cau long') || normalized.includes('co choi') || normalized.includes('khong choi') || false;
}

function sanitizeGroupName(rawGroupName, pollQuestion, pollMessage) {
  const rawGroup = String(rawGroupName || '').trim();
  if (!rawGroup) return DEFAULT_SETTINGS.groupName;

  const badNames = new Set([
    '<nhập tên group của bạn>',
    String(pollQuestion || '').trim(),
    String(pollMessage || '').trim()
  ].filter(Boolean));

  if (badNames.has(rawGroup) || looksLikePollText(rawGroup)) {
    return DEFAULT_SETTINGS.groupName;
  }
  return rawGroup;
}

function sanitizeSettings(settings) {
  const cfg = { ...DEFAULT_SETTINGS, ...(settings || {}) };
  cfg.groupName = sanitizeGroupName(cfg.groupName, cfg.pollQuestion, cfg.pollMessage);

  if (!Array.isArray(cfg.pollOptions) || cfg.pollOptions.length < 2) {
    cfg.pollOptions = [...DEFAULT_SETTINGS.pollOptions];
  } else {
    cfg.pollOptions = cfg.pollOptions.map(x => String(x || '').trim()).filter(Boolean).slice(0, 6);
    if (cfg.pollOptions.length < 2) {
      cfg.pollOptions = [...DEFAULT_SETTINGS.pollOptions];
    }
  }

  cfg.pollQuestion = String(cfg.pollQuestion || DEFAULT_SETTINGS.pollQuestion).trim() || DEFAULT_SETTINGS.pollQuestion;
  cfg.reminderMessage = String(cfg.reminderMessage || DEFAULT_SETTINGS.reminderMessage);
  cfg.closedMessage = String(cfg.closedMessage || DEFAULT_SETTINGS.closedMessage);
  cfg.summaryMessage = String(cfg.summaryMessage || DEFAULT_SETTINGS.summaryMessage);
  cfg.zaloUrl = String(cfg.zaloUrl || DEFAULT_SETTINGS.zaloUrl).trim() || DEFAULT_SETTINGS.zaloUrl;
  cfg.pollTime = String(cfg.pollTime || DEFAULT_SETTINGS.pollTime);
  cfg.reminderTime = String(cfg.reminderTime || DEFAULT_SETTINGS.reminderTime);
  cfg.reminderTime2 = String(cfg.reminderTime2 || DEFAULT_SETTINGS.reminderTime2);
  cfg.reminderTime3 = String(cfg.reminderTime3 || DEFAULT_SETTINGS.reminderTime3);
  cfg.closeTime = String(cfg.closeTime || DEFAULT_SETTINGS.closeTime);
  return cfg;
}

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.sync.get("settings");
  if (!stored.settings) {
    await chrome.storage.sync.set({ settings: sanitizeSettings(DEFAULT_SETTINGS) });
  } else {
    const merged = { ...DEFAULT_SETTINGS, ...stored.settings };
    await chrome.storage.sync.set({ settings: sanitizeSettings(merged) });
  }
  await scheduleAlarms();
  console.log(`${LOG_PREFIX} Extension installed & alarms scheduled.`);
});

chrome.runtime.onStartup.addListener(async () => {
  await scheduleAlarms();
});

async function scheduleAlarms() {
  const { settings } = await chrome.storage.sync.get("settings");
  const cfg = sanitizeSettings(settings);

  await chrome.alarms.clearAll();

  if (cfg.pollEnabled)     createDailyAlarm(ALARM_POLL,     cfg.pollTime);
  if (cfg.reminderEnabled) createDailyAlarm(ALARM_REMINDER, cfg.reminderTime);
  if (cfg.reminderEnabled) createDailyAlarm(ALARM_REMINDER_2, cfg.reminderTime2);
  if (cfg.reminderEnabled) createDailyAlarm(ALARM_REMINDER_3, cfg.reminderTime3);
  if (cfg.closeEnabled)    createDailyAlarm(ALARM_CLOSE,    cfg.closeTime);
}

function createDailyAlarm(name, timeStr) {
  const [hours, minutes] = String(timeStr || "00:00").split(":").map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(hours || 0, minutes || 0, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);

  chrome.alarms.create(name, {
    when: target.getTime(),
    periodInMinutes: 24 * 60
  });
  console.log(`${LOG_PREFIX} Alarm "${name}" set for ${target.toLocaleString("vi-VN")}`);
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  console.log(`${LOG_PREFIX} Alarm fired: ${alarm.name}`);
  const { settings } = await chrome.storage.sync.get("settings");
  const cfg = sanitizeSettings(settings);

  const { alarmHistory = [] } = await chrome.storage.local.get("alarmHistory");
  const firedAt = new Date().toLocaleString("vi-VN");
  alarmHistory.unshift({
    name: alarm.name,
    firedAt: Date.now(),
    firedAtText: firedAt
  });
  await chrome.storage.local.set({
    alarmHistory: alarmHistory.slice(0, 50) // giữ 50 lần gần nhất
  });

  if (alarm.name === ALARM_POLL) {
    await handlePollAlarm(cfg);
  } else if (alarm.name === ALARM_REMINDER || alarm.name === ALARM_REMINDER_2 || alarm.name === ALARM_REMINDER_3) {
    await handleReminderAlarm(cfg);
  } else if (alarm.name === ALARM_CLOSE) {
    await handleCloseAlarm(cfg);
  }
});

async function handlePollAlarm(cfg) {
  await resetDailyVotes();
  await sendToZalo(cfg, {
    mode: "poll",
    groupName: cfg.groupName,
    pollQuestion: cfg.pollQuestion || DEFAULT_SETTINGS.pollQuestion,
    pollOptions: cfg.pollOptions || DEFAULT_SETTINGS.pollOptions
  }, "poll");
  showNotification(`📊 Đã tạo poll cầu lông · v${EXT_VERSION}`, `Poll đã được lên lịch lúc ${cfg.pollTime} | v${EXT_VERSION}`);
}

async function handleReminderAlarm(cfg) {
  await sendToZalo(cfg, {
    mode: "message",
    groupName: cfg.groupName,
    message: cfg.reminderMessage
  }, "reminder");

  showNotification(`⏰ Đã gửi nhắc nhở vote · v${EXT_VERSION}`, `Nhắc nhở lúc ${cfg.reminderTime} | v${EXT_VERSION}`);
}

async function handleCloseAlarm(cfg) {

  const { dailyVotes } = await chrome.storage.local.get("dailyVotes");
  const votes = dailyVotes || { yes: 0, no: 0, maybe: 0, other: 0 };
  const date = formatDate(new Date());

  const msg = String(cfg.closedMessage || DEFAULT_SETTINGS.closedMessage)
    .replaceAll("{date}", date)
    .replaceAll("{yes}", votes.yes)
    .replaceAll("{no}", votes.no)
    .replaceAll("{maybe}", votes.maybe)
    .replaceAll("{other}", votes.other)
    .replaceAll("{summary}", cfg.summaryMessage || DEFAULT_SETTINGS.summaryMessage);

  await sendToZaloSummary(cfg, {
    mode: "message",
    groupName: cfg.groupName,
    message: msg
  }, "close");

  // showNotification(`🔔 Đã gửi kết quả vote · v${EXT_VERSION}`, `Tổng: ${votes.yes} người có chơi | v${EXT_VERSION}`);
}

async function sendToZalo(cfg, payload, logType) {
  const safeGroupName = sanitizeGroupName(payload?.groupName || cfg?.groupName, payload?.pollQuestion || cfg?.pollQuestion, payload?.message || cfg?.pollMessage);
  const safePayload = { ...payload, groupName: safeGroupName };
  const tab = await ensureZaloTab(cfg.zaloUrl || DEFAULT_SETTINGS.zaloUrl);
  const response = await dispatchToTab(tab.id, {
    action: safePayload.mode === "poll" ? "CREATE_POLL" : "SEND_MESSAGE",
    ...safePayload
  });

  if (!response?.ok) {
    const reason = response?.reason || "unknown_error";
    await logError(`${LOG_PREFIX} sendToZalo ${logType}: ${reason}`);
    showNotification(`❌ Gửi Zalo thất bại · v${EXT_VERSION}`, `${String(reason)} | v${EXT_VERSION}`);
    throw new Error(reason);
  }

  await logActivity({ type: logType, payload, time: new Date().toISOString() });
}

async function sendToZaloSummary(cfg, payload, logType) {
  const safeGroupName = sanitizeGroupName(payload?.groupName || cfg?.groupName, payload?.pollQuestion || cfg?.pollQuestion, payload?.message || cfg?.pollMessage);
  const safePayload = { ...payload, groupName: safeGroupName };
  const tab = await ensureZaloTab(cfg.zaloUrl || DEFAULT_SETTINGS.zaloUrl);
  const response = await dispatchToTab(tab.id, {
    action: "SEND_MESSAGE_SUMMARY",
    ...safePayload
  });

  if (!response?.ok) {
    const reason = response?.reason || "unknown_error";
    await logError(`${LOG_PREFIX} sendToZalo ${logType}: ${reason}`);
    showNotification(`❌ Gửi Zalo thất bại · v${EXT_VERSION}`, `${String(reason)} | v${EXT_VERSION}`);
    throw new Error(reason);
  }

  await logActivity({ type: logType, payload, time: new Date().toISOString() });
}

async function ensureZaloTab(zaloUrl) {
  const tabs = await chrome.tabs.query({ url: ["https://chat.zalo.me/*", "https://chat.zalo.me/", "https://web.zalo.me/*"] });

  let tab = tabs[0];
  if (!tab) {
    tab = await chrome.tabs.create({ url: zaloUrl, active: true });
  } else {
    await chrome.tabs.update(tab.id, { active: true, url: tab.url?.startsWith("http") ? tab.url : zaloUrl });
  }

  await chrome.windows.update(tab.windowId, { focused: true });
  await waitForTabComplete(tab.id);
  await sleep(2500);
  return tab;
}

async function waitForTabComplete(tabId, timeoutMs = 30000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "complete") return true;
    await sleep(300);
  }
  return false;
}

async function dispatchToTab(tabId, message, retries = 8) {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const ping = await chrome.tabs.sendMessage(tabId, { action: "PING" });
      if (!ping?.ok) throw new Error("content_script_not_ready");
      return await chrome.tabs.sendMessage(tabId, message);
    } catch (error) {
      if (attempt === retries) {
        return { ok: false, reason: error?.message || String(error) };
      }
      await sleep(1200);
    }
  }
  return { ok: false, reason: "dispatch_failed" };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "RESCHEDULE") {
    scheduleAlarms().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.action === "SEND_NOW") {
    chrome.storage.sync.get("settings").then(async ({ settings }) => {
      const cfg = sanitizeSettings(settings);
      try {
        if (msg.type === "poll")     await handlePollAlarm(cfg);
        if (msg.type === "reminder") await handleReminderAlarm(cfg);
        if (msg.type === "close")    await handleCloseAlarm(cfg);
        sendResponse({ ok: true, version: EXT_VERSION });
      } catch (error) {
        sendResponse({ ok: false, reason: `[v${EXT_VERSION}] ${error?.message || String(error)}`, version: EXT_VERSION });
      }
    });
    return true;
  }
  if (msg.action === "GET_ALARMS") {
    chrome.alarms.getAll().then(alarms => sendResponse({ alarms }));
    return true;
  }
  if (msg.action === "GET_DEFAULT_SETTINGS") {
    sendResponse({ settings: DEFAULT_SETTINGS });
    return true;
  }
});

async function resetDailyVotes() {
  await chrome.storage.local.set({
    dailyVotes: { yes: 0, no: 0, maybe: 0, other: 0 },
    voteDate: formatDate(new Date())
  });
}

function formatDate(d) {
  return d.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
}

function showNotification(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon48.png",
    title,
    message
  });
}

async function logActivity(entry) {
  const { activityLog } = await chrome.storage.local.get("activityLog");
  const log = activityLog || [];
  log.unshift(entry);
  if (log.length > 50) log.splice(50);
  await chrome.storage.local.set({ activityLog: log });
}

async function logError(msg) {
  const { errorLog } = await chrome.storage.local.get("errorLog");
  const log = errorLog || [];
  log.unshift({ msg, time: new Date().toISOString() });
  if (log.length > 20) log.splice(20);
  await chrome.storage.local.set({ errorLog: log });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

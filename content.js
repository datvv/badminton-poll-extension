// ============================================================
// CONTENT SCRIPT – Zalo Web Automation
// ============================================================

const EXT_VERSION = chrome.runtime.getManifest().version;
const LOG_PREFIX = `[CL Poll v${EXT_VERSION}]`;

let isProcessing = false;

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "SEND_MESSAGE") {
    // handleSendMessage(msg).then(result => sendResponse(result));
    handleSendMessageRemind(msg).then(result => sendResponse(result));
    return true;
  }
  if (msg.action === "SEND_MESSAGE_SUMMARY") {
    // handleSendMessage(msg).then(result => sendResponse(result));
    handleSendMessageFinalSummary(msg).then(result => sendResponse(result));
    return true;
  }
  if (msg.action === "CREATE_POLL") {
    handleCreatePoll(msg).then(result => sendResponse(result));
    return true;
  }
  if (msg.action === "PING") {
    sendResponse({ ok: true });
  }
});

async function handleSendMessageRemind({ message, groupName }) {
  return runExclusive(async () => {
    await ensureLoggedIn();
    showStatus("🔍 Đang tìm nhóm…");

    const safeGroupName = sanitizeIncomingGroupName(groupName, '');
    const opened = await findAndOpenGroup(safeGroupName);
    if (!opened) {
      showStatus("❌ Không tìm thấy nhóm: " + safeGroupName, "error");
      return { ok: false, reason: `[v${EXT_VERSION}] group_not_found`, version: EXT_VERSION };
    }

    await sleep(500);
    showStatus("✍️ Đang gửi tin nhắn…");

    setZaloMultilineMessage(`🏸 Vote mai chơi nào @All 🏸
⏰ Vote sẽ đóng lúc 21:45 để chốt đặt sân 👇👇👇`);

    await clickSendMessage()
    await sleep(1000);

    await shareGimPost();

    showStatus("✅ Gửi thành công!", "success");
    return { ok: true, version: EXT_VERSION };
  });
}

async function shareGimPost(){
  document.querySelector("#messageView .list-chat-box-banner [data-translate-inner='STR_SHOW_MORE_PIN_BUTTON_TITLE']")?.click();
  const item = [...document.querySelectorAll('.chat-group-topic__item')]
      .find(el => el.querySelector('.content-title')?.textContent.trim() === 'Bình chọn')?.click();
  // item?.click();
  document.querySelector("#messageView .list-chat-box-banner [data-translate-inner='STR_POLL_TITLE']")?.click();

  // if(item){
  console.log("AAA", "Click vào bài viết đã ghim, chuẩn bị chia sẻ...1, date:", new Date().toLocaleTimeString());
   await sleep(5000);
   console.log("AAA", "Click vào bài viết đã ghim, chuẩn bị chia sẻ 3...", new Date().toLocaleTimeString());
   const shareBtn = document.querySelector(".zl-modal__dialog .footer-sep .btn-tertiary-neutral");
   console.log("AAA", "Nút chia sẻ bài viết:", shareBtn);
    document.querySelector(".zl-modal__dialog .footer-sep .btn-tertiary-neutral")?.click();
    document.querySelector(".popover-v3  [data-translate-inner='STR_GROUP_POLL_SHARE_IN_GROUP']")?.click();
  // }
  // else {
  //
  // }

}

async function handleSendMessageFinalSummary({ message, groupName }) {
  return runExclusive(async () => {
    await ensureLoggedIn();
    showStatus("🔍 Đang tìm nhóm…");

    const safeGroupName = sanitizeIncomingGroupName(groupName, '');
    const opened = await findAndOpenGroup(safeGroupName);
    if (!opened) {
      showStatus("❌ Không tìm thấy nhóm: " + safeGroupName, "error");
      return { ok: false, reason: `[v${EXT_VERSION}] group_not_found`, version: EXT_VERSION };
    }
    await sleep(1500);
    showStatus("✍️ Đang gửi tin nhắn…");

    document.querySelector("#container #chatInfoGeneral [data-translate-inner='STR_NOTE_PIN_POLL']")?.click();
    await sleep(500);
    // dem choi hay ko choi
    const polls = [...document.querySelectorAll("#container #chatInfo .group-poll-message-v3")];
    const poll = polls.find(el =>
        el.querySelector('.question__poll')?.textContent.includes("Vote chơi sáng mai")
    );

    let playCount = 0; // Có chơi
    let notPlayCount = 0; // Không chơi
    const result = poll
        ? [...poll.querySelectorAll('.option-wrapper')].map(el =>
            ({
              text: el.querySelector('.vote__content')?.textContent.trim(),
              votes: el.querySelector('.number__votes')?.textContent.trim()
          })
        ) : [];
    // tính tổng
    result.forEach(item => {
      if (item.text === "Lên sân 🏸") {
        playCount += item.votes;
      } else if (item.text === "Ở nhà ngủ 🏠😴") {
        notPlayCount += item.votes;
      }
    });

    playCount = parseInt(playCount);
    notPlayCount = parseInt(notPlayCount);

    let summary = "🔔KQ vote sáng mai(" + getTomorrowDayName() + "-" + getTomorrowDate() + ")🔔\n"
        + "✅ Lên sân 🏸 : "  + playCount + " người \n"
        + "❌ Ở nhà ngủ 🏠😴 : " + notPlayCount + " người " + "\n"
    if (playCount <= 3) {
        summary += "\n⚠️ SL ít, CÓ THỂ HUỶ KÈO (nếu ko trao đổi gì thêm) @All ⚠️ ";
    }
    else {
        summary += "\n✅ SL ổn,DỰ KIẾN CHƠI! @All 🏸";
    }

    setZaloMultilineMessage(summary);

    clickSendMessage()
    showStatus("✅ Gửi thành công!", "success");
    return { ok: true, version: EXT_VERSION };
  });
}

function setZaloMultilineMessage(text) {
  const root = document.querySelector('#richInput');
  if (!root) throw new Error('Không tìm thấy richInput');

  // clear cũ
  root.innerHTML = '';

  const lines = text.split('\n');

  lines.forEach((line, index) => {
    const lineDiv = document.createElement('div');
    lineDiv.id = `input_line_${index}`;

    const span = document.createElement('span');
    span.style.whiteSpace = 'pre-wrap';
    span.textContent = line;

    lineDiv.appendChild(span);
    root.appendChild(lineDiv);
  });

  // trigger event
  root.dispatchEvent(new InputEvent('input', {
    bubbles: true,
    inputType: 'insertText'
  }));
}

async function handleSendMessage({ message, groupName }) {
  return runExclusive(async () => {
    await ensureLoggedIn();
    showStatus("🔍 Đang tìm nhóm…");

    const safeGroupName = sanitizeIncomingGroupName(groupName, '');
    const opened = await findAndOpenGroup(safeGroupName);
    if (!opened) {
      showStatus("❌ Không tìm thấy nhóm: " + safeGroupName, "error");
      return { ok: false, reason: `[v${EXT_VERSION}] group_not_found`, version: EXT_VERSION };
    }

    await sleep(1500);
    showStatus("✍️ Đang gửi tin nhắn…");

    console.log("AAAA")
    console.log(LOG_PREFIX, "Ready to send message:", { message, groupName: safeGroupName });

    // const sent = await pasteAndSend(message);
    // if (!sent) {
    //   showStatus("❌ Không gửi được tin nhắn", "error");
    //   return { ok: false, reason: `[v${EXT_VERSION}] send_failed`, version: EXT_VERSION };
    // }

    showStatus("✅ Gửi thành công!", "success");
    return { ok: true, version: EXT_VERSION };
  });
}

async function handleCreatePoll({ groupName, pollQuestion, pollOptions }) {
  return runExclusive(async () => {
    await ensureLoggedIn();
    showStatus("🔍 Đang tìm nhóm…");

    const safeGroupName = sanitizeIncomingGroupName(groupName, '');
    const opened = await findAndOpenGroup(safeGroupName);
    if (!opened) {
      showStatus("❌ Không tìm thấy nhóm: " + safeGroupName, "error");
      return { ok: false, reason: `[v${EXT_VERSION}] group_not_found`, version: EXT_VERSION };
    }

    await sleep(1800);
    showStatus("📊 Đang tạo poll…");

    const options = Array.isArray(pollOptions)
      ? pollOptions.map(x => String(x).trim()).filter(Boolean)
      : String(pollOptions || "").split("\n").map(x => x.trim()).filter(Boolean);

    if (!pollQuestion || !options || options.length < 2) {
      return { ok: false, reason: `[v${EXT_VERSION}] invalid_poll_data`, version: EXT_VERSION };
    }

    const created = await createPollFlow(String(pollQuestion).trim(), options);
    if (!created.ok) {
      showStatus("❌ " + created.reason, "error");
      return created;
    }

    showStatus("✅ Đã tạo poll và ghim!", "success");
    return { ok: true, version: EXT_VERSION };
  });
}

async function runExclusive(fn) {
  if (isProcessing) return { ok: false, reason: `[v${EXT_VERSION}] busy`, version: EXT_VERSION };
  isProcessing = true;
  try {
    return await fn();
  } catch (err) {
    console.error(LOG_PREFIX, err);
    showStatus(`❌ [v${EXT_VERSION}] Lỗi: ${err.message}`, "error");
    return { ok: false, reason: `[v${EXT_VERSION}] ${err.message}`, version: EXT_VERSION };
  } finally {
    isProcessing = false;
  }
}

async function ensureLoggedIn() {
  await sleep(1000);
  const bodyText = normalize(document.body?.innerText || "");
  if (["dang nhap", "quet qr", "xac nhan dang nhap"].some(x => bodyText.includes(x))) {
    throw new Error("Zalo Web chưa đăng nhập");
  }
}

function looksLikePollText(value) {
  const normalized = normalize(value);
  if (!normalized) return false;
  return normalized.includes('hom nay ai choi cau long') || normalized.includes('vote cau long') || normalized.includes('co choi') || normalized.includes('khong choi') || normalized.includes('chua chac');
}

function sanitizeIncomingGroupName(groupName, fallbackQuestion = '') {
  const raw = String(groupName || '').trim();
  if (!raw || raw === String(fallbackQuestion || '').trim() || looksLikePollText(raw)) {
    return 'Nhóm Cầu Lông';
    // return 'Hội Đập Cầu Tự Do';
  }
  return raw;
}

async function findAndOpenGroup(groupName) {
  const targetName = sanitizeIncomingGroupName(groupName);
  if (!targetName) return isChatOpen();

  if (isCurrentChatMatch(targetName)) return true;

  const quickOpened = await clickGroupInList(targetName);
  if (quickOpened || await confirmGroupOpened(targetName, 2500)) return true;

  const searched = await searchAndClick(targetName);
  if (searched || await confirmGroupOpened(targetName, 3500)) return true;

  const compact = compactName(targetName);
  if (compact && compact !== targetName) {
    const compactOpened = await searchAndClick(compact);
    if (compactOpened || await confirmGroupOpened(targetName, 3500)) return true;
  }

  return await confirmGroupOpened(targetName, 1800);
}

function isChatOpen() {
  return Boolean(findMessageInput() || findCurrentChatTitle());
}

function findCurrentChatTitle() {
  const nodes = Array.from(document.querySelectorAll('header *, main *, section *, div, span, h1, h2, h3'))
    .filter(isVisible)
    .filter(el => {
      const txt = normalize(readNodeText(el));
      const rect = el.getBoundingClientRect();
      return txt && txt.length >= 2 && rect.top < 220 && rect.left > window.innerWidth * 0.25 && rect.width > 40 && rect.height > 14;
    })
    .sort((a, b) => scoreHeaderTitleCandidate(b) - scoreHeaderTitleCandidate(a));

  return nodes[0] || null;
}

function scoreHeaderTitleCandidate(el) {
  const rect = el.getBoundingClientRect();
  let score = 0;
  if (rect.top < 160) score += 5;
  if (rect.left > window.innerWidth * 0.28) score += 3;
  if (rect.width < window.innerWidth * 0.6) score += 2;
  if (/h1|h2|h3/i.test(el.tagName || '')) score += 3;
  return score;
}

function isCurrentChatMatch(groupName) {
  const titleNode = findCurrentChatTitle();
  const title = titleNode ? normalize(readNodeText(titleNode)) : '';
  return isStrongNameMatch(title, groupName);
}

function getCurrentHeaderTitleText() {
  const titleNode = findCurrentChatTitle();
  if (titleNode) {
    const txt = compactName(readNodeText(titleNode));
    if (txt) return txt;
  }
  const visibleTitles = collectVisibleHeaderTexts();
  return visibleTitles.find(Boolean) || '';
}

async function confirmGroupOpened(groupName, timeoutMs = 3000) {
  const started = Date.now();
  const target = compactName(groupName);
  while (Date.now() - started < timeoutMs) {
    if (!groupName && findMessageInput()) return true;
    if (isCurrentChatMatch(groupName)) return true;

    const headerText = getCurrentHeaderTitleText();
    if (headerText && isStrongNameMatch(headerText, groupName)) return true;

    const visibleTitles = collectVisibleHeaderTexts();
    if (visibleTitles.some(text => isStrongNameMatch(text, groupName))) return true;

    const composer = findMessageInput();
    if (composer && target) {
      const upperPageText = normalize(Array.from(document.querySelectorAll('header, main, section, div, span'))
        .filter(isVisible)
        .filter(el => {
          const r = el.getBoundingClientRect();
          return r.top < 260 && r.left > window.innerWidth * 0.22;
        })
        .map(readNodeText)
        .join(' '));
      if (upperPageText.includes(target)) return true;
      const tokenHits = target.split(' ').filter(Boolean).filter(t => upperPageText.includes(t)).length;
      if (tokenHits >= Math.max(2, target.split(' ').filter(Boolean).length - 1)) return true;
    }

    await sleep(250);
  }
  return false;
}

function collectVisibleHeaderTexts() {
  return Array.from(document.querySelectorAll('header *, main *, section *, div, span, h1, h2, h3'))
    .filter(isVisible)
    .filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.top < 260 && rect.left > window.innerWidth * 0.22 && rect.width > 40 && rect.height > 14;
    })
    .map(el => normalize(readNodeText(el)))
    .filter(Boolean)
    .slice(0, 120);
}

function isStrongNameMatch(candidate, target) {
  const a = compactName(candidate);
  const b = compactName(target);
  if (!a || !b) return false;
  if (a === b || a.startsWith(b) || a.includes(b)) return true;
  const tokens = b.split(' ').filter(Boolean);
  if (tokens.length === 0) return false;
  const matched = tokens.filter(t => a.includes(t)).length;
  if (matched >= tokens.length) return true;
  return matched >= Math.max(2, tokens.length - 1) && Math.abs(a.length - b.length) <= Math.max(16, b.length);
}

async function clickGroupInList(groupName) {
  const targetName = normalize(groupName);
  const targetCompact = compactName(groupName);
  const tokens = targetCompact.split(' ').filter(Boolean);
  const sidebarRoot = findSidebarRoot();
  const searchRoots = [sidebarRoot, document].filter(Boolean);
  const seen = new Set();
  const candidates = [];

  for (const root of searchRoots) {
    for (const el of Array.from(root.querySelectorAll('[role="listitem"], li, a, section, article, div'))) {
      if (!isVisible(el)) continue;
      const rect = el.getBoundingClientRect();
      if (!isInLeftSidebar(rect)) continue;
      const text = normalize(readNodeText(el));
      if (!text || text.length < 2) continue;
      if (!(isNameMatch(text, targetName) || text.includes(targetCompact) || (tokens.length >= 2 && tokens.every(t => text.includes(t))))) continue;
      if (seen.has(el)) continue;
      seen.add(el);
      candidates.push({ el, text, rect });
    }
  }

  const ranked = candidates.sort((a, b) => scoreGroupCandidate(b.el, targetName, b.text) - scoreGroupCandidate(a.el, targetName, a.text));

  for (const item of ranked.slice(0, 8)) {
    clickElement(item.el);
    await sleep(900);
    if (await confirmGroupOpened(groupName, 2200)) return true;
  }

  return false;
}

function findSidebarRoot() {
  const roots = Array.from(document.querySelectorAll('aside, nav, section, div')).filter(isVisible).filter(el => {
    const rect = el.getBoundingClientRect();
    return rect.left < window.innerWidth * 0.42 && rect.width > 180 && rect.height > window.innerHeight * 0.35;
  }).sort((a, b) => scoreSidebarRoot(b) - scoreSidebarRoot(a));
  return roots[0] || null;
}

function scoreSidebarRoot(el) {
  const rect = el.getBoundingClientRect();
  let score = 0;
  if (rect.left < 40) score += 8;
  if (rect.width > window.innerWidth * 0.2 && rect.width < window.innerWidth * 0.5) score += 6;
  if (rect.height > window.innerHeight * 0.6) score += 6;
  const txt = normalize(el.innerText || '');
  if (txt.includes('tro chuyen') || txt.includes('danh ba') || txt.includes('tim kiem') || txt.includes('group')) score += 4;
  return score;
}

function isInLeftSidebar(rect) {
  return rect.left < window.innerWidth * 0.42 && rect.width > 80 && rect.height > 22 && rect.top < window.innerHeight - 20;
}

function scoreGroupCandidate(el, targetName, text = '') {
  const normalizedTarget = normalize(targetName);
  const normalizedText = text || normalize(readNodeText(el));
  let score = 0;
  if (normalizedText === normalizedTarget) score += 100;
  if (normalizedText.startsWith(normalizedTarget)) score += 40;
  if (normalizedText.includes(normalizedTarget)) score += 25;
  const targetTokens = compactName(normalizedTarget).split(' ').filter(Boolean);
  const matchedTokens = targetTokens.filter(t => normalizedText.includes(t)).length;
  score += matchedTokens * 8;
  const cls = String(el.className || '');
  if (/conv|thread|item|chat|contact|dialog|room|list/i.test(cls)) score += 10;
  const rect = el.getBoundingClientRect();
  if (isInLeftSidebar(rect)) score += 20;
  if (rect.left < window.innerWidth * 0.35) score += 6;
  if (rect.width > 120 && rect.height > 24) score += 4;
  return score;
}

async function searchAndClick(groupName) {
  const variants = [String(groupName || '').trim(), compactName(groupName)].filter(Boolean);
  const searchEl = findSearchInput();
  if (!searchEl) return false;

  for (const value of variants) {
    searchEl.focus();
    clearAndTypeSearch(searchEl, value);
    await sleep(1800);
    if (await clickGroupInList(groupName) || await clickGroupInList(value)) {
      clearAndTypeSearch(searchEl, '');
      await sleep(300);
      if (await confirmGroupOpened(groupName, 2500)) return true;
    }
  }

  clearAndTypeSearch(searchEl, '');
  return false;
}

function findSearchInput() {
  const all = Array.from(document.querySelectorAll('input, textarea, [contenteditable="true"]')).filter(isVisible);
  return all.find(el => {
    const meta = normalize([el.placeholder, el.getAttribute('aria-label'), el.title].filter(Boolean).join(' '));
    const rect = el.getBoundingClientRect();
    return rect.width > 120 && rect.top < 260 && (meta.includes('tim') || meta.includes('search'));
  }) || all.find(el => {
    const rect = el.getBoundingClientRect();
    return rect.width > 140 && rect.top < 180 && rect.left < window.innerWidth * 0.4;
  }) || null;
}

function clearAndTypeSearch(el, value) {
  if (el.isContentEditable) {
    el.focus();
    document.execCommand('selectAll', false, null);
    document.execCommand('delete', false, null);
    el.textContent = value;
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    return;
  }
  const proto = Object.getPrototypeOf(el);
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function readNodeText(el) {
  return [el.innerText, el.textContent, el.getAttribute?.('title'), el.getAttribute?.('aria-label'), el.getAttribute?.('data-id'), el.getAttribute?.('data-name')]
    .filter(Boolean)
    .join(' ');
}

function compactName(value) {
  return normalize(value).replace(/\s+/g, ' ').trim();
}

function isNameMatch(candidate, target) {
  const a = compactName(candidate);
  const b = compactName(target);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const tokens = b.split(' ').filter(Boolean);
  return tokens.length >= 2 && tokens.every(t => a.includes(t));
}

function clickElement(el) {
  if (!el) return;
  try {
    if (typeof el.click === 'function') el.click();
  } catch (_) {}
  ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach(type => {
    try {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
    } catch (_) {}
  });
}

async function createPollFlow(question, options) {
  const beforeCount = countQuestionOccurrences(question);

  const opened = await openPollComposer();
  if (!opened) return { ok: false, reason: "không mở được form tạo poll" };

  await sleep(900);

  const modal = await waitForPollDialog(10000);
  if (!modal) return { ok: false, reason: "không tìm thấy popup tạo poll" };

  removeExistingPinnedMessageV3()
  await ensurePinToggleEnabled(modal).catch(() => false);
  await fillPollDialog(modal, question, options);
  await sleep(400);

  const created = await clickCreatePollButton(modal);
  if (!created) return { ok: false, reason: "không bấm được nút tạo poll" };

  const modalClosed = await waitForModalToClose(modal, 12000);
  const posted = await waitForNewPollMessage(question, beforeCount, 15000);

  if (!posted) {
    return { ok: false, reason: modalClosed ? "đã bấm tạo poll nhưng poll chưa được gửi lên nhóm" : "đã bấm tạo poll nhưng popup chưa đóng" };
  }

  return { ok: true, version: EXT_VERSION };
}


async function openPollComposer() {
  const footer = findComposerFooterArea();

  const existing = locatePollSurface();
  if (existing) return true;

  // Preferred path from the screenshots: open the group bulletin panel,
  // then click the dedicated "Tạo bình chọn" button in that panel.
  await openGroupBulletinPanel();
  let sidebarPollBtn = findSidebarPollCreateButton();
  if (sidebarPollBtn) {
    clickElement(sidebarPollBtn);
    await sleep(700);
    if (locatePollSurface()) return true;
  }

  // Direct button in footer, if available.
  if (footer) {
    const direct = await clickBestTextTarget(['tao binh chon', 'binh chon', 'tao poll', 'poll'], footer, 1200);
    if (direct) {
      await sleep(700);
      if (locatePollSurface()) return true;
    }
  }

  // Open the three-dots / more menu.
  const moreBtn = findComposerMoreButton(footer) || findComposerTinyButton(footer);
  if (moreBtn) {
    clickElement(moreBtn);
    const menu = await waitForPollEntryMenu(2500);
    if (menu) {
      const clickedMenuItem = await clickBestTextTarget(['tao binh chon'], menu, 1800)
        || await clickBestTextTarget(['tao binh chon'], document, 1200);
      if (clickedMenuItem) {
        await sleep(700);
        if (locatePollSurface()) return true;
      }
    }
  }

  // Retry sidebar route once more after menus settled.
  await openGroupBulletinPanel();
  sidebarPollBtn = findSidebarPollCreateButton();
  if (sidebarPollBtn) {
    clickElement(sidebarPollBtn);
    await sleep(700);
    if (locatePollSurface()) return true;
  }

  // Fallback: if the menu is already open, click inside it.
  const openMenu = findPollEntryMenu();
  if (openMenu) {
    const clicked = await clickBestTextTarget(['tao binh chon'], openMenu, 1500);
    if (clicked) {
      await sleep(700);
      if (locatePollSurface()) return true;
    }
  }

  // Broader fallback on the whole page.
  const broad = await clickBestTextTarget(['tao binh chon', 'binh chon'], document, 1800);
  if (broad) {
    await sleep(700);
    if (locatePollSurface()) return true;
  }

  return Boolean(locatePollSurface());
}




function findPollEntryMenu() {
  const candidates = Array.from(document.querySelectorAll('div, section, article, ul, li'))
    .filter(isVisible)
    .map(el => ({ el, rect: el.getBoundingClientRect(), txt: normalize(readNodeText(el)) }))
    .filter(x => x.rect.width >= 180 && x.rect.height >= 120 && x.rect.bottom > window.innerHeight * 0.6)
    .filter(x => x.txt.includes('tao binh chon') || (x.txt.includes('tao nhac hen') && x.txt.includes('tao ghi chu')))
    .sort((a, b) => scorePollEntryMenu(b) - scorePollEntryMenu(a));
  return candidates[0]?.el || null;
}

function scorePollEntryMenu(item) {
  const rect = item.rect || item.getBoundingClientRect();
  const txt = item.txt || normalize(readNodeText(item.el || item));
  let score = 0;
  if (rect.bottom > window.innerHeight * 0.75) score += 8;
  if (rect.left < window.innerWidth * 0.55) score += 4;
  if (txt.includes('tao binh chon')) score += 20;
  if (txt.includes('tao nhac hen')) score += 6;
  if (txt.includes('tao ghi chu')) score += 6;
  return score;
}

async function waitForPollEntryMenu(timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const menu = findPollEntryMenu();
    if (menu) return menu;
    await sleep(120);
  }
  return null;
}

function getBestClickableTextTarget(labels, root = document) {
  const normalizedLabels = labels.map(normalize);
  const scope = root || document;
  const nodes = Array.from(scope.querySelectorAll('button, [role="button"], li, a, div, span'))
    .filter(isVisible)
    .map(el => ({ el, txt: normalize(readNodeText(el)), rect: el.getBoundingClientRect() }))
    .filter(x => x.txt)
    .filter(x => normalizedLabels.some(label => x.txt === label || x.txt.includes(label)))
    .map(x => ({
      el: closestClickableAncestor(x.el, scope) || x.el,
      txt: x.txt
    }))
    .map(x => ({ el: x.el, txt: normalize(readNodeText(x.el)), rect: x.el.getBoundingClientRect() }))
    .filter(x => isVisible(x.el))
    .sort((a, b) => scoreClickableLabelTarget(b, normalizedLabels) - scoreClickableLabelTarget(a, normalizedLabels));
  return nodes[0]?.el || null;
}

function closestClickableAncestor(el, boundary = document) {
  let current = el;
  while (current && current !== boundary && current !== document.body) {
    if (isProbablyClickable(current)) return current;
    current = current.parentElement;
  }
  return isProbablyClickable(current) ? current : el;
}

function isProbablyClickable(el) {
  if (!el) return false;
  const role = String(el.getAttribute?.('role') || '').toLowerCase();
  const tag = String(el.tagName || '').toLowerCase();
  const cls = String(el.className || '').toLowerCase();
  const rect = el.getBoundingClientRect();
  if (rect.width < 24 || rect.height < 16) return false;
  return tag === 'button' || tag === 'a' || role === 'button' || /item|menu|option|action|click/.test(cls) || typeof el.onclick === 'function';
}

function scoreClickableLabelTarget(item, labels) {
  const txt = item.txt || normalize(readNodeText(item.el));
  const rect = item.rect || item.el.getBoundingClientRect();
  let score = 0;
  for (const label of labels) {
    if (txt === label) score += 100;
    else if (txt.startsWith(label)) score += 60;
    else if (txt.includes(label)) score += 40;
  }
  if (rect.width > 80 && rect.width < 320) score += 8;
  if (rect.height >= 24 && rect.height <= 60) score += 8;
  if (rect.bottom > window.innerHeight * 0.55) score += 4;
  return score;
}

async function clickBestTextTarget(labels, root = document, timeoutMs = 1200) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const target = getBestClickableTextTarget(labels, root);
    if (target) {
      clickElement(target);
      return true;
    }
    await sleep(120);
  }
  return false;
}


async function waitForPollDialog(timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const surface = locatePollSurface();
    if (surface) return surface;
    await sleep(200);
  }
  return null;
}

function locatePollSurface() {
  const titleNode = Array.from(document.querySelectorAll('div, span, h1, h2, h3'))
    .filter(isVisible)
    .find(el => normalize(readNodeText(el)) === 'tao binh chon');
  if (titleNode) {
    let current = titleNode;
    while (current && current !== document.body) {
      const txt = normalize(readNodeText(current));
      const rect = current.getBoundingClientRect();
      if (rect.width >= 420 && rect.height >= 240 && txt.includes('chu de binh chon') && txt.includes('cac lua chon')) {
        return current;
      }
      current = current.parentElement;
    }
  }

  const candidates = Array.from(document.querySelectorAll('dialog, aside, form, section, article, div'))
    .filter(isVisible)
    .map(el => ({ el, score: scorePollSurface(el) }))
    .filter(x => x.score >= 20)
    .sort((a, b) => b.score - a.score);
  return candidates[0]?.el || null;
}

function scorePollSurface(el) {
  const rect = el.getBoundingClientRect();
  if (rect.width < 360 || rect.height < 220) return -999;
  const txt = normalize(readNodeText(el));
  let score = 0;
  if (txt.includes('tao binh chon')) score += 30;
  if (txt.includes('chu de binh chon')) score += 20;
  if (txt.includes('cac lua chon')) score += 20;
  if (txt.includes('them lua chon')) score += 18;
  if (txt.includes('khong thoi han')) score += 6;
  if (txt.includes('ghim len dau tro chuyen')) score += 16;
  if (txt.includes('chon nhieu phuong an')) score += 8;
  if (txt.includes('co the them phuong an')) score += 8;
  if (txt.includes('binh chon an danh')) score += 8;
  if (txt.includes('huy')) score += 4;
  if (txt.includes('tao binh chon')) score += 6;
  if (rect.top > 20 && rect.top < window.innerHeight * 0.35) score += 4;
  if (rect.left > window.innerWidth * 0.15 && rect.right < window.innerWidth * 0.95) score += 4;
  const inputs = Array.from(el.querySelectorAll('textarea, input, [contenteditable="true"], [role="textbox"]')).filter(isVisible);
  score += Math.min(inputs.length * 3, 12);
  return score;
}



async function fillPollDialog(modal, question, options) {
  const questionField = findQuestionFieldStrict(modal);
  if (!questionField) throw new Error('không tìm thấy ô câu hỏi poll');

  await setRichValue(questionField, question);
  await sleep(300);

  let optionFields = await ensureVisibleOptionFields(modal, options.length);
  if (optionFields.length < options.length) {
    throw new Error(`không đủ ô nhập lựa chọn (${optionFields.length}/${options.length})`);
  }

  for (let i = 0; i < options.length; i += 1) {
    await setRichValue(optionFields[i], options[i]);
    await sleep(220);
  }
}



async function discoverOptionSlots(modal, questionField, neededCount) {
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const nodes = Array.from(modal.querySelectorAll('div, section, article, li, label, p, span'))
    .filter(isVisible)
    .filter(el => {
      const r = el.getBoundingClientRect();
      if (r.width < 140 || r.height < 18 || r.height > 90) return false;
      if (qRect && r.top < qRect.bottom - 6) return false;
      const meta = normalize([
        el.innerText,
        el.textContent,
        el.getAttribute?.('aria-label'),
        el.getAttribute?.('data-placeholder'),
        el.getAttribute?.('placeholder'),
        el.className
      ].filter(Boolean).join(' '));
      if (/tao|create|xong|ok|gui|send|them lua chon|add option/.test(meta)) return false;
      return true;
    })
    .sort((a, b) => {
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      if (Math.abs(ar.top - br.top) > 6) return ar.top - br.top;
      return ar.left - br.left;
    });

  const rowAnchors = [];
  for (const node of nodes) {
    const r = node.getBoundingClientRect();
    if (!rowAnchors.some(x => Math.abs(x.getBoundingClientRect().top - r.top) < 8 && Math.abs(x.getBoundingClientRect().left - r.left) < 30)) {
      rowAnchors.push(node);
    }
  }

  const activated = [];
  for (const row of rowAnchors.slice(0, Math.max(neededCount + 3, 6))) {
    let target = normalizeEditableTarget(row, modal);
    if (!target) {
      clickElement(row);
      await sleep(180);
      const active = document.activeElement;
      if (active && modal.contains(active) && isEditableTarget(active)) target = active;
    }
    if (!target) target = normalizeEditableTarget(row.parentElement, modal) || nearestEditable(row, modal);
    if (target && target !== questionField) activated.push(target);
  }

  return dedupeElements(activated);
}

async function ensureOptionTargets(modal, questionField, currentOptions, neededCount) {
  let optionInputs = dedupeElements(currentOptions || []);

  for (let attempt = 0; attempt < 5 && optionInputs.length < neededCount; attempt += 1) {
    const addMore = await clickVisibleText([
      'them lua chon', 'them dap an', 'add option', 'add choice', 'them phuong an', 'them cau tra loi'
    ], 1600, modal);
    if (addMore) await sleep(700);

    optionInputs = dedupeElements([
      ...optionInputs,
      ...collectPollFields(modal).options,
      ...await activateOptionPlaceholders(modal, questionField, neededCount)
    ]);
  }

  if (optionInputs.length < neededCount) {
    optionInputs = dedupeElements([
      ...optionInputs,
      ...await activateOptionPlaceholders(modal, questionField, neededCount + 2),
      ...collectPollFields(modal).options,
      ...fallbackTextboxTargets(modal, questionField)
    ]);
  }

  return dedupeElements(optionInputs).slice(0, neededCount);
}

async function activateOptionPlaceholders(modal, questionField, neededCount) {
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const candidates = Array.from(modal.querySelectorAll('div, section, article, li, label'))
    .filter(isVisible)
    .map(el => ({ el, rect: el.getBoundingClientRect(), txt: normalize(readNodeText(el)) }))
    .filter(item => item.rect.width > 120 && item.rect.height >= 20)
    .filter(item => !qRect || item.rect.top >= qRect.top - 4)
    .filter(item => {
      const t = item.txt;
      if (!t) return false;
      return /lua chon|dap an|option|choice|phuong an|cau tra loi/.test(t)
        || /^(1|2|3|4|5|6)$/.test(t)
        || /lua chon\s*\d+|dap an\s*\d+|option\s*\d+/.test(t);
    })
    .sort((a, b) => {
      if (Math.abs(a.rect.top - b.rect.top) > 6) return a.rect.top - b.rect.top;
      return a.rect.left - b.rect.left;
    });

  const activated = [];
  for (const item of candidates.slice(0, Math.max(neededCount + 2, 6))) {
    const direct = getVisibleInputs(item.el)[0];
    if (direct) {
      activated.push(direct);
      continue;
    }
    clickElement(item.el);
    await sleep(220);
    const active = document.activeElement;
    if (active && modal.contains(active) && isEditableTarget(active)) {
      activated.push(active);
      continue;
    }
    const late = getVisibleInputs(item.el)[0] || nearestEditable(item.el, modal);
    if (late) activated.push(late);
  }
  return dedupeElements(activated);
}

function fallbackTextboxTargets(modal, questionField) {
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const targets = Array.from(modal.querySelectorAll('*'))
    .filter(isVisible)
    .filter(el => el !== questionField)
    .filter(el => {
      const r = el.getBoundingClientRect();
      if (r.width <= 120 || r.height < 18) return false;
      if (qRect && r.top < qRect.top - 4) return false;
      const meta = normalize([
        el.getAttribute?.('aria-label'),
        el.getAttribute?.('data-placeholder'),
        el.getAttribute?.('placeholder'),
        readNodeText(el)
      ].filter(Boolean).join(' '));
      return /lua chon|dap an|option|choice|phuong an|cau tra loi/.test(meta)
        || (el.getAttribute?.('role') === 'textbox')
        || el.isContentEditable;
    });
  return dedupeElements(targets.map(el => normalizeEditableTarget(el, modal)).filter(Boolean));
}

function collectPollFields(modal) {
  const modalRect = modal.getBoundingClientRect();
  const inputs = getVisibleInputs(modal)
    .map(el => ({
      el,
      rect: el.getBoundingClientRect(),
      meta: normalize([
        el.placeholder,
        el.getAttribute('aria-label'),
        el.getAttribute('role'),
        el.getAttribute('data-placeholder'),
        el.name,
        el.id,
        closestText(el)
      ].filter(Boolean).join(' ')),
      text: normalize(getInputText(el))
    }))
    .filter(item => item.rect.width > 60 && item.rect.height >= 16)
    .filter(item => item.rect.left >= modalRect.left - 8 && item.rect.right <= modalRect.right + 8)
    .filter(item => item.rect.top >= modalRect.top - 8 && item.rect.bottom <= modalRect.bottom + 8)
    .sort((a, b) => {
      if (Math.abs(a.rect.top - b.rect.top) > 6) return a.rect.top - b.rect.top;
      return b.rect.width - a.rect.width;
    });

  if (!inputs.length) return { question: null, options: [] };

  const filtered = inputs.filter(item => !/tim|search|gui|send/.test(item.meta));
  const pool = filtered.length ? filtered : inputs;

  let question = pool.find(item => /cau hoi|question|noi dung|binh chon|chu de|tieu de/.test(item.meta))?.el || null;
  if (!question) {
    const ranked = [...pool].sort((a, b) => scoreQuestionField(b, modalRect) - scoreQuestionField(a, modalRect));
    question = ranked[0]?.el || null;
  }

  const qRect = question?.getBoundingClientRect?.() || null;
  let optionItems = pool.filter(item => item.el !== question);

  if (qRect) {
    optionItems = optionItems.filter(item => item.rect.top >= qRect.top - 4);
    const clearlyBelow = optionItems.filter(item => item.rect.top >= qRect.bottom - 4);
    if (clearlyBelow.length) optionItems = clearlyBelow;
  }

  optionItems = optionItems
    .filter(item => !/tim|search|gui|send|tao binh chon|create/.test(item.meta))
    .sort((a, b) => {
      if (Math.abs(a.rect.top - b.rect.top) > 6) return a.rect.top - b.rect.top;
      return a.rect.left - b.rect.left;
    });

  let options = dedupeElements(optionItems.map(item => item.el));

  if (options.length < 2) {
    options = dedupeElements([
      ...options,
      ...fallbackTextboxTargets(modal, question),
      ...findOptionTargetsByRows(modal, question)
    ]);
  }

  return { question, options: dedupeElements(options.filter(el => el && el !== question)) };
}

function findOptionTargetsByRows(modal, questionField) {
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const rows = Array.from(modal.querySelectorAll('div, section, article, li, label'))
    .filter(isVisible)
    .filter(el => {
      const r = el.getBoundingClientRect();
      if (r.width <= 120 || r.height < 20) return false;
      if (qRect && r.top < qRect.top - 4) return false;
      const txt = normalize(readNodeText(el));
      return /lua chon|dap an|option|choice|phuong an|cau tra loi/.test(txt);
    })
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return dedupeElements(rows.map(row => normalizeEditableTarget(row, modal)).filter(Boolean));
}

function findOptionTargetsByPlaceholder(modal, questionField) {
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const hits = getVisibleInputs(modal).filter(el => {
    if (el === questionField) return false;
    const rect = el.getBoundingClientRect();
    if (qRect && rect.top < qRect.bottom - 4) return false;
    const meta = normalize([
      el.placeholder,
      el.getAttribute('aria-label'),
      el.getAttribute('data-placeholder'),
      closestText(el)
    ].filter(Boolean).join(' '));
    return meta.includes('lua chon') || /lua chon\s*\d+/.test(meta);
  }).sort((a,b)=>a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return dedupeElements(hits);
}

async function openGroupBulletinPanel() {
  const existing = findSidebarPollCreateButton();
  if (existing) return true;
  const opened = await clickBestTextTarget(['ghi chu, ghim, binh chon'], document, 1600)
    || await clickBestTextTarget(['bang tin nhom'], document, 1200);
  if (opened) await sleep(700);
  return Boolean(findSidebarPollCreateButton());
}

function findSidebarPollCreateButton() {
  const panel = Array.from(document.querySelectorAll('aside, section, div'))
    .filter(isVisible)
    .find(el => {
      const rect = el.getBoundingClientRect();
      const txt = normalize(readNodeText(el));
      return rect.left > window.innerWidth * 0.68 && rect.width > 220 && txt.includes('bang tin nhom') && txt.includes('tao binh chon');
    });
  if (!panel) return null;
  return getBestClickableTextTarget(['tao binh chon'], panel) || null;
}
function scoreQuestionField(item, modalRect) {
  let score = 0;
  if (item.rect.top < modalRect.top + Math.max(110, modalRect.height * 0.38)) score += 10;
  if (item.rect.width > modalRect.width * 0.45) score += 6;
  if (item.rect.height >= 28) score += 3;
  if (/cau hoi|question|noi dung|binh chon|chu de|tieu de/.test(item.meta)) score += 18;
  if (/lua chon|dap an|option|choice|phuong an/.test(item.meta)) score -= 8;
  return score;
}



function findComposerFooterArea() {
  const composer = findMessageInput();
  return composer?.closest('footer, form, section, div') || null;
}

function findComposerMoreButton(root = document) {
  const buttons = Array.from((root || document).querySelectorAll('button, [role="button"], div, span, a'))
    .filter(isVisible)
    .filter(el => {
      const rect = el.getBoundingClientRect();
      const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
      return rect.bottom > window.innerHeight * 0.8 && rect.width >= 16 && rect.width <= 60 && rect.height >= 16 && rect.height <= 60
        && (txt.includes('them') || txt.includes('more') || txt.includes('mo rong') || txt.includes('tuy chon') || txt.includes('dinh kem') || txt === '');
    })
    .sort((a,b)=>a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  return buttons[buttons.length - 1] || null;
}

function findComposerTinyButton(root = document) {
  const buttons = Array.from((root || document).querySelectorAll('button, [role="button"], div, span, a'))
    .filter(isVisible)
    .filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.bottom > window.innerHeight * 0.8 && rect.width >= 16 && rect.width <= 40 && rect.height >= 16 && rect.height <= 40;
    })
    .sort((a,b)=>a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  return buttons[buttons.length - 1] || null;
}

function findQuestionFieldStrict(modal) {
  const all = getVisibleInputs(modal);
  const strict = all.find(el => {
    const meta = normalize([el.placeholder, el.getAttribute('aria-label'), el.getAttribute('data-placeholder'), closestText(el)].filter(Boolean).join(' '));
    return meta.includes('dat cau hoi binh chon') || meta.includes('chu de binh chon') || meta.includes('cau hoi binh chon');
  });
  if (strict) return strict;

  const labelNode = Array.from(modal.querySelectorAll('div, span, label, p')).filter(isVisible)
    .find(el => normalize(readNodeText(el)).includes('chu de binh chon'));
  if (labelNode) {
    const nearby = nearestEditable(labelNode, modal);
    if (nearby) return nearby;
  }

  return all.sort((a,b)=>a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0] || null;
}

async function ensureVisibleOptionFields(modal, neededCount) {
  let fields = getStrictOptionFields(modal);
  for (let i = fields.length; i < neededCount; i += 1) {
    const addBtn = await clickVisibleText(['them lua chon', 'add option'], 1500, modal);
    if (!addBtn) break;
    await sleep(350);
    fields = getStrictOptionFields(modal);
  }

  if (fields.length < neededCount) {
    const questionField = findQuestionFieldStrict(modal);
    fields = dedupeElements([
      ...fields,
      ...collectPollFields(modal).options,
      ...fallbackTextboxTargets(modal, questionField),
      ...findOptionTargetsByPlaceholder(modal, questionField)
    ]);
  }

  return fields.slice(0, neededCount);
}

function getStrictOptionFields(modal) {
  const all = getVisibleInputs(modal);
  const questionField = findQuestionFieldStrict(modal);
  const qRect = questionField?.getBoundingClientRect?.() || null;
  const fields = all.filter(el => {
    if (el === questionField) return false;
    const meta = normalize([el.placeholder, el.getAttribute('aria-label'), el.getAttribute('data-placeholder'), closestText(el)].filter(Boolean).join(' '));
    const rect = el.getBoundingClientRect();
    if (qRect && rect.top < qRect.bottom - 4) return false;
    return meta.includes('lua chon') || /lua chon\s*\d+/.test(meta) || (rect.width > 250 && rect.height >= 28 && qRect && rect.top > qRect.bottom + 10);
  }).sort((a,b)=>a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return dedupeElements(fields);
}

async function ensurePinToggleEnabled(modal) {
  const toggleLabel = Array.from(modal.querySelectorAll('div, section, label, span, p'))
    .filter(isVisible)
    .find(el => normalize(readNodeText(el)).includes('ghim len dau tro chuyen'));
  if (!toggleLabel) return false;
  const labelRect = toggleLabel.getBoundingClientRect();
  const candidates = Array.from(modal.querySelectorAll('input, button, [role="switch"], [role="checkbox"], div, span'))
    .filter(isVisible)
    .filter(el => {
      if (el === toggleLabel) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width < 18 || rect.width > 90 || rect.height < 14 || rect.height > 42) return false;
      return Math.abs(rect.top - labelRect.top) < 40 && rect.left > labelRect.right - 20;
    })
    .sort((a,b)=>a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  const switchNode = candidates[candidates.length - 1];
  if (!switchNode) return false;
  if (!isToggleOn(switchNode)) {
    clickElement(switchNode);
    await sleep(250);
  }
  return true;
}

function isToggleOn(el) {
  const aria = String(el.getAttribute('aria-checked') || '').toLowerCase();
  if (aria) return aria === 'true';
  const cls = String(el.className || '').toLowerCase();
  return cls.includes('checked') || cls.includes('active') || cls.includes('on');
}

function countQuestionOccurrences(question) {
  const target = normalize(question);
  return Array.from(document.querySelectorAll('div, span, p, li, article, section'))
    .filter(isVisible)
    .filter(el => normalize(el.innerText || '').includes(target)).length;
}

async function waitForModalToClose(modal, timeoutMs) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (!modal.isConnected || !isVisible(modal)) return true;
    await sleep(250);
  }
  return false;
}

async function waitForNewPollMessage(question, beforeCount, timeoutMs) {
  const target = normalize(question);
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const nowCount = countQuestionOccurrences(question);
    if (nowCount > beforeCount) return true;
    const pollNodes = Array.from(document.querySelectorAll('div, article, li, section'))
      .filter(isVisible)
      .filter(el => {
        const txt = normalize(el.innerText || '');
        return txt.includes(target) && (txt.includes('co choi') || txt.includes('khong choi') || txt.includes('chua chac'));
      });
    if (pollNodes.length) return true;
    await sleep(400);
  }
  return false;
}

async function setRichValue(el, value) {
  const target = normalizeEditableTarget(el);
  if (!target) throw new Error('không tìm thấy ô nhập để điền dữ liệu');

  target.focus();
  clickElement(target);
  await sleep(60);

  if (target.isContentEditable || target.getAttribute('role') === 'textbox') {
    selectAllInside(target);
    try { document.execCommand('delete', false, null); } catch (_) {}
    target.innerHTML = '';
    target.textContent = value;
    target.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: value }));
    target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  const proto = Object.getPrototypeOf(target);
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (setter) setter.call(target, value);
  else target.value = value;
  target.dispatchEvent(new Event('input', { bubbles: true }));
  target.dispatchEvent(new Event('change', { bubbles: true }));
}

function normalizeEditableTarget(el, root = document) {
  if (!el) return null;
  if (isEditableTarget(el)) return el;
  const direct = getVisibleInputs(el)[0];
  if (direct) return direct;
  const nested = nearestEditable(el, root);
  if (nested) return nested;
  return null;
}

function nearestEditable(el, root = document) {
  const baseRect = el.getBoundingClientRect();
  const candidates = getVisibleInputs(root)
    .filter(isEditableTarget)
    .map(node => ({ node, rect: node.getBoundingClientRect() }))
    .filter(item => Math.abs(item.rect.top - baseRect.top) < 80 || Math.abs(item.rect.left - baseRect.left) < 120)
    .sort((a, b) => {
      const da = Math.abs(a.rect.top - baseRect.top) + Math.abs(a.rect.left - baseRect.left);
      const db = Math.abs(b.rect.top - baseRect.top) + Math.abs(b.rect.left - baseRect.left);
      return da - db;
    });
  return candidates[0]?.node || null;
}

function isEditableTarget(el) {
  if (!el) return false;
  const tag = (el.tagName || '').toLowerCase();
  if (tag === 'textarea') return true;
  if (tag === 'input') {
    const type = String(el.getAttribute('type') || 'text').toLowerCase();
    return !['checkbox', 'radio', 'hidden', 'file', 'submit', 'button'].includes(type);
  }
  return el.isContentEditable || el.getAttribute('role') === 'textbox' || el.matches?.('[data-lexical-editor="true"], .ql-editor, [contenteditable="plaintext-only"]');
}
function selectAllInside(el) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

async function clickCreatePollButton(modal) {
  const buttons = Array.from(modal.querySelectorAll('button, [role="button"], div, span')).filter(isVisible);
  const hit = buttons
    .map(el => ({ el, txt: normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' ')), rect: el.getBoundingClientRect() }))
    .filter(item => item.txt === 'tao binh chon' || item.txt.includes('tao binh chon') || item.txt.includes('create poll'))
    .sort((a,b)=> (b.rect.top - a.rect.top) || (b.rect.left - a.rect.left))[0];
  if (hit) {
    const style = window.getComputedStyle(hit.el);
    const disabled = hit.el.disabled || hit.el.getAttribute('aria-disabled') === 'true' || style.pointerEvents === 'none';
    if (!disabled) {
      clickElement(hit.el);
      await sleep(500);
      return true;
    }
  }
  return false;
}

function removeExistingPinnedMessageV2() {
  document.querySelector("#messageView .list-chat-box-banner .fa-More_24_Line")?.click();
  document.querySelector(".zmenu-body [data-translate-inner='STR_UNPIN_MSG']")?.click();
  document.querySelector(".zmenu-body [data-translate-inner='STR_UNPIN_MSG']")?.click();
  document.querySelector(".zl-modal__container .zl-modal__footer .z--btn--v2.btn-danger")?.click();

}

function removeExistingPinnedMessageV3() {
  // case have more than 1 gim messages
  document.querySelector("#messageView .list-chat-box-banner [data-translate-inner='STR_SHOW_MORE_PIN_BUTTON_TITLE']")?.click();

  const item = [...document.querySelectorAll('.chat-group-topic__item')]
      .find(el => el.querySelector('.content-title')?.textContent.trim() === 'Bình chọn');
  item?.querySelector('[icon="More_24_Line"]')?.click();

  document.querySelector(".zmenu-body [data-translate-inner='STR_UNPIN_MSG']")?.click();
  document.querySelector(".zl-modal__container .zl-modal__footer .z--btn--v2.btn-danger")?.click();

}

async function removeExistingPinnedMessage() {
  const pinnedBar = Array.from(document.querySelectorAll('div, section, header, aside'))
    .filter(isVisible)
    .find(el => {
      const txt = normalize(el.innerText || '');
      const rect = el.getBoundingClientRect();
      return rect.top >= 0 && rect.top < 240 && rect.height > 24 && (txt.includes('ghim') || txt.includes('pinned'));
    });

  if (!pinnedBar) return false;

  dispatchHover(pinnedBar);
  await sleep(300);

  if (await clickVisibleText(['bo ghim tin nhan', 'bo ghim', 'huy ghim', 'unpin message', 'unpin'], 1500)) {
    await sleep(500);
    await clickVisibleText(['xac nhan', 'dong y', 'ok'], 1200);
    return true;
  }

  const clickedMenu = await clickWithin(pinnedBar, ['button', '[role="button"]', 'div', 'span', 'svg'], (el) => {
    const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && (txt.includes('more') || txt.includes('menu') || txt.includes('tuy chon') || rect.width < 42);
  });

  if (clickedMenu) {
    await sleep(400);
    if (await clickVisibleText(['bo ghim tin nhan', 'bo ghim', 'huy ghim', 'unpin message', 'unpin'], 2000)) {
      await sleep(500);
      await clickVisibleText(['xac nhan', 'dong y', 'ok'], 1200);
      return true;
    }
  }

  return false;
}

async function pinLatestPoll(question) {
  const pollNode = await waitForPollMessage(question, 12000);
  if (!pollNode) return false;

  const messageNode = findNearestMessageContainer(pollNode) || pollNode;
  messageNode.scrollIntoView({ block: 'center' });
  dispatchHover(messageNode);
  await sleep(500);

  if (await clickWithinNearestMessage(messageNode, ['ghim tin nhan', 'ghim', 'pin message', 'pin'])) {
    await sleep(500);
    await clickVisibleText(['xac nhan', 'dong y', 'ok'], 1200);
    return true;
  }

  const openedMenu = await clickWithin(messageNode, ['button', '[role="button"]', 'div', 'span', 'svg'], (el) => {
    const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && (txt.includes('more') || txt.includes('menu') || txt.includes('tuy chon') || rect.width < 42);
  });

  if (!openedMenu) return false;
  await sleep(500);

  const pinned = await clickVisibleText(['ghim tin nhan', 'ghim', 'pin message', 'pin'], 2500);
  if (pinned) {
    await sleep(500);
    await clickVisibleText(['xac nhan', 'dong y', 'ok'], 1200);
  }
  return pinned;
}

async function waitForPollMessage(question, timeoutMs) {
  const target = normalize(question);
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const candidates = Array.from(document.querySelectorAll('div, article, li, section'))
      .filter(isVisible)
      .filter(el => {
        const txt = normalize(el.innerText || '');
        const rect = el.getBoundingClientRect();
        return rect.height > 28 && rect.top < window.innerHeight && rect.bottom > 0 && txt.includes(target);
      })
      .sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top);
    if (candidates.length) return candidates[0];
    await sleep(400);
  }
  return null;
}

async function clickSendMessage() {
  const input = findMessageInput();
  if (!input) return false;

  if (await clickSendButton()) {
    await sleep(500);
    return true;
  }
  triggerEnterSend(input);
}

async function pasteAndSend(message) {
  const input = findMessageInput();
  if (!input) return false;

  setComposerValue(input, message);
  await sleep(350);

  if (!composerHasText(input, message)) {
    setComposerValue(input, message);
    await sleep(250);
  }

  if (!composerHasAnyText(input)) return false;

  if (await clickSendButton()) {
    await sleep(500);
    return true;
  }

  triggerEnterSend(input);
  await sleep(500);

  return !composerHasText(input, message);
}

function setComposerValue(input, message) {
  input.focus();

  if (input.isContentEditable) {
    input.innerHTML = '';
    const lines = String(message).split('\n');
    lines.forEach((line, index) => {
      input.appendChild(document.createTextNode(line));
      if (index < lines.length - 1) input.appendChild(document.createElement('br'));
    });
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: message }));
    return;
  }

  setInputValue(input, message);
}

function triggerEnterSend(input) {
  input.focus();
  const ev = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true };
  input.dispatchEvent(new KeyboardEvent('keydown', ev));
  input.dispatchEvent(new KeyboardEvent('keypress', ev));
  input.dispatchEvent(new KeyboardEvent('keyup', { ...ev, cancelable: false }));
}

function composerHasAnyText(input) {
  return normalize(getInputText(input)).length > 0;
}

function composerHasText(input, expected) {
  const current = normalize(getInputText(input));
  const exp = normalize(expected).slice(0, 20);
  return Boolean(current && exp && current.includes(exp));
}

async function clickSendButton() {
  const composer = findMessageInput();
  const root = composer?.closest('form, footer, section, div') || document;
  const buttons = Array.from(root.querySelectorAll('button, [role="button"], div, span')).filter(isVisible);

  const sendButton = buttons.find(el => {
    const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
    const rect = el.getBoundingClientRect();
    return txt.includes('gui') || txt.includes('send') || (rect.width >= 20 && rect.width <= 60 && rect.height >= 20 && rect.height <= 60 && rect.right > window.innerWidth * 0.6 && rect.bottom > window.innerHeight * 0.6);
  });

  if (!sendButton) return false;
  sendButton.click();
  return true;
}

function findMessageInput() {
  const all = Array.from(document.querySelectorAll('[contenteditable="true"], textarea, input[type="text"]')).filter(isVisible);
  const candidates = all.filter(el => {
    const rect = el.getBoundingClientRect();
    const meta = normalize([el.placeholder, el.getAttribute('aria-label')].filter(Boolean).join(' '));
    return rect.width > 180 && rect.top > window.innerHeight * 0.35 && !meta.includes('tim');
  });

  if (!candidates.length) return null;
  return candidates.sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top)[0];
}

function getInputText(el) {
  if (!el) return '';
  if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return el.value || '';
  return el.innerText || el.textContent || el.getAttribute('data-placeholder') || '';
}

function setInputValue(el, value) {
  el.focus();

  if (el.isContentEditable) {
    el.innerHTML = '';
    el.textContent = value;
    el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: value }));
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }

  const proto = Object.getPrototypeOf(el);
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function getVisibleInputs(root = document) {
  return Array.from(root.querySelectorAll('input, textarea, [contenteditable="true"], [role="textbox"], [data-lexical-editor="true"], .ql-editor'))
    .filter(isVisible)
    .filter(el => {
      const tag = (el.tagName || '').toLowerCase();
      if (tag === 'input') {
        const type = String(el.getAttribute('type') || 'text').toLowerCase();
        if (['checkbox', 'radio', 'hidden', 'file', 'submit', 'button'].includes(type)) return false;
      }
      return true;
    });
}

async function clickVisibleText(labels, timeoutMs = 1500, root = document) {
  const patterns = labels.map(normalize);
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const clickables = Array.from(root.querySelectorAll('button, [role="button"], div, span, a, li')).filter(isVisible);
    const hit = clickables.find(el => {
      const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
      return patterns.some(p => txt === p || txt.includes(p));
    });
    if (hit) {
      hit.click();
      return true;
    }
    await sleep(220);
  }
  return false;
}

async function clickWithin(root, selectors, predicate) {
  if (!root) return false;
  for (const selector of selectors) {
    const nodes = Array.from(root.querySelectorAll(selector)).filter(isVisible);
    const hit = nodes.find(predicate);
    if (hit) {
      hit.click();
      return true;
    }
  }
  return false;
}

async function clickWithinNearestMessage(root, labels) {
  const patterns = labels.map(normalize);
  const nodes = Array.from(root.querySelectorAll('button, [role="button"], div, span, a')).filter(isVisible);
  const hit = nodes.find(el => {
    const txt = normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' '));
    return patterns.some(p => txt === p || txt.includes(p));
  });
  if (!hit) return false;
  hit.click();
  return true;
}

function findNearestMessageContainer(node) {
  let current = node;
  while (current && current !== document.body) {
    const rect = current.getBoundingClientRect();
    if (rect.width > 220 && rect.height > 28) return current;
    current = current.parentElement;
  }
  return null;
}

function dispatchHover(el) {
  ['mouseover', 'mouseenter', 'mousemove'].forEach(type => {
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
  });
}

function closestText(el) {
  return el.closest('label, div, section, form')?.innerText || '';
}

function isVisible(el) {
  if (!el) return false;
  const style = window.getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
}

function dedupeElements(elements) {
  const seen = new Set();
  const out = [];
  for (const el of elements || []) {
    if (!el || seen.has(el)) continue;
    seen.add(el);
    out.push(el);
  }
  return out;
}

function normalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function showStatus(message, type = 'info') {
  if (!String(message || '').includes(`[v${EXT_VERSION}]`)) {
    message = `[v${EXT_VERSION}] ` + message;
  }
  const id = '__cl_poll_status__';
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.style.cssText = [
      'position:fixed', 'top:12px', 'right:12px', 'z-index:999999',
      'background:#111827', 'color:white', 'padding:10px 14px', 'border-radius:10px',
      'font:13px/1.4 Arial,sans-serif', 'box-shadow:0 8px 24px rgba(0,0,0,.25)',
      'max-width:360px'
    ].join(';');
    document.body.appendChild(el);
  }
  if (type === 'error') el.style.background = '#b91c1c';
  else if (type === 'success') el.style.background = '#065f46';
  else el.style.background = '#111827';
  el.textContent = message;
}



// ============================================================
// v1.0.6 exact poll flow overrides
// ============================================================

function stepStatus(step, detail) {
  const msg = detail ? `ℹ️ [v${EXT_VERSION}] ${step}: ${detail}` : `ℹ️ [v${EXT_VERSION}] ${step}`;
  console.log(`${LOG_PREFIX} ${step}${detail ? ' - ' + detail : ''}`);
  showStatus(msg);
}

function isInsideRect(rect, outer) {
  return rect.left >= outer.left - 8 && rect.right <= outer.right + 8 && rect.top >= outer.top - 8 && rect.bottom <= outer.bottom + 8;
}

function getDialogText(el) {
  return normalize(readNodeText(el)).replace(/\s+/g, ' ').trim();
}

function locatePollSurface() {
  const all = Array.from(document.querySelectorAll('div, section, article, form, dialog, aside'))
    .filter(isVisible)
    .map(el => {
      const rect = el.getBoundingClientRect();
      const txt = getDialogText(el);
      let score = 0;
      if (rect.width >= 360 && rect.width <= 900) score += 8;
      if (rect.height >= 260 && rect.height <= 760) score += 8;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.abs(cx - window.innerWidth / 2);
      const dy = Math.abs(cy - window.innerHeight / 2);
      if (dx < window.innerWidth * 0.25) score += 6;
      if (dy < window.innerHeight * 0.25) score += 6;
      if (txt.includes('tao binh chon')) score += 30;
      if (txt.includes('chu de binh chon')) score += 18;
      if (txt.includes('cac lua chon')) score += 18;
      if (txt.includes('them lua chon')) score += 12;
      if (txt.includes('huy')) score += 4;
      const visibleInputs = Array.from(el.querySelectorAll('input, textarea, [contenteditable="true"], [role="textbox"]')).filter(isVisible);
      score += Math.min(visibleInputs.length * 3, 18);
      return {el, rect, txt, score};
    })
    .filter(x => x.score >= 45)
    .sort((a,b) => b.score - a.score);
  return all[0]?.el || null;
}

async function waitForPollDialog(timeoutMs = 12000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const modal = locatePollSurface();
    if (modal) return modal;
    await sleep(150);
  }
  return null;
}

function getModalEditableInputs(modal) {
  const outer = modal.getBoundingClientRect();
  return Array.from(document.querySelectorAll('input, textarea, [contenteditable="true"], [role="textbox"], [data-lexical-editor="true"], .ql-editor'))
    .filter(isVisible)
    .filter(el => {
      const tag = (el.tagName || '').toLowerCase();
      if (tag === 'input') {
        const type = String(el.getAttribute('type') || 'text').toLowerCase();
        if (['checkbox','radio','hidden','file','submit','button'].includes(type)) return false;
      }
      return isInsideRect(el.getBoundingClientRect(), outer);
    });
}

function findPollQuestionFieldExact(modal) {
  const fields = getModalEditableInputs(modal).map(el => {
    const rect = el.getBoundingClientRect();
    const meta = normalize([
      el.placeholder,
      el.getAttribute('aria-label'),
      el.getAttribute('data-placeholder'),
      closestText(el)
    ].filter(Boolean).join(' '));
    let score = 0;
    if (meta.includes('dat cau hoi binh chon')) score += 80;
    if (meta.includes('cau hoi binh chon')) score += 50;
    if (meta.includes('chu de binh chon')) score += 40;
    if (rect.height >= 60) score += 20;
    if (rect.width >= modal.getBoundingClientRect().width * 0.45) score += 10;
    if (rect.top < modal.getBoundingClientRect().top + modal.getBoundingClientRect().height * 0.45) score += 10;
    if (meta.includes('lua chon')) score -= 60;
    return {el, rect, meta, score};
  }).sort((a,b)=>b.score-a.score);
  return fields[0]?.el || null;
}

function findPollOptionFieldsExact(modal, questionField = null) {
  const fields = getModalEditableInputs(modal);
  const outer = modal.getBoundingClientRect();
  const qField = questionField || findPollQuestionFieldExact(modal);
  const qRect = qField?.getBoundingClientRect?.() || null;
  const hits = fields
    .filter(el => el !== qField)
    .map(el => {
      const rect = el.getBoundingClientRect();
      const meta = normalize([
        el.placeholder,
        el.getAttribute('aria-label'),
        el.getAttribute('data-placeholder'),
        closestText(el),
        readNodeText(el)
      ].filter(Boolean).join(' '));
      let score = 0;
      if (/lua chon\s*\d+/.test(meta)) score += 100;
      if (meta.includes('lua chon')) score += 60;
      if (qRect && rect.top >= qRect.bottom - 4) score += 20;
      if (qRect && rect.top > qRect.top) score += 10;
      if (rect.width >= outer.width * 0.45) score += 8;
      if (rect.height >= 24) score += 6;
      if (meta.includes('dat cau hoi')) score -= 120;
      if (meta.includes('khong thoi han')) score -= 80;
      return {el, rect, meta, score};
    })
    .filter(x => x.score > 10)
    .sort((a,b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (Math.abs(a.rect.top - b.rect.top) > 4) return a.rect.top - b.rect.top;
      return a.rect.left - b.rect.left;
    });

  const out = [];
  for (const item of hits) {
    if (!out.some(el => el === item.el || Math.abs(el.getBoundingClientRect().top - item.rect.top) < 4 && Math.abs(el.getBoundingClientRect().left - item.rect.left) < 4)) {
      out.push(item.el);
    }
  }
  return out;
}

async function ensureAdvancedVisible(modal) {
  let txt = getDialogText(modal);
  if (txt.includes('ghim len dau tro chuyen')) return true;
  const rect = modal.getBoundingClientRect();
  const gear = Array.from(modal.querySelectorAll('button, [role="button"], div, span'))
    .filter(isVisible)
    .map(el => ({el, r: el.getBoundingClientRect(), txt: normalize([el.innerText, el.title, el.getAttribute('aria-label'), el.className].filter(Boolean).join(' '))}))
    .filter(x => x.r.width >= 18 && x.r.width <= 64 && x.r.height >= 18 && x.r.height <= 64)
    .filter(x => x.r.left < rect.left + rect.width * 0.35 && x.r.bottom > rect.bottom - 90)
    .sort((a,b) => (a.r.left - b.r.left) || (b.r.width - a.r.width));
  const target = gear[0]?.el;
  if (target) {
    clickElement(target);
    await sleep(450);
  }
  txt = getDialogText(modal);
  return txt.includes('ghim len dau tro chuyen');
}

async function ensurePinToggleEnabled(modal) {
  await ensureAdvancedVisible(modal);
  const label = Array.from(modal.querySelectorAll('div, span, label, p'))
    .filter(isVisible)
    .find(el => normalize(readNodeText(el)).includes('ghim len dau tro chuyen'));
  if (!label) return false;
  const labelRect = label.getBoundingClientRect();
  const candidates = Array.from(modal.querySelectorAll('input, button, [role="switch"], [role="checkbox"], div, span'))
    .filter(isVisible)
    .map(el => ({el, rect: el.getBoundingClientRect()}))
    .filter(x => x.el !== label)
    .filter(x => x.rect.width >= 24 && x.rect.width <= 90 && x.rect.height >= 16 && x.rect.height <= 42)
    .filter(x => Math.abs(x.rect.top - labelRect.top) < 28 && x.rect.left > labelRect.right - 10)
    .sort((a,b)=>b.rect.left - a.rect.left);
  const toggle = candidates[0]?.el;
  if (!toggle) return false;
  if (!isToggleOn(toggle)) {
    clickElement(toggle);
    await sleep(250);
  }
  return true;
}

async function ensureEnoughOptionFieldsExact(modal, neededCount, questionField) {
  let optionFields = findPollOptionFieldsExact(modal, questionField);
  for (let attempt = optionFields.length; attempt < neededCount; attempt += 1) {
    const added = await clickVisibleText(['them lua chon'], 1800, modal);
    if (!added) break;
    await sleep(500);
    optionFields = findPollOptionFieldsExact(modal, questionField);
  }
  return optionFields.slice(0, neededCount);
}

async function fillPollDialog(modal, question, options) {
  stepStatus('step 3', 'điền nội dung poll');
  // const questionField = findPollQuestionFieldExact(modal);
  // if (!questionField) throw new Error('không tìm thấy ô câu hỏi poll 123');

  // await setRichValue(questionField, question);
  await sleep(1000);
  fillPollFields();
  await sleep(1000);

  // let optionFields = await ensureEnoughOptionFieldsExact(modal, options.length, questionField);
  // if (optionFields.length < options.length) {
  //   console.log(`${LOG_PREFIX} option field debug`, optionFields.length, options.length, optionFields.map(el => ({ph: el.placeholder, text: readNodeText(el), rect: el.getBoundingClientRect()})));
  //   throw new Error(`không đủ ô nhập lựa chọn (${optionFields.length}/${options.length})`);
  // }
  //
  // for (let i = 0; i < options.length; i += 1) {
  //   await setRichValue(optionFields[i], options[i]);
  //   await sleep(200);
  // }
  //
  // await ensurePinToggleEnabled(modal).catch(() => false);
}



function fillPollFields() {

  console.log(document.getSelection())
  let el0 = document.querySelector("#zl-modal__dialog-body #input_line_0");
  el0.textContent = "🏸Vote chơi sáng mai(" + getTomorrowDayName() + "-" + getTomorrowDate() + "),lúc 5:30-7:30";
  el0.dispatchEvent(new Event('input', { bubbles: true }));

  let el1 = document.querySelector('#zl-modal__dialog-body .zl-input[placeholder="Lựa chọn 1"]');
  el1.value = "Lên sân 🏸";
  el1.dispatchEvent(new Event('input', { bubbles: true }));

  let el2 = document.querySelector('#zl-modal__dialog-body .zl-input[placeholder="Lựa chọn 2"]');
  el2.value = "Ở nhà ngủ 🏠😴";
  el2.dispatchEvent(new Event('input', { bubbles: true }));

  document.querySelector(".zl-modal__footer .fa-tab-setting").click();
  sleep(100);
  document.querySelector("#zl-modal__dialog-body .setting-poll-v3 .z-toggle").click();

  // time
  document.querySelector("#zl-modal__dialog-body .cal-preview-v3").click();
  sleep(100);

  let dateInput = document.querySelector(".popover-v3 .cal-footer-input[placeholder='DD/MM/YYYY']");
  dateInput.value = getCurrentDate();
  dateInput.dispatchEvent(new Event('input', { bubbles: true }));
  dateInput.dispatchEvent(new Event("input", { bubbles: true }));
  dateInput.dispatchEvent(new Event("change", { bubbles: true }));
  dateInput.blur();

  let timeInput = document.querySelector(".popover-v3 .cal-footer-input[placeholder='hh:mm']");
  timeInput.focus();
  timeInput.value = "22:45";
  timeInput.dispatchEvent(new Event("input", { bubbles: true }));
  timeInput.dispatchEvent(new Event("change", { bubbles: true }));
  timeInput.blur();

  document.querySelector(".popover-v3 .clear__time__confirm-btn")?.click();

  // submit form
  document.querySelector('[data-id="btn_CreatePoll_Create"]')?.click();

  // override exist gim message

  // const questionEl = await waitForElement('#input_line_0');
  // const option1El = await waitForElement('.zl-input[placeholder="Lựa chọn 1"]');
  // const option2El = await waitForElement('.zl-input[placeholder="Lựa chọn 2"]');
  //
  // setNativeValue(questionEl, '🏸 Hôm nay ai chơi cầu lông?');
  // setNativeValue(option1El, 'Có chơi');
  // setNativeValue(option2El, 'Không chơi');
}

function getCurrentDate() {
  const now = new Date();

  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0'); // tháng bắt đầu từ 0
  const year = now.getFullYear();

  return `${day}/${month}`;
}

function getTomorrowDate() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const day = String(tomorrow.getDate()).padStart(2, '0');
  const month = String(tomorrow.getMonth() + 1).padStart(2, '0'); // tháng bắt đầu từ 0
  const year = tomorrow.getFullYear();

  return `${day}/${month}`;
}

function getTomorrowDayName() {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const days = [
    "CN",
    "T2",
    "T3",
    "T4",
    "T5",
    "T6",
    "T7"
  ];
  return days[tomorrow.getDay()];
}


function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const timer = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) {
        clearInterval(timer);
        resolve(el);
        return;
      }

      if (Date.now() - start > timeout) {
        clearInterval(timer);
        reject(new Error(`Không tìm thấy element: ${selector}`));
      }
    }, 100);
  });
}

function setNativeValue(el, value) {
  if (!el) throw new Error('Element không tồn tại');

  el.focus();

  const proto = Object.getPrototypeOf(el);
  const valueSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

  if (valueSetter) {
    valueSetter.call(el, value);
  } else {
    el.value = value;
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'End' }));
}

async function clickCreatePollButton(modal) {
  const started = Date.now();
  while (Date.now() - started < 5000) {
    const buttons = Array.from(modal.querySelectorAll('button, [role="button"], div, span'))
      .filter(isVisible)
      .map(el => ({el, txt: normalize([el.innerText, el.title, el.getAttribute('aria-label')].filter(Boolean).join(' ')), rect: el.getBoundingClientRect()}))
      .filter(x => x.txt === 'tao binh chon' || x.txt.includes('tao binh chon'))
      .sort((a,b) => {
        if (Math.abs(a.rect.bottom - b.rect.bottom) > 4) return b.rect.bottom - a.rect.bottom;
        return b.rect.left - a.rect.left;
      });
    const btn = buttons[0]?.el;
    if (btn) {
      const style = window.getComputedStyle(btn);
      const disabled = btn.disabled || btn.getAttribute('aria-disabled') === 'true' || style.pointerEvents === 'none' || style.opacity === '0.5';
      if (!disabled) {
        clickElement(btn);
        await sleep(500);
        return true;
      }
    }
    await sleep(150);
  }
  return false;
}

async function createPollFlow(question, options) {
  stepStatus('step 1', 'mở form tạo bình chọn');
  const beforeCount = countQuestionOccurrences(question);

  // const opened = await openPollComposer();
  // if (!opened) return { ok: false, reason: `❌ [v${EXT_VERSION}] không mở được form tạo poll` };
  //
  // const modal = await waitForPollDialog(12000);
  // if (!modal) return { ok: false, reason: `❌ [v${EXT_VERSION}] không tìm thấy popup tạo poll` };

  stepStatus('step 2', 'đã thấy popup tạo bình chọn 222');
  removeExistingPinnedMessageV3();

  // mo form tao poll
  document.querySelector("#container #chat-box-bar-id [data-id='div_More_Menu']")?.click();
  await sleep(100);
  document.querySelector(".popover-v3 [data-translate-inner='STR_CREATE_POLL_RAW']")?.click();
  await sleep(100);

  await fillPollDialog(null, question, options);
  await sleep(300);
  console.log("Fill poll dialog done, trying to click create button...");

  // stepStatus('step 4', 'bấm tạo bình chọn');
  // const clicked = await clickCreatePollButton(modal);
  // if (!clicked) return { ok: false, reason: `❌ [v${EXT_VERSION}] không bấm được nút tạo bình chọn` };
  //
  // const modalClosed = await waitForModalToClose(modal, 12000);
  // const posted = await waitForNewPollMessage(question, beforeCount, 15000);
  // if (!posted) {
  //   return { ok: false, reason: `❌ [v${EXT_VERSION}] ${modalClosed ? 'đã bấm tạo poll nhưng poll chưa được gửi lên nhóm' : 'đã bấm tạo poll nhưng popup chưa đóng'}` };
  // }
  return { ok: true, version: EXT_VERSION };

}

async function setRichValue(el, value) {
  const target = normalizeEditableTarget(el);
  if (!target) throw new Error('không tìm thấy ô nhập để điền dữ liệu');
  target.focus();
  clickElement(target);
  await sleep(50);

  if (target.isContentEditable || target.getAttribute('role') === 'textbox' || target.matches?.('[data-lexical-editor="true"], .ql-editor')) {
    selectAllInside(target);
    try { document.execCommand('delete', false, null); } catch (_) {}
    target.innerHTML = '';
    target.textContent = value;
    target.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: 'insertText', data: value }));
    target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
    target.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    target.blur();
    return;
  }

  const proto = Object.getPrototypeOf(target);
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    || Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (setter) setter.call(target, value);
  else target.value = value;
  target.dispatchEvent(new Event('focus', { bubbles: true }));
  target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value }));
  target.dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }));
  target.dispatchEvent(new Event('change', { bubbles: true }));
  target.blur();
}


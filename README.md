# 🏸 Badminton Poll Bot – Chrome Extension

A Chrome Extension that automates daily badminton voting (poll) in Zalo Web groups.

---

## 📦 Installation

### Step 1: Download
Unzip the `badminton-poll-extension` folder to your local machine.

### Step 2: Load Extension
1. Open Chrome → go to: `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **"Load unpacked"**
4. Select the `badminton-poll-extension` folder

---

### Step 3: Initial Setup
1. Click the 🏸 extension icon
2. Open **⚙️ Settings**
3. Verify your **Zalo group name** (default: `Nhóm Cầu Lông`)
4. Adjust schedule if needed
5. Click **💾 Save**

---

## ⚙️ How It Works

| Time | Action |
|------|--------|
| 12:00 (default) | Post daily poll message |
| 17:10 (default) | Send reminder message |
| 21:00 (default) | Send result summary & close voting |

> ⚠️ **Important**: Zalo Web (`chat.zalo.me`) must be open.  
If not, the extension will automatically open a new tab.

---

## 📊 Vote Management

Since Zalo does not provide a public API, vote counting is done manually:

1. Open the extension popup
2. Read replies in the group
3. Click:
    - ✅ +1 Yes
    - ❌ +1 No
4. At 21:00, the bot sends the summary automatically

---

## ✏️ Customization

In **Settings**, you can:

- 📌 Change Zalo group name
- ⏰ Adjust schedule times
- 🗳️ Configure poll options (2–6 options)
- 📝 Customize all message templates
- 🔔 Enable/disable specific messages

---

### 📌 Template Variables

| Variable | Description |
|----------|------------|
| `{date}` | Current date (weekday + DD/MM/YYYY) |
| `{yes}` | Number of "Yes" votes |
| `{no}` | Number of "No" votes |
| `{other}` | Number of other votes |
| `{summary}` | Custom summary text |

---

## ❗ Limitations

1. Chrome must remain open
2. Zalo Web must be logged in
3. Group name must match exactly
4. PC must stay powered on
5. Poll automation relies on UI simulation (no official API)

---

## 🛠 Troubleshooting

**Group not found?**  
→ Ensure the group exists in Zalo Web and name matches exactly

**Message not sent?**  
→ Refresh Zalo Web and retry using "Send Now"

**Schedule not working?**  
→ Chrome must be running in background

---

## 🧠 Technical Highlights

- Chrome Extension (Manifest V3)
- DOM manipulation & UI automation
- Simulated user interactions (keyboard, mouse)
- Handles dynamic Zalo Web UI
- Poll creation automation
- Message scheduling via `chrome.alarms`

---

🖼 Demo

![demo2](assets/badminton-poll-extension-2.png)

![demo1](assets/badminton-poll-extension-1.png)


## ❤️ About

Built for badminton players to simplify daily coordination.

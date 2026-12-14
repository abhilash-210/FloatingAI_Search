# FloatAI — Desktop Floating AI Search Assistant

FloatAI is a lightweight Windows desktop AI search assistant built with **Electron, React, TypeScript, Vite, Tailwind CSS, Express.js, OpenAI, and Tavily Search**, paired with a **Manifest V3 Chrome Extension**.

It opens as a compact, frameless, always-on-top floating window (`420 × 560`) over Chrome, VS Code, PDF readers, and other desktop apps so you can ask questions and search the web without leaving your workflow.

---

## Features

- **Always-on-Top Floating Window**: Frameless, draggable, resizable, rounded dark window (`420 × 560` default) with optional opacity slider and system tray icon.
- **Global Keyboard Shortcuts**:
  - `Ctrl + 2`: Open/focus FloatAI from anywhere without leaving your active browser tab or app.
  - `Ctrl + H`: Hide FloatAI while it is visible (automatically unregisters when hidden so `Ctrl + H` still works normally in Chrome/VS Code).
  - `Ctrl + Shift + Space`: Toggle show/hide anytime.
- **AI Chat Interface**: Markdown responses, code blocks, auto-resizing input (`Enter` to send, `Shift + Enter` for newline), Stop Generation, Copy Answer, New Chat / Clear conversation, and session follow-up context.
- **Live Web Search + Sources**: Three modes (`Auto`, `Web`, `Chat`). In `Auto` mode, OpenAI automatically triggers Tavily web search via tool calling when current or external information is needed, displaying clickable source links below the answer without fabricating URLs.
- **Explicit Screen Capture ("Screen" button)**: Click **Screen** in the input bar to take an on-demand snapshot of your current display (temporarily hiding FloatAI during capture) and ask the vision AI model to explain or answer what is on screen. Never captures the screen silently in the background.
- **Chrome Extension Companion (MV3)**: Explicitly send selected webpage text to FloatAI using **Explain Selected Text** or **Search Selected Text** via popup or right-click context menu. Never silently reads webpage content in the background and never receives API keys.
- **Secure Architecture**: Electron `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, typed preload bridge, local backend bound strictly to `127.0.0.1`, and API keys kept exclusively in `.env` on the backend.

---

## Project Structure

```text
├── src/
│   ├── main/                 # Electron main process (BrowserWindow, Tray, globalShortcut, IPC)
│   ├── preload/              # Secure Electron contextBridge preload script
│   ├── renderer/             # React + TypeScript + Vite + Tailwind floating chat UI
│   │   └── src/components/   # TitleBar, MessageBubble, ChatInput
│   ├── backend/              # Local Express.js API server (127.0.0.1:47821)
│   │   ├── routes/           # /api/health, /api/ask, /api/extension/prompt
│   │   └── services/         # Modular AIProvider (OpenAI) & SearchProvider (Tavily)
│   └── shared/               # Shared TypeScript interfaces
├── chrome-extension/         # Manifest V3 Chrome Extension (TypeScript)
│   ├── src/                  # popup.ts, background.ts, content.ts, types.ts
│   └── icons/                # Extension PNG icons
├── .env.example              # Environment variable template
├── package.json              # Scripts & Electron Builder config
└── README.md
```

---

## Prerequisites

- **Windows 10 or Windows 11**
- **Node.js 20+** and **npm**
- **OpenAI API Key** — [platform.openai.com](https://platform.openai.com/)
- **Tavily Search API Key** (for live web search & source links) — [tavily.com](https://tavily.com/)

---

## Setup & Installation

### 1. Install Dependencies

From the project root:

```powershell
npm install
npm --prefix chrome-extension install
```

### 2. Configure API Keys

Copy `.env.example` to `.env` in the project root:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and add your keys:

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
# Optional custom OpenAI-compatible endpoint:
# OPENAI_BASE_URL=https://api.openai.com/v1

TAVILY_API_KEY=tvly-...
FLOATAI_PORT=47821
```

> **Security note:** `.env` is listed in `.gitignore`. API keys are loaded only by the local Node/Express backend and are never exposed to the Electron renderer or Chrome extension.

---

## Running in Development

Start the Vite dev server and Electron floating window together:

```powershell
npm run dev
```

Other helpful development commands:

```powershell
# Type-check TypeScript (renderer + Electron + backend)
npm run typecheck

# Run only the Express backend standalone (for API testing)
npm run dev:backend

# Build production bundles (main + renderer)
npm run build
```

---

## Building for Windows

Build the Windows installer (`.exe` via NSIS) and portable executable into `release/`:

```powershell
npm run package:win
```

To generate an unpacked Windows directory build (`release/win-unpacked/FloatAI.exe`) without creating the installer:

```powershell
npm run package:dir
```

> **Note for packaged builds:** When launching the packaged app, place a `.env` file alongside `FloatAI.exe` (or configure system environment variables `OPENAI_API_KEY` and `TAVILY_API_KEY`).

---

## Chrome Extension Installation

1. Build the extension TypeScript files into `chrome-extension/dist/`:

   ```powershell
   npm run build:extension
   ```

2. Open Google Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked**.
5. Select the folder: `chrome-extension/dist`.
6. Make sure the **FloatAI** desktop application is running.
7. Highlight text on any webpage, then:
   - Click the **FloatAI Companion** extension icon and choose **Explain Selected Text** or **Search Selected Text**, **or**
   - Right-click the selected text and choose **Explain Selected Text with FloatAI** / **Search Selected Text with FloatAI**.

### How Chrome Integration Works

- The extension communicates with the running FloatAI desktop app over local loopback HTTP (`POST http://127.0.0.1:47821/api/extension/prompt`).
- No Windows Registry Native Messaging setup is required.
- The content script (`content.ts`) only reads `window.getSelection()` when you explicitly open the popup and request it; it never reads or transmits page data automatically.

---

## Known Limitations

- **Exclusive Fullscreen Apps**: Windows OS prevents standard desktop overlays (`alwaysOnTop` windows) from rendering over exclusive DirectX/Vulkan fullscreen games or applications. Borderless windowed mode works normally.
- **API Keys Required for Live Responses**: Without `OPENAI_API_KEY` configured in `.env`, the UI and local backend run normally and return a clear setup/configuration error (`HTTP 503`) rather than fabricating answers. Without `TAVILY_API_KEY`, `Chat` mode works normally while web search returns an explicit configuration notice.

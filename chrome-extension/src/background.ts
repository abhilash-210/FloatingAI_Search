import type { ExtensionAction, RuntimeMessage, RuntimeResult } from './types.js';

const FLOATAI_ENDPOINT = 'http://127.0.0.1:47821/api/extension/prompt';
const FLOATAI_HEALTH = 'http://127.0.0.1:47821/api/health';

async function postToFloatAI(params: {
  action: ExtensionAction;
  text: string;
  pageTitle?: string;
  pageUrl?: string;
}): Promise<RuntimeResult> {
  try {
    const response = await fetch(FLOATAI_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });

    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      return { ok: false, error: data.error || `FloatAI returned HTTP ${response.status}` };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Could not reach FloatAI desktop app on 127.0.0.1:47821. Make sure FloatAI is running.'
    };
  }
}

async function checkStatus(): Promise<RuntimeResult> {
  try {
    const response = await fetch(FLOATAI_HEALTH);
    return { ok: response.ok };
  } catch {
    return { ok: false, error: 'FloatAI desktop app is not running.' };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'floatai-explain',
    title: 'Explain Selected Text with FloatAI',
    contexts: ['selection']
  });

  chrome.contextMenus.create({
    id: 'floatai-search',
    title: 'Search Selected Text with FloatAI',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const selected = (info.selectionText || '').trim();
  if (!selected) return;

  const action: ExtensionAction =
    info.menuItemId === 'floatai-search' ? 'search' : 'explain';

  void postToFloatAI({
    action,
    text: selected,
    pageTitle: tab?.title,
    pageUrl: tab?.url
  });
});

chrome.runtime.onMessage.addListener(
  (
    message: RuntimeMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: RuntimeResult) => void
  ) => {
    if (message?.type === 'CHECK_FLOATAI_STATUS') {
      void checkStatus().then(sendResponse);
      return true;
    }

    if (message?.type === 'SEND_TO_FLOATAI') {
      void postToFloatAI({
        action: message.action,
        text: message.text,
        pageTitle: message.pageTitle,
        pageUrl: message.pageUrl
      }).then(sendResponse);
      return true;
    }

    return false;
  }
);

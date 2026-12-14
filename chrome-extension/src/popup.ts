import type {
  ExtensionAction,
  RuntimeMessage,
  RuntimeResult,
  SelectionResponse,
  TabMessage
} from './types.js';

const statusBadge = document.getElementById('status-badge') as HTMLSpanElement;
const textInput = document.getElementById('selected-text') as HTMLTextAreaElement;
const explainBtn = document.getElementById('btn-explain') as HTMLButtonElement;
const searchBtn = document.getElementById('btn-search') as HTMLButtonElement;
const feedbackEl = document.getElementById('feedback') as HTMLParagraphElement;

let pageMeta: { pageTitle?: string; pageUrl?: string } = {};

function setFeedback(message: string, isError = false): void {
  feedbackEl.textContent = message;
  feedbackEl.className = isError ? 'feedback error' : 'feedback success';
}

async function checkDesktopConnection(): Promise<void> {
  const msg: RuntimeMessage = { type: 'CHECK_FLOATAI_STATUS' };
  const result = (await chrome.runtime.sendMessage(msg)) as RuntimeResult;
  if (result?.ok) {
    statusBadge.textContent = 'Connected';
    statusBadge.className = 'badge online';
  } else {
    statusBadge.textContent = 'Offline';
    statusBadge.className = 'badge offline';
  }
}

async function loadSelectionFromActiveTab(): Promise<void> {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;

    pageMeta = {
      pageTitle: tab.title,
      pageUrl: tab.url
    };

    const msg: TabMessage = { type: 'GET_SELECTED_TEXT' };
    const response = (await chrome.tabs.sendMessage(tab.id, msg)) as SelectionResponse | undefined;

    if (response?.text) {
      textInput.value = response.text;
    }
  } catch {
    // Restricted pages (e.g. chrome://) do not allow content scripts; user can still paste text manually.
  }
}

async function sendAction(action: ExtensionAction): Promise<void> {
  const text = textInput.value.trim();
  if (!text) {
    setFeedback('Select text on the page or paste text above first.', true);
    return;
  }

  explainBtn.disabled = true;
  searchBtn.disabled = true;
  setFeedback('Sending to FloatAI...');

  const msg: RuntimeMessage = {
    type: 'SEND_TO_FLOATAI',
    action,
    text,
    pageTitle: pageMeta.pageTitle,
    pageUrl: pageMeta.pageUrl
  };

  const result = (await chrome.runtime.sendMessage(msg)) as RuntimeResult;

  explainBtn.disabled = false;
  searchBtn.disabled = false;

  if (result?.ok) {
    setFeedback('Sent to FloatAI desktop window.');
    setTimeout(() => window.close(), 700);
  } else {
    setFeedback(result?.error || 'Failed to send to FloatAI.', true);
  }
}

explainBtn.addEventListener('click', () => void sendAction('explain'));
searchBtn.addEventListener('click', () => void sendAction('search'));

void checkDesktopConnection();
void loadSelectionFromActiveTab();

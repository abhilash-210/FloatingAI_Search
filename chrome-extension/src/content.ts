import type { SelectionResponse, TabMessage } from './types.js';

// Only responds when the user explicitly opens the popup and requests the current selection.
chrome.runtime.onMessage.addListener(
  (
    message: TabMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: SelectionResponse) => void
  ) => {
    if (message?.type === 'GET_SELECTED_TEXT') {
      const text = (window.getSelection()?.toString() || '').trim();
      sendResponse({
        text,
        pageTitle: document.title || '',
        pageUrl: window.location.href || ''
      });
    }
    return false;
  }
);

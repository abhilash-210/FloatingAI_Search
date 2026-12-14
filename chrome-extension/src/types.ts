export type ExtensionAction = 'explain' | 'search';

export interface SelectionResponse {
  text: string;
  pageTitle: string;
  pageUrl: string;
}

export type RuntimeMessage =
  | {
      type: 'SEND_TO_FLOATAI';
      action: ExtensionAction;
      text: string;
      pageTitle?: string;
      pageUrl?: string;
    }
  | {
      type: 'CHECK_FLOATAI_STATUS';
    };

export type TabMessage = {
  type: 'GET_SELECTED_TEXT';
};

export interface RuntimeResult {
  ok: boolean;
  error?: string;
}

export type ChatRole = 'user' | 'assistant';

export type SearchMode = 'auto' | 'search' | 'chat';

export interface SearchSource {
  title: string;
  url: string;
  snippet?: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  imageDataUrl?: string;
  sources?: SearchSource[];
  usedWebSearch?: boolean;
  searchWarning?: string;
  error?: boolean;
  createdAt: number;
}

export interface ConversationTurn {
  role: ChatRole;
  content: string;
}

export interface AskRequest {
  question: string;
  imageDataUrl?: string;
  history?: ConversationTurn[];
  mode?: SearchMode;
}

export interface AskResponse {
  answer: string;
  sources: SearchSource[];
  usedWebSearch: boolean;
  searchQuery?: string;
  searchWarning?: string;
}

export interface ExtensionPromptPayload {
  action: 'explain' | 'search';
  text: string;
  pageTitle?: string;
  pageUrl?: string;
}

export interface BackendHealthResponse {
  ok: boolean;
  app: string;
  port: number;
  openaiConfigured: boolean;
  tavilyConfigured: boolean;
  model: string;
}

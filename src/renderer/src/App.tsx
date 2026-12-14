import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Globe, Loader2, Sparkles } from 'lucide-react';
import type {
  AskResponse,
  BackendHealthResponse,
  ChatMessage,
  ConversationTurn,
  ExtensionPromptPayload,
  SearchMode
} from '../../shared/types';
import { ChatInput } from './components/ChatInput';
import { MessageBubble } from './components/MessageBubble';
import { TitleBar } from './components/TitleBar';

const STARTER_PROMPTS: Array<{ label: string; mode: SearchMode }> = [
  { label: 'Summarize the key difference between REST and GraphQL', mode: 'chat' },
  { label: 'What are the latest TypeScript release highlights?', mode: 'search' },
  { label: 'Explain how Electron contextIsolation improves security', mode: 'chat' }
];

function createId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<SearchMode>('auto');
  const [isLoading, setIsLoading] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [opacity, setOpacity] = useState(1);
  const [backendPort, setBackendPort] = useState(47821);
  const [health, setHealth] = useState<BackendHealthResponse | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading, scrollToBottom]);

  useEffect(() => {
    let active = true;

    async function init() {
      const port = (await window.floatAI?.getBackendPort()) ?? 47821;
      if (!active) return;
      setBackendPort(port);

      const pinned = await window.floatAI?.getAlwaysOnTop();
      if (active && typeof pinned === 'boolean') {
        setAlwaysOnTop(pinned);
      }

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/health`);
        if (res.ok) {
          const data = (await res.json()) as BackendHealthResponse;
          if (active) setHealth(data);
        }
      } catch {
        // Backend health will be checked on request if startup was delayed
      }
    }

    void init();
    return () => {
      active = false;
    };
  }, []);

  const submitQuestion = useCallback(
    async (questionText: string, overrideMode?: SearchMode, imageDataUrl?: string | null) => {
      const trimmed = questionText.trim();
      const image = imageDataUrl || undefined;
      if (!trimmed && !image) return;

      // Cancel any in-flight request if a new one arrives (e.g. from Chrome extension)
      if (abortRef.current) {
        abortRef.current.abort();
      }

      const displayPrompt =
        trimmed || 'Analyze this screen capture and answer or explain what is shown clearly.';
      const activeMode = overrideMode ?? mode;
      const history: ConversationTurn[] = messagesRef.current
        .filter((m) => !m.error)
        .slice(-12)
        .map((m) => ({ role: m.role, content: m.content }));

      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        content: displayPrompt,
        imageDataUrl: image,
        createdAt: Date.now()
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch(`http://127.0.0.1:${backendPort}/api/ask`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: displayPrompt,
            imageDataUrl: image,
            history,
            mode: activeMode
          }),
          signal: controller.signal
        });

        const payload = (await response.json().catch(() => ({}))) as Partial<AskResponse> & {
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error || `Server error (${response.status})`);
        }

        const assistantMsg: ChatMessage = {
          id: createId(),
          role: 'assistant',
          content: payload.answer || 'No response generated.',
          sources: payload.sources ?? [],
          usedWebSearch: Boolean(payload.usedWebSearch),
          searchWarning: payload.searchWarning,
          createdAt: Date.now()
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (error) {
        if (controller.signal.aborted) {
          setMessages((prev) => [
            ...prev,
            {
              id: createId(),
              role: 'assistant',
              content: '_Generation stopped._',
              createdAt: Date.now()
            }
          ]);
        } else {
          const message =
            error instanceof Error
              ? error.message
              : 'Unable to reach FloatAI backend service.';
          setMessages((prev) => [
            ...prev,
            {
              id: createId(),
              role: 'assistant',
              content: message,
              error: true,
              createdAt: Date.now()
            }
          ]);
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsLoading(false);
      }
    },
    [backendPort, mode]
  );

  useEffect(() => {
    const unsubscribe = window.floatAI?.onExtensionPrompt((payload: ExtensionPromptPayload) => {
      const sourceNote = payload.pageTitle
        ? ` (from "${payload.pageTitle}")`
        : '';

      if (payload.action === 'search') {
        setMode('search');
        void submitQuestion(
          `Search the web for this selected text${sourceNote}:\n\n${payload.text}`,
          'search'
        );
      } else {
        setMode('auto');
        void submitQuestion(
          `Explain the following selected text clearly and concisely${sourceNote}:\n\n${payload.text}`,
          'auto'
        );
      }
    });

    return () => {
      unsubscribe?.();
    };
  }, [submitQuestion]);

  const handleSend = () => {
    if ((!input.trim() && !attachedImage) || isLoading) return;
    const text = input;
    const img = attachedImage;
    setInput('');
    setAttachedImage(null);
    void submitQuestion(text, undefined, img);
  };

  const handleCaptureScreen = async () => {
    if (!window.floatAI?.captureScreen || isCapturing || isLoading) return;
    setIsCapturing(true);
    try {
      const result = await window.floatAI.captureScreen();
      if (result?.dataUrl) {
        setAttachedImage(result.dataUrl);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to capture the screen.';
      setMessages((prev) => [
        ...prev,
        {
          id: createId(),
          role: 'assistant',
          content: message,
          error: true,
          createdAt: Date.now()
        }
      ]);
    } finally {
      setIsCapturing(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setInput('');
    setAttachedImage(null);
    setIsLoading(false);
  };

  const handleToggleAlwaysOnTop = async () => {
    const next = await window.floatAI?.setAlwaysOnTop(!alwaysOnTop);
    if (typeof next === 'boolean') {
      setAlwaysOnTop(next);
    }
  };

  const handleChangeOpacity = async (value: number) => {
    setOpacity(value);
    await window.floatAI?.setOpacity(value);
  };

  const handleOpenExternal = (url: string) => {
    if (window.floatAI?.openExternal) {
      void window.floatAI.openExternal(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface-950/95 shadow-float">
      <TitleBar
        alwaysOnTop={alwaysOnTop}
        opacity={opacity}
        hasMessages={messages.length > 0}
        onNewChat={handleNewChat}
        onClearChat={handleNewChat}
        onToggleAlwaysOnTop={() => void handleToggleAlwaysOnTop()}
        onChangeOpacity={(v) => void handleChangeOpacity(v)}
        onMinimize={() => window.floatAI?.minimizeWindow()}
        onHide={() => window.floatAI?.hideWindow()}
      />

      {health && !health.openaiConfigured && (
        <div className="flex items-start gap-2 border-b border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span>
            <strong>OPENAI_API_KEY</strong> is not set in <code>.env</code>. Add your key and
            restart FloatAI to enable AI answers.
          </span>
        </div>
      )}

      <main className="flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-2 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
              <Sparkles className="h-5 w-5" />
            </div>
            <h1 className="text-base font-semibold text-slate-100">Ask FloatAI anything</h1>
            <p className="mt-1 max-w-[270px] text-xs leading-relaxed text-slate-400">
              Always-on-top AI search assistant. Press{' '}
              <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                Ctrl+2
              </kbd>{' '}
              to open or{' '}
              <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                Ctrl+H
              </kbd>{' '}
              to hide.
            </p>

            <div className="mt-5 flex w-full flex-col gap-2">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setMode(item.mode);
                    void submitQuestion(item.label, item.mode);
                  }}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-surface-900/80 px-3 py-2 text-left text-xs text-slate-300 transition hover:border-indigo-500/40 hover:bg-surface-850 hover:text-white"
                >
                  {item.mode === 'search' ? (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                  )}
                  <span className="line-clamp-2">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onOpenExternal={handleOpenExternal}
              />
            ))}

            {isLoading && (
              <div className="flex items-center gap-2 self-start rounded-2xl border border-white/10 bg-surface-850/90 px-3.5 py-2.5 text-xs text-slate-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                <span>{mode === 'search' ? 'Searching web & thinking...' : 'Thinking...'}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      <ChatInput
        value={input}
        mode={mode}
        isLoading={isLoading}
        isCapturing={isCapturing}
        attachedImage={attachedImage}
        onChange={setInput}
        onModeChange={setMode}
        onCaptureScreen={() => void handleCaptureScreen()}
        onRemoveImage={() => setAttachedImage(null)}
        onSend={handleSend}
        onStop={handleStop}
      />
    </div>
  );
}

export default App;

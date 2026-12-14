import { useEffect, useRef, type KeyboardEvent } from 'react';
import { ArrowUp, Camera, Globe, Loader2, MessageSquare, Sparkles, Square, X } from 'lucide-react';
import type { SearchMode } from '../../../shared/types';

interface ChatInputProps {
  value: string;
  mode: SearchMode;
  isLoading: boolean;
  isCapturing: boolean;
  attachedImage: string | null;
  onChange: (value: string) => void;
  onModeChange: (mode: SearchMode) => void;
  onCaptureScreen: () => void;
  onRemoveImage: () => void;
  onSend: () => void;
  onStop: () => void;
}

const MODE_OPTIONS: Array<{ id: SearchMode; label: string; title: string }> = [
  { id: 'auto', label: 'Auto', title: 'Automatically search the web when needed' },
  { id: 'search', label: 'Web', title: 'Always search the web before answering' },
  { id: 'chat', label: 'Chat', title: 'Answer without web search' }
];

export function ChatInput({
  value,
  mode,
  isLoading,
  isCapturing,
  attachedImage,
  onChange,
  onModeChange,
  onCaptureScreen,
  onRemoveImage,
  onSend,
  onStop
}: ChatInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const canSend = Boolean(value.trim() || attachedImage);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value]);

  useEffect(() => {
    const focusBox = () => textareaRef.current?.focus();
    focusBox();
    const unsubscribe = window.floatAI?.onFocusInput(focusBox);
    window.addEventListener('focus', focusBox);
    return () => {
      unsubscribe?.();
      window.removeEventListener('focus', focusBox);
    };
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!isLoading && canSend) {
        onSend();
      }
    }
  };

  return (
    <div className="border-t border-white/10 bg-surface-900/95 p-3">
      <div className="rounded-xl border border-white/10 bg-surface-850/90 p-2 focus-within:border-indigo-500/60">
        {attachedImage && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-surface-900/90 p-1.5">
            <div className="flex items-center gap-2 overflow-hidden">
              <img
                src={attachedImage}
                alt="Captured screen preview"
                className="h-10 w-16 shrink-0 rounded object-cover ring-1 ring-white/10"
              />
              <span className="truncate text-[11px] text-slate-300">
                Screen capture attached
              </span>
            </div>
            <button
              type="button"
              onClick={onRemoveImage}
              title="Remove screen capture"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            attachedImage
              ? 'Ask about this screen (or press Enter to analyze)...'
              : 'Ask anything or search the web...'
          }
          className="max-h-[132px] w-full resize-none bg-transparent px-1.5 py-1 text-[13px] text-slate-100 placeholder-slate-500 focus:outline-none"
        />

        <div className="mt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-lg bg-surface-900/90 p-0.5">
              {MODE_OPTIONS.map((option) => {
                const active = mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    title={option.title}
                    onClick={() => onModeChange(option.id)}
                    className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'bg-indigo-600/90 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {option.id === 'auto' && <Sparkles className="h-3 w-3" />}
                    {option.id === 'search' && <Globe className="h-3 w-3" />}
                    {option.id === 'chat' && <MessageSquare className="h-3 w-3" />}
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onCaptureScreen}
              disabled={isLoading || isCapturing}
              title="Capture current screen to ask AI about what is visible"
              className="flex h-7 items-center gap-1 rounded-lg border border-white/10 bg-surface-900/90 px-2 text-[11px] font-medium text-slate-300 transition hover:border-indigo-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCapturing ? (
                <Loader2 className="h-3 w-3 animate-spin text-indigo-400" />
              ) : (
                <Camera className="h-3 w-3 text-indigo-400" />
              )}
              <span>Screen</span>
            </button>
          </div>

          {isLoading ? (
            <button
              type="button"
              onClick={onStop}
              title="Stop generation"
              className="flex h-8 items-center gap-1.5 rounded-lg bg-rose-600/90 px-2.5 text-xs font-medium text-white transition hover:bg-rose-500"
            >
              <Square className="h-3 w-3 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={!canSend}
              title="Send (Enter)"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-surface-700 disabled:text-slate-500"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-1.5 flex items-center justify-between px-1 text-[10px] text-slate-500">
        <span>Ctrl+2 open · Ctrl+H hide</span>
        <span>Shift+Enter for new line</span>
      </div>
    </div>
  );
}

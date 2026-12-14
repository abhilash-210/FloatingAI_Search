import { useState } from 'react';
import { Eye, EyeOff, Minus, Pin, PinOff, Plus, SlidersHorizontal, Trash2, X } from 'lucide-react';

interface TitleBarProps {
  alwaysOnTop: boolean;
  opacity: number;
  hasMessages: boolean;
  onNewChat: () => void;
  onClearChat: () => void;
  onToggleAlwaysOnTop: () => void;
  onChangeOpacity: (value: number) => void;
  onMinimize: () => void;
  onHide: () => void;
}

export function TitleBar({
  alwaysOnTop,
  opacity,
  hasMessages,
  onNewChat,
  onClearChat,
  onToggleAlwaysOnTop,
  onChangeOpacity,
  onMinimize,
  onHide
}: TitleBarProps) {
  const [showSettings, setShowSettings] = useState(false);

  return (
    <header className="relative flex items-center justify-between border-b border-white/10 bg-surface-900/95 px-3 py-2.5 select-none drag-region">
      <div className="flex items-center gap-2">
        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 shadow-sm shadow-indigo-500/30">
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5 text-white"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2l2.1 5.9L20 10l-5.9 2.1L12 18l-2.1-5.9L4 10l5.9-2.1L12 2z" />
          </svg>
        </div>
        <span className="text-sm font-semibold tracking-tight text-slate-100">FloatAI</span>
      </div>

      <div className="flex items-center gap-1 no-drag">
        <button
          type="button"
          onClick={onNewChat}
          title="New Chat"
          className="flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New</span>
        </button>

        {hasMessages && (
          <button
            type="button"
            onClick={onClearChat}
            title="Clear conversation"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={onToggleAlwaysOnTop}
          title={alwaysOnTop ? 'Always on top: ON' : 'Always on top: OFF'}
          className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
            alwaysOnTop
              ? 'bg-indigo-500/20 text-indigo-300 hover:bg-indigo-500/30'
              : 'text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          {alwaysOnTop ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={() => setShowSettings((prev) => !prev)}
          title="Window transparency"
          className={`flex h-7 w-7 items-center justify-center rounded-md transition ${
            showSettings
              ? 'bg-white/15 text-white'
              : 'text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onMinimize}
          title="Minimize"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onHide}
          title="Hide window (Ctrl+H to hide, Ctrl+2 to open)"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-500/20 hover:text-rose-300"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {showSettings && (
        <div className="absolute right-3 top-11 z-30 w-56 rounded-xl border border-white/10 bg-surface-850 p-3 shadow-xl no-drag">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-300">
            <span className="flex items-center gap-1.5">
              {opacity < 0.95 ? (
                <EyeOff className="h-3.5 w-3.5 text-indigo-400" />
              ) : (
                <Eye className="h-3.5 w-3.5 text-indigo-400" />
              )}
              Window Opacity
            </span>
            <span className="tabular-nums text-slate-400">{Math.round(opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.55}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => onChangeOpacity(Number(e.target.value))}
            className="h-1.5 w-full cursor-pointer accent-indigo-500"
          />
        </div>
      )}
    </header>
  );
}

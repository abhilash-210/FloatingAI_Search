import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, Check, Copy, ExternalLink, Globe } from 'lucide-react';
import type { ChatMessage } from '../../../shared/types';

interface MessageBubbleProps {
  message: ChatMessage;
  onOpenExternal: (url: string) => void;
}

export function MessageBubble({ message, onOpenExternal }: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] space-y-2 whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-indigo-600 px-3.5 py-2 text-[13px] leading-relaxed text-white shadow-sm">
          {message.imageDataUrl && (
            <img
              src={message.imageDataUrl}
              alt="Captured screen"
              className="max-h-36 w-full rounded-lg border border-white/20 object-cover"
            />
          )}
          <div>{message.content}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div
        className={`group relative w-full rounded-2xl rounded-bl-sm border px-3.5 py-2.5 text-[13px] leading-relaxed ${
          message.error
            ? 'border-rose-500/30 bg-rose-950/35 text-rose-200'
            : 'border-white/10 bg-surface-850/90 text-slate-200'
        }`}
      >
        {message.usedWebSearch && (
          <div className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            <Globe className="h-3 w-3" />
            <span>Searched the web</span>
          </div>
        )}

        {message.error && (
          <div className="mb-1 flex items-center gap-1.5 text-xs font-medium text-rose-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>Request Failed</span>
          </div>
        )}

        <div className="prose-compact break-words">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
              ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">{children}</ul>,
              ol: ({ children }) => (
                <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">{children}</ol>
              ),
              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
              code: ({ className, children }) => {
                const isBlock = Boolean(className);
                if (isBlock) {
                  return (
                    <code className="block overflow-x-auto rounded-lg bg-surface-950/90 p-2.5 font-mono text-[12px] text-slate-200">
                      {children}
                    </code>
                  );
                }
                return (
                  <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[12px] text-indigo-200">
                    {children}
                  </code>
                );
              },
              pre: ({ children }) => <pre className="my-2 last:mb-0">{children}</pre>,
              a: ({ href, children }) => (
                <button
                  type="button"
                  onClick={() => href && onOpenExternal(href)}
                  className="inline font-medium text-indigo-300 underline decoration-indigo-400/50 underline-offset-2 hover:text-indigo-200"
                >
                  {children}
                </button>
              ),
              strong: ({ children }) => <strong className="font-semibold text-white">{children}</strong>
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>

        {message.searchWarning && (
          <p className="mt-2 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
            {message.searchWarning}
          </p>
        )}

        {message.sources && message.sources.length > 0 && (
          <div className="mt-2.5 border-t border-white/10 pt-2">
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Sources
            </p>
            <div className="flex flex-wrap gap-1.5">
              {message.sources.map((source, index) => {
                let hostname = source.url;
                try {
                  hostname = new URL(source.url).hostname.replace(/^www\./, '');
                } catch {
                  // Keep fallback
                }
                return (
                  <button
                    key={`${source.url}-${index}`}
                    type="button"
                    onClick={() => onOpenExternal(source.url)}
                    title={`${source.title}\n${source.url}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-lg border border-white/10 bg-surface-900/90 px-2 py-1 text-left text-[11px] text-slate-300 transition hover:border-indigo-400/40 hover:bg-surface-800 hover:text-white"
                  >
                    <span className="truncate max-w-[165px]">{source.title || hostname}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!message.error && (
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              onClick={handleCopy}
              title="Copy answer"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-slate-400 transition hover:bg-white/10 hover:text-slate-200"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

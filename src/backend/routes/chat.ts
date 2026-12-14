import { Router, type Request, type Response } from 'express';
import type {
  AskRequest,
  BackendHealthResponse,
  ConversationTurn,
  ExtensionPromptPayload,
  SearchMode
} from '../../shared/types';
import { getConfig } from '../config';
import { createAIProvider } from '../services/aiService';
import { createSearchProvider } from '../services/searchService';

export interface ChatRouterOptions {
  onExtensionPrompt?: (payload: ExtensionPromptPayload) => void;
}

const VALID_MODES = new Set<SearchMode>(['auto', 'search', 'chat']);

function sanitizeHistory(raw: unknown): ConversationTurn[] {
  if (!Array.isArray(raw)) return [];
  const valid: ConversationTurn[] = [];

  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string' &&
      item.content.trim().length > 0
    ) {
      valid.push({
        role: item.role,
        content: item.content.slice(0, 8000)
      });
    }
  }

  return valid.slice(-12);
}

export function createChatRouter(options: ChatRouterOptions = {}): Router {
  const router = Router();
  const aiProvider = createAIProvider();
  const searchProvider = createSearchProvider();

  router.get('/health', (_req: Request, res: Response<BackendHealthResponse>) => {
    const config = getConfig();
    res.json({
      ok: true,
      app: 'FloatAI',
      port: config.port,
      openaiConfigured: aiProvider.isConfigured(),
      tavilyConfigured: searchProvider.isConfigured(),
      model: config.openaiModel
    });
  });

  router.post('/ask', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Partial<AskRequest>;
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
    const rawImage = typeof body.imageDataUrl === 'string' ? body.imageDataUrl.trim() : '';

    if (rawImage && !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawImage)) {
      res.status(400).json({ error: 'Invalid image data format.' });
      return;
    }

    if (rawImage.length > 4_500_000) {
      res.status(400).json({ error: 'Screen capture exceeds maximum size limit.' });
      return;
    }

    const question =
      rawQuestion || (rawImage ? 'Analyze this screen capture and answer or explain what is shown clearly.' : '');

    if (!question) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    if (question.length > 6000) {
      res.status(400).json({ error: 'Question exceeds maximum length of 6000 characters.' });
      return;
    }

    const mode: SearchMode =
      body.mode && VALID_MODES.has(body.mode) ? body.mode : 'auto';
    const history = sanitizeHistory(body.history);

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    try {
      const result = await aiProvider.answerQuestion({
        question,
        imageDataUrl: rawImage || undefined,
        history,
        mode,
        signal: abortController.signal
      });
      res.json(result);
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }

      const message =
        error instanceof Error ? error.message : 'An unexpected error occurred while contacting AI services.';
      const status = message.includes('not configured') ? 503 : 500;
      res.status(status).json({ error: message });
    }
  });

  router.post('/extension/prompt', (req: Request, res: Response) => {
    const body = (req.body || {}) as Partial<ExtensionPromptPayload>;
    const action = body.action === 'search' ? 'search' : body.action === 'explain' ? 'explain' : null;
    const text = typeof body.text === 'string' ? body.text.trim() : '';

    if (!action) {
      res.status(400).json({ error: 'Action must be "explain" or "search".' });
      return;
    }

    if (!text) {
      res.status(400).json({ error: 'Selected text is required.' });
      return;
    }

    if (text.length > 6000) {
      res.status(400).json({ error: 'Selected text exceeds 6000 characters.' });
      return;
    }

    const payload: ExtensionPromptPayload = {
      action,
      text,
      pageTitle: typeof body.pageTitle === 'string' ? body.pageTitle.slice(0, 300) : undefined,
      pageUrl:
        typeof body.pageUrl === 'string' && /^https?:\/\//i.test(body.pageUrl)
          ? body.pageUrl.slice(0, 1000)
          : undefined
    };

    if (!options.onExtensionPrompt) {
      res.status(503).json({
        error: 'FloatAI desktop window is not attached to this backend instance.'
      });
      return;
    }

    options.onExtensionPrompt(payload);
    res.json({ ok: true, delivered: true });
  });

  return router;
}

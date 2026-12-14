import OpenAI from 'openai';
import type { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';
import type { AskResponse, ConversationTurn, SearchMode, SearchSource } from '../../shared/types';
import { getConfig } from '../config';
import { createSearchProvider, type SearchProvider } from './searchService';

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  answerQuestion(params: {
    question: string;
    imageDataUrl?: string;
    history?: ConversationTurn[];
    mode?: SearchMode;
    signal?: AbortSignal;
  }): Promise<AskResponse>;
}

const SYSTEM_PROMPT = `You are FloatAI, a concise, accurate, helpful desktop AI assistant.
- Give clear, direct, well-structured answers suited for a compact floating window.
- Use markdown formatting sparingly and cleanly (short lists, inline code, fenced code blocks when helpful).
- Only cite or reference external sources when web search results were provided in this conversation. Never invent or guess URLs.
- If web search results are provided, synthesize them accurately and keep the answer crisp.`;

const WEB_SEARCH_TOOL: ChatCompletionTool = {
  type: 'function',
  function: {
    name: 'web_search',
    description:
      'Search the live web for current events, recent facts, documentation, prices, release versions, or external information you are uncertain about.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Focused web search query'
        }
      },
      required: ['query']
    }
  }
};

function formatSearchContext(sources: SearchSource[]): string {
  if (sources.length === 0) {
    return 'No web search results were returned for this query.';
  }

  return sources
    .map(
      (s, idx) =>
        `[${idx + 1}] Title: ${s.title}\nURL: ${s.url}\nSnippet: ${s.snippet || 'No snippet available.'}`
    )
    .join('\n\n');
}

function buildConversationMessages(
  question: string,
  history: ConversationTurn[] = [],
  imageDataUrl?: string
): ChatCompletionMessageParam[] {
  const recentHistory = history
    .filter((turn) => turn.content.trim().length > 0)
    .slice(-12)
    .map<ChatCompletionMessageParam>((turn) => ({
      role: turn.role,
      content: turn.content
    }));

  const userMessage: ChatCompletionMessageParam = imageDataUrl
    ? {
        role: 'user',
        content: [
          { type: 'text', text: question },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      }
    : { role: 'user', content: question };

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    ...recentHistory,
    userMessage
  ];
}

export class OpenAIProvider implements AIProvider {
  readonly name = 'openai';
  private readonly searchProvider: SearchProvider;

  constructor(searchProvider: SearchProvider = createSearchProvider()) {
    this.searchProvider = searchProvider;
  }

  isConfigured(): boolean {
    return Boolean(getConfig().openaiApiKey);
  }

  private createClient(): { client: OpenAI; model: string } {
    const config = getConfig();
    if (!config.openaiApiKey) {
      throw new Error(
        'OpenAI API key is not configured. Add OPENAI_API_KEY to your .env file and restart FloatAI.'
      );
    }

    const client = new OpenAI({
      apiKey: config.openaiApiKey,
      baseURL: config.openaiBaseUrl
    });

    return { client, model: config.openaiModel };
  }

  private async synthesizeWithSearchResults(params: {
    client: OpenAI;
    model: string;
    messages: ChatCompletionMessageParam[];
    searchQuery: string;
    sources: SearchSource[];
    signal?: AbortSignal;
  }): Promise<string> {
    const { client, model, messages, searchQuery, sources, signal } = params;
    const searchContext = formatSearchContext(sources);

    const completion = await client.chat.completions.create(
      {
        model,
        temperature: 0.4,
        messages: [
          ...messages,
          {
            role: 'system',
            content: `Web search was performed for "${searchQuery}". Use these verified results to answer accurately without inventing any URLs:\n\n${searchContext}`
          }
        ]
      },
      { signal }
    );

    return completion.choices[0]?.message?.content?.trim() || 'No response generated.';
  }

  async answerQuestion(params: {
    question: string;
    imageDataUrl?: string;
    history?: ConversationTurn[];
    mode?: SearchMode;
    signal?: AbortSignal;
  }): Promise<AskResponse> {
    const { question, imageDataUrl, history = [], mode = 'auto', signal } = params;
    const { client, model } = this.createClient();
    const messages = buildConversationMessages(question, history, imageDataUrl);

    // Explicit web search mode: run search first, then pass context to the model.
    if (mode === 'search') {
      if (!this.searchProvider.isConfigured()) {
        throw new Error(
          'Web search requested, but TAVILY_API_KEY is not configured in .env. Switch to Chat mode or add your Tavily API key.'
        );
      }

      const searchResult = await this.searchProvider.search(question, signal);
      const answer = await this.synthesizeWithSearchResults({
        client,
        model,
        messages,
        searchQuery: searchResult.query,
        sources: searchResult.sources,
        signal
      });

      return {
        answer,
        sources: searchResult.sources,
        usedWebSearch: true,
        searchQuery: searchResult.query
      };
    }

    // Explicit chat-only mode: no web search.
    if (mode === 'chat') {
      const completion = await client.chat.completions.create(
        {
          model,
          temperature: 0.5,
          messages
        },
        { signal }
      );

      const answer = completion.choices[0]?.message?.content?.trim() || 'No response generated.';
      return {
        answer,
        sources: [],
        usedWebSearch: false
      };
    }

    // Auto mode: allow OpenAI to invoke web_search tool when current/external info is needed.
    const firstPass = await client.chat.completions.create(
      {
        model,
        temperature: 0.4,
        messages,
        tools: [WEB_SEARCH_TOOL],
        tool_choice: 'auto'
      },
      { signal }
    );

    const firstMessage = firstPass.choices[0]?.message;
    const toolCalls = firstMessage?.tool_calls ?? [];
    const searchCall = toolCalls.find((tc) => tc.type === 'function' && tc.function.name === 'web_search');

    if (!searchCall) {
      return {
        answer: firstMessage?.content?.trim() || 'No response generated.',
        sources: [],
        usedWebSearch: false
      };
    }

    let searchQuery = question;
    try {
      const parsed = JSON.parse(searchCall.function.arguments || '{}') as { query?: string };
      if (parsed.query && parsed.query.trim()) {
        searchQuery = parsed.query.trim();
      }
    } catch {
      searchQuery = question;
    }

    if (!this.searchProvider.isConfigured()) {
      const fallbackCompletion = await client.chat.completions.create(
        {
          model,
          temperature: 0.4,
          messages: [
            ...messages,
            {
              role: 'system',
              content:
                'Web search is unavailable because TAVILY_API_KEY is not configured. Answer using your existing knowledge and explicitly note that live web search was not performed.'
            }
          ]
        },
        { signal }
      );

      return {
        answer: fallbackCompletion.choices[0]?.message?.content?.trim() || 'No response generated.',
        sources: [],
        usedWebSearch: false,
        searchWarning: 'Live web search skipped: TAVILY_API_KEY is not configured in .env.'
      };
    }

    const searchResult = await this.searchProvider.search(searchQuery, signal);

    const secondPass = await client.chat.completions.create(
      {
        model,
        temperature: 0.4,
        tools: [WEB_SEARCH_TOOL],
        tool_choice: 'none',
        messages: [
          ...messages,
          firstMessage,
          {
            role: 'tool',
            tool_call_id: searchCall.id,
            content: formatSearchContext(searchResult.sources)
          }
        ]
      },
      { signal }
    );

    let answer = secondPass.choices[0]?.message?.content?.trim() || '';
    if (!answer) {
      // Some OpenAI-compatible adapters (e.g. Gemini thought-signature models) return empty
      // content on tool-role replay; fall back cleanly to system-context synthesis.
      answer = await this.synthesizeWithSearchResults({
        client,
        model,
        messages,
        searchQuery: searchResult.query,
        sources: searchResult.sources,
        signal
      });
    }

    return {
      answer,
      sources: searchResult.sources,
      usedWebSearch: true,
      searchQuery: searchResult.query
    };
  }
}

export function createAIProvider(): AIProvider {
  return new OpenAIProvider();
}

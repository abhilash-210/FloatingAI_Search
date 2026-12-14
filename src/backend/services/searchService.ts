import type { SearchSource } from '../../shared/types';
import { getConfig } from '../config';

export interface SearchResultPayload {
  query: string;
  sources: SearchSource[];
}

export interface SearchProvider {
  readonly name: string;
  isConfigured(): boolean;
  search(query: string, signal?: AbortSignal): Promise<SearchResultPayload>;
}

interface TavilyApiResult {
  title?: string;
  url?: string;
  content?: string;
}

interface TavilyApiResponse {
  query?: string;
  results?: TavilyApiResult[];
  detail?: { error?: string } | string;
}

export class TavilySearchProvider implements SearchProvider {
  readonly name = 'tavily';

  isConfigured(): boolean {
    return Boolean(getConfig().tavilyApiKey);
  }

  async search(query: string, signal?: AbortSignal): Promise<SearchResultPayload> {
    const { tavilyApiKey } = getConfig();
    if (!tavilyApiKey) {
      throw new Error(
        'Tavily API key is not configured. Set TAVILY_API_KEY in your .env file to enable web search.'
      );
    }

    const cleanQuery = query.trim();
    if (!cleanQuery) {
      return { query: cleanQuery, sources: [] };
    }

    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        api_key: tavilyApiKey,
        query: cleanQuery,
        search_depth: 'basic',
        include_answer: false,
        max_results: 5
      }),
      signal
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Tavily search failed (${response.status}): ${errorText || response.statusText}`);
    }

    const data = (await response.json()) as TavilyApiResponse;
    const sources: SearchSource[] = (data.results || [])
      .filter((item): item is Required<Pick<TavilyApiResult, 'url'>> & TavilyApiResult =>
        Boolean(item.url && /^https?:\/\//i.test(item.url))
      )
      .map((item) => ({
        title: (item.title || item.url).trim(),
        url: item.url.trim(),
        snippet: item.content ? item.content.trim().slice(0, 500) : undefined
      }));

    return {
      query: data.query || cleanQuery,
      sources
    };
  }
}

export function createSearchProvider(): SearchProvider {
  return new TavilySearchProvider();
}

import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';

export interface AppConfig {
  port: number;
  openaiApiKey: string;
  openaiModel: string;
  openaiBaseUrl?: string;
  tavilyApiKey: string;
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed === 'your_openai_api_key_here' ||
    trimmed === 'your_tavily_api_key_here'
  );
}

export function loadEnvFiles(extraPaths: string[] = []): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    ...extraPaths.map((dir) => path.join(dir, '.env'))
  ];

  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
}

export function getConfig(): AppConfig {
  const rawPort = Number(process.env.FLOATAI_PORT || 47821);
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort < 65536 ? rawPort : 47821;

  const openaiApiKey = isPlaceholder(process.env.OPENAI_API_KEY)
    ? ''
    : process.env.OPENAI_API_KEY!.trim();

  const tavilyApiKey = isPlaceholder(process.env.TAVILY_API_KEY)
    ? ''
    : process.env.TAVILY_API_KEY!.trim();

  const openaiModel = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim() || 'gpt-4o-mini';
  const openaiBaseUrl = process.env.OPENAI_BASE_URL?.trim() || undefined;

  return {
    port,
    openaiApiKey,
    openaiModel,
    openaiBaseUrl,
    tavilyApiKey
  };
}

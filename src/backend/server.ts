import express from 'express';
import cors from 'cors';
import type http from 'node:http';
import type { ExtensionPromptPayload } from '../shared/types';
import { getConfig, loadEnvFiles } from './config';
import { createChatRouter } from './routes/chat';

export interface BackendServerHandle {
  port: number;
  close: () => Promise<void>;
}

export async function startBackendServer(options: {
  extraEnvPaths?: string[];
  onExtensionPrompt?: (payload: ExtensionPromptPayload) => void;
} = {}): Promise<BackendServerHandle> {
  loadEnvFiles(options.extraEnvPaths);
  const config = getConfig();

  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (Electron/curl), localhost Vite dev, or Chrome extensions.
        if (
          !origin ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          origin.startsWith('chrome-extension://')
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by FloatAI local server'));
      }
    })
  );
  app.use(express.json({ limit: '5mb' }));

  app.use('/api', createChatRouter({ onExtensionPrompt: options.onExtensionPrompt }));

  const server: http.Server = await new Promise((resolve, reject) => {
    const instance = app.listen(config.port, '127.0.0.1', () => resolve(instance));
    instance.on('error', reject);
  });

  return {
    port: config.port,
    close: () =>
      new Promise((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      })
  };
}

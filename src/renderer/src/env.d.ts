import type { FloatAIBridge } from '../../preload/index';

declare global {
  interface Window {
    floatAI?: FloatAIBridge;
  }
}

export {};

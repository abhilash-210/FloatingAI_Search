import { startBackendServer } from './server';

startBackendServer()
  .then(({ port }) => {
    console.log(`FloatAI standalone backend listening on http://127.0.0.1:${port}`);
  })
  .catch((error) => {
    console.error('Failed to start FloatAI backend:', error);
    process.exit(1);
  });

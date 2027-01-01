import { createApp } from './app.js';
import { createAiProvider } from './ai/index.js';
import { createAudioService } from './audio/index.js';

try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
    console.error('Could not load .env file.');
  }
}

const provider = createAiProvider();
const port = Number(process.env.PORT ?? 8787);
const server = createApp({ provider, audioService: createAudioService() });

server.listen(port, '127.0.0.1', () => {
  console.log(`DEAD AIR API listening on http://127.0.0.1:${port}`);
  console.log(`AI provider: ${provider.info.label}`);
});

function shutdown(): void {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
